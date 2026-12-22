import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { gzipSync } from 'node:zlib'
import { build } from 'esbuild'
import { unzipSync } from 'fflate'

const revision = '971f7b0112e8d4a0bf1e6cf2d9a35cb3014bbf72'
const upstream = 'https://codeload.github.com/Iris-change/shiguang-christmas-tree/zip/' + revision
const model = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task'

async function asset(name, url, digest) {
  const file = '.cache/' + name
  const cached = fs.existsSync(file)
  let bytes
  if (cached) bytes = fs.readFileSync(file)
  else {
    console.log('Downloading', url)
    const response = await fetch(url, { signal: AbortSignal.timeout(60000) })
    if (!response.ok) throw new Error(url + ' HTTP ' + response.status)
    bytes = Buffer.from(await response.arrayBuffer())
  }
  assert.equal(createHash('sha256').update(bytes).digest('hex'), digest, file + ' SHA-256 mismatch')
  if (!cached) fs.writeFileSync(file, bytes)
  return bytes
}

fs.mkdirSync('.cache', { recursive:true })
const [zip, task] = await Promise.all([
  asset('upstream.zip', upstream, 'c18435ebc07861571f59eebaa9d7d18ac7ca347e5d2e9b8f5b55ba4d3adff8d1'),
  asset('hand_landmarker.task', model, 'fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1')
])

const prefix = 'shiguang-christmas-tree-' + revision + '/assets/app/'
const files = unzipSync(zip, { filter: file => file.name.startsWith(prefix) })
const read = name => Buffer.from(files[prefix + name]).toString('utf8')
const src = name => fs.readFileSync('src/' + name, 'utf8')
function patch(text, from, to) {
  const result = text.replace(from, () => to)
  assert.notEqual(result, text, 'Missing upstream anchor ' + from)
  return result
}

// Hook the pinned frame loop before classification so the overlay and gestures share one sample.
let code = patch(read('app.bundle.js'), /vi\(\);\s*$/, '\n' + src('engine-hooks.js'))
code = patch(code, 'uo(_0x18d944){if(!ge)', 'uo(_0x18d944){if(!ge||handsPaused)')
code = patch(code, 'if(Q!==_0x464ae8)', 'if(Q!==_0x464ae8||handsPaused)')
code = patch(code, '_0x30d7a1=ro(_0x4ab3db)', '_0x30d7a1=prepareFrame(ro(_0x4ab3db)')
code = patch(code, 'mi(_0x518015,_0x5bebb5);', '')
code = patch(code, /let _0x3628e3=_0x5bebb5===.*?;/, '')
code = patch(code, ',..._0x3628e3};return _0x142855;})', '};return _0x142855;}),_0x8e2ebb,_0x18d944,_0x1b4c00)')

// Load the model locally in either the worker or the main thread.
const worker = patch(read('hand-worker.bundle.js'), /async function _0x108c51\(\).*?(?=var _0x2e32fd=)/s,
  'async function _0x108c51(){return makeModel(embedded)}')
code = patch(code, /async function no\(\).*?(?=async function so\(\))/s, '')
code = patch(code, /new Worker\(new URL\(.*?import\.meta\.url\)\)/, 'await offlineWorker()')
code = patch(code, /await fetch\(_0x2c0583\(.*?_0x23f087\)/, 'new Response('+JSON.stringify(read('custom-config.json'))+')')
code = patch(code, "_0x791e57[_0x325103(0xab0,'z^J%')]=_0x3a7d41[_0x325103(0x2c6,'HTiG')]",
  '_0x791e57.src=thumbnail(_0x3a7d41)')
code = "import {fallbackModel as no,offlineWorker} from './hands.js';" + code

const result = await build({
  entryPoints:['src/fusion.js'], bundle:true, write:false, charset:'utf8', format:'esm', target:'es2021',
  minify:true, legalComments:'inline', logLevel:'error',
  plugins:[{name:'tree', setup(ctx) {
    ctx.onResolve({filter:/^\.\/engine\.js$/}, () => ({path:'engine', namespace:'tree'}))
    ctx.onLoad({filter:/^engine$/, namespace:'tree'}, () => ({contents:code, resolveDir:path.resolve('src')}))
    ctx.onResolve({filter:/^three$/}, () => ({path:'build/three.module.js', namespace:'three'}))
    ctx.onResolve({filter:/^three\/addons\//}, args => ({
      path:'examples/jsm/' + args.path.slice('three/addons/'.length), namespace:'three'
    }))
    ctx.onResolve({filter:/^\./, namespace:'three'}, args => ({
      path:path.posix.join(path.posix.dirname(args.importer), args.path), namespace:'three'
    }))
    ctx.onLoad({filter:/.*/, namespace:'three'}, args => ({contents:read('vendor/three/' + args.path)}))
  }}]
})
const js = result.outputFiles[0].text
assert.ok(!/<\/script/i.test(js + worker))

// The template uses zero-based [start, end) line ranges from the pinned upstream controls.
const controls = read('index.html').split(/\r?\n/)
controls[37] = patch(controls[37], '<div>', '<div hidden>')
controls[55] = patch(controls[55], /<label><input id="skeleton".*?<\/label>/, '')
controls[62] = patch(controls[62], /<footer>.*?<\/small><\/span>/, '<footer>')
const css = patch(read('christmas.css'), 'footer,#camera-inset,#hand-cursor', 'footer,#hide-camera,#hand-cursor')
const movie = fs.existsSync('inputs/winter.mp4')
let html = src('page.html').replace(/<!-- upstream:(\d+)-(\d+) -->/g, (_, start, end) => controls.slice(+start,+end).join('\n'))
html = patch(html, '{{movie}}', movie ? 'src="./winter.mp4" webkit-playsinline' : '')
html = patch(html, '<!-- styles -->', '<style>' + css + '\n' + src('fusion.css') + '</style>')

fs.mkdirSync('dist', {recursive:true})
const vision = file => fs.readFileSync('node_modules/@mediapipe/tasks-vision/' + file)
let resources = '<script type="text/plain" id="worker-js">' + worker + '</script>\n'
for (const [id, data, mime] of [
  ['vision', vision('vision_bundle.mjs'), 'text/javascript'],
  ['loader', vision('wasm/vision_wasm_internal.js'), 'text/javascript'],
  ['wasm', vision('wasm/vision_wasm_internal.wasm'), 'application/wasm'],
  ['task', task, 'application/octet-stream']
]) {
  fs.writeFileSync('dist/' + id + '.bin', gzipSync(data, {level:7}))
  resources += '<script type="application/octet-stream" id="' + id + '-bytes" data-mime="' + mime + '"></script>\n'
}
html = patch(html, '<!-- scripts -->', resources + '<script type="module">' + js + '</script>')
if (movie) fs.copyFileSync('inputs/winter.mp4', 'dist/winter.mp4')
else if (fs.existsSync('dist/winter.mp4')) throw new Error('Remove the previous dist/winter.mp4 before building without a movie')
fs.writeFileSync('dist/index.html', html)
console.log('Built dist/ ' + (movie ? 'with intro' : 'without intro'))
