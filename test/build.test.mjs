import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { jointTracker } from '../src/joints.js'

test('the page uses relative assets and matches the optional intro', () => {
  const html = fs.readFileSync('dist/index.html', 'utf8')
  assert.doesNotMatch(html, /<!-- upstream:|{{movie}}|<!-- scripts -->|<!-- styles -->/)
  assert.ok(html.includes('照片仅在本页展示，刷新后需重新选择'))
  const movie = fs.existsSync('inputs/winter.mp4')
  assert.equal(html.includes('src="./winter.mp4"'), movie)
  assert.equal(fs.existsSync('dist/winter.mp4'), movie)
  const controls = html.slice(0, html.indexOf('<script type="text/plain"'))
  for (const id of ['skeleton', 'camera-inset', 'photos', 'scene', 'gesture-guide', 'photo-dialog']) {
    assert.equal(controls.split('id="' + id + '"').length, 2, id)
  }
})

test('compressed local model and WebAssembly round-trip intact', () => {
  const unpack = name => gunzipSync(fs.readFileSync('dist/' + name + '.bin'))
  assert.ok(unpack('task').equals(fs.readFileSync('.cache/hand_landmarker.task')))
  assert.ok(WebAssembly.validate(unpack('wasm')))
})

test('a brief left/right label change is suppressed and a sustained change is accepted', () => {
  const track = jointTracker({
    distance: (a, b) => Math.hypot(a.x-b.x, a.y-b.y, a.z-b.z),
    classifyHand: () => ({ratio:null})
  }, {checked:false})
  const points = Array.from({length:21}, (_, i) => ({x:i / 30, y:.2, z:0}))
  function frame(now, side) {
    const hand = {points, worldPoints:points, side}
    track({hands:[hand], now, aspect:1}, .4)
    return hand.side
  }
  assert.equal(frame(0, '右手'), '右手')
  assert.equal(frame(30, '左手'), '右手')
  assert.equal(frame(100, '左手'), '右手')
  assert.equal(frame(170, '左手'), '左手')
  track(null)
  assert.equal(frame(200, '右手'), '右手')
})
