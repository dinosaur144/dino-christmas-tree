const $ = id => document.getElementById(id)
const intro = $('opening'), movie = $('movie'), app = $('tree-app')
const hasIntro = movie.hasAttribute('src')
$('replay').hidden = !hasIntro
const album = $('album'), list = $('photo-order-list'), input = $('photos')
const count = $('fx-photo-count')
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const compact = matchMedia('(max-width:920px),(max-height:560px),(max-aspect-ratio:1/1)')
const cinema = intro.querySelector('.cinema')
const studio = $('studio'), root = document.documentElement
const desktop = matchMedia('(any-pointer:fine)').matches || !navigator.maxTouchPoints
const offline = location.protocol === 'file:' || location.protocol === 'content:'
let leaving = false, prepared = false, restoreSpin = false
let engine, files = [], busy = false, editing = 'add'

// Keep a single set of controls and preserve their listeners through rotation.
function placeControls() {
  const options = $('compact-options')
  if (compact.matches) {
    options.append($('start'), $('stop'), $('fullscreen'), $('motion'), $('quality'))
  } else {
    document.querySelector('.panel-actions').prepend($('start'), $('stop'))
    document.querySelector('.top-actions').append($('fullscreen'))
    document.querySelector('footer').append($('motion'), $('quality'))
  }
}
placeControls()
compact.addEventListener('change', placeControls)
$('fullscreen').hidden = !document.fullscreenEnabled

// Both the film and the camera use the same field of view and vertical offset.
function framing() {
  if (!compact.matches) return { zoom:1, up:0 }
  if (innerHeight <= 560 && innerWidth > innerHeight)
    return { zoom:1, up:0 }
  const zoom = Math.min(.94, innerWidth / innerHeight * 1.72,
    Math.max(.52, (1 - 312 / innerHeight) / .65))
  return { zoom, up:innerHeight < 601 && innerHeight >= innerWidth ? 60 : 32 }
}

let lensFrame, shotFrame
function fitCamera(animate) {
  cancelAnimationFrame(lensFrame)
  const { camera, shape } = engine.sceneState
  const { zoom, up } = framing()
  const widthLimit = shape === 'heart' ? 1.34 : shape === 'cloud' ? .82 : 1.72
  const end = compact.matches ? Math.min(zoom, innerWidth / innerHeight * widthLimit) : zoom
  const start = camera.zoom, time = performance.now()
  if (up) camera.setViewOffset(innerWidth, innerHeight, 0, up, innerWidth, innerHeight)
  else camera.clearViewOffset()
  function adjust(now) {
    const t = animate && !reduced.matches && end !== start ? ease((now - time) / 360) : 1
    camera.zoom = start + (end - start) * t
    camera.updateProjectionMatrix()
    if (t < 1) lensFrame = requestAnimationFrame(adjust)
  }
  adjust(time)
}

// OrbitControls handles rotation and pinch. A second finger cancels the ball tap.
const touches = new Set()
let zooming = false
$('scene').addEventListener('pointerdown', event => {
  if (event.pointerType !== 'touch') return
  touches.add(event.pointerId)
  if (touches.size > 1) zooming = true
}, true)
for (const type of ['pointerup','pointercancel']) {
  $('scene').addEventListener(type, event => {
    if (!touches.delete(event.pointerId)) return
    if (zooming && type === 'pointerup') event.stopImmediatePropagation()
    if (!touches.size) zooming = false
  })
}

function stageTree() {
  const scene = engine.sceneState
  if (!document.querySelector('[data-shape="tree"]').classList.contains('selected'))
    document.querySelector('[data-shape="tree"]').click()
  scene.controls.reset()
  restoreSpin = scene.autoRotate
  scene.autoRotate = false
  scene.group.rotation.y = scene.spin = 0
}

function ease(t) {
  const x = Math.max(0, Math.min(1, t))
  return x * x * (3 - 2 * x)
}

// The film's last camera pose matches the live crown and skirt at 16:9.
// Use the media clock so a slow download cannot move the handoff ahead of the picture.
function syncShot() {
  if (leaving || intro.hidden) return
  const t = movie.currentTime
  if (!reduced.matches && (compact.matches || t >= 15.18)) {
    const arrive = ease((t - 15.18) / 1.76)
    const { zoom, up } = framing()
    const fit = Math.max(1, innerHeight * 16 / (innerWidth * 9))
    const start = compact.matches ? Math.max(1, fit * .91) : 1
    const scale = start + (fit * zoom - start) * arrive
    const x = start > 1.6 ? -.099 * innerWidth * scale * ease((t - 13) / 1.65) * (1 - arrive) : 0
    movie.style.transform = 'translate(' + x + 'px,' + (-up * arrive) + 'px) scale(' + scale + ')'
    cinema.inert = t > 16.2
    if (prepared) {
      intro.style.opacity = 1 - ease((t - 16.62) / 1.34)
      if (t >= 17.55) app.classList.add('presented')
    }
  }
  if (!movie.paused && !movie.ended) shotFrame = requestAnimationFrame(syncShot)
}

async function playIntro() {
  studio.hidden = true
  $('play').hidden = true
  try {
    await movie.play()
  } catch (error) {
    if (movie.error) finishIntro()
    else if (!leaving) {
      exitTake()
      $('play').hidden = false
    }
  }
}

async function finishIntro() {
  if (leaving || intro.hidden) return
  leaving = true
  studio.hidden = true
  movie.pause()
  intro.inert = true
  if (!prepared) {
    $('play').textContent = '正在点亮圣诞树…'
    $('play').hidden = false
    await treeReady
    $('play').hidden = true
    $('play').textContent = '播放开场'
  }
  const fadeTime = reduced.matches || intro.style.opacity === '0' ? 0 : 360
  if (fadeTime) intro.classList.add('leaving')
  app.classList.add('presented')
  setTimeout(() => {
    intro.hidden = true
    app.inert = false
    if (prepared) {
      engine.sceneState.autoRotate = restoreSpin
      engine.pauseHands(false)
    }
    leaving = false
  }, fadeTime)
}

function rewind() {
  cancelAnimationFrame(shotFrame)
  movie.pause()
  if (prepared) {
    engine.pauseHands(true)
    if (intro.hidden) stageTree()
    engine.sceneState.hovered = -1
  }
  app.inert = true
  app.classList.remove('presented')
  intro.hidden = false
  intro.inert = false
  cinema.inert = false
  $('play').hidden = true
  intro.classList.remove('leaving')
  intro.style.removeProperty('opacity')
  movie.style.removeProperty('transform')
  movie.currentTime = 0
}

function replay() {
  if (!hasIntro || leaving || !intro.hidden) return
  rewind()
  playIntro()
}

function exitTake() {
  root.classList.remove('take')
  if (document.fullscreenElement) document.exitFullscreen()
}

function take(standby) {
  if (!prepared || busy || leaving || $('roll').disabled || $('camera').disabled) return
  rewind()
  root.classList.add('take')
  if (!standby) return playIntro()
  studio.hidden = false
  updateStudioStatus()
  // Ask for fullscreen before the recording starts, never over the opening shot.
  if (!document.fullscreenElement && document.fullscreenEnabled)
    root.requestFullscreen().catch(() => root.classList.remove('take'))
}

function updateSound() {
  $('sound').setAttribute('aria-pressed', String(!movie.muted))
  $('sound').querySelector('span').textContent = movie.muted ? '开启原声' : '关闭原声'
}

function updateStudioStatus() {
  const albumInfo = files.length ? '已载入 ' + files.length + ' 张照片' : '当前为示例照片'
  $('studio-status').textContent = engine.cameraReady() ? '摄像头和手势已就绪 · ' + albumInfo :
    $('status').textContent + ' 仍可播放开场。'
}

async function prepareStudio() {
  studio.hidden = false
  $('skip').firstChild.textContent = '进入圣诞树换照片'
  movie.muted = false
  updateSound()
  await treeReady
  if (!prepared) {
    $('studio-status').textContent = $('loading').textContent
    return
  }
  if (!studio.hidden && !$('start').disabled) {
    $('studio-status').textContent = '请先允许摄像头，正在准备手势识别…'
    await engine.warmHands()
  }
  if (!studio.hidden) {
    engine.pauseHands(true)
    updateStudioStatus()
  }
  $('standby').disabled = $('roll').disabled = false
}

$('play').onclick = playIntro
$('standby').onclick = () => take(true)
$('roll').onclick = () => take(false)
document.addEventListener('fullscreenchange', () => {
  if (!document.fullscreenElement) root.classList.remove('take')
})
window.addEventListener('camera-error', () => {
  if (!studio.hidden) $('studio-status').textContent = $('status').textContent
})
$('skip').onclick = finishIntro
$('replay').onclick = replay
document.querySelector('.brand').onclick = e => { e.preventDefault(); replay() }
movie.onended = movie.onerror = finishIntro
movie.onplay = syncShot
$('sound').onclick = () => {
  movie.muted = !movie.muted
  updateSound()
  if (movie.paused && studio.hidden) playIntro()
}
document.addEventListener('keydown', e => {
  const clean = root.classList.contains('take')
  const shortcut = !e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.isComposing &&
    !album.open && (clean || !e.target.closest('input,select,textarea,[contenteditable],#photo-dialog'))
  if (shortcut && e.key === 'Escape' && clean) {
    e.preventDefault()
    e.stopImmediatePropagation()
    exitTake()
    return
  }
  if (hasIntro && shortcut && ['KeyF','Space','KeyM'].includes(e.code) &&
      !(e.code === 'Space' && !clean && e.target.matches('button:focus-visible,summary'))) {
    e.preventDefault()
    e.stopImmediatePropagation()
    if (!e.repeat) {
      if (e.code === 'KeyM') {
        movie.muted = !movie.muted
        updateSound()
      } else take(e.code === 'KeyF')
    }
    return
  }
  if (!intro.hidden && e.key === 'Escape') finishIntro()
  if (!intro.hidden || album.open) e.stopImmediatePropagation()
}, true)

// One local album. Store the originals so changing one picture never recompresses its neighbors.
function message(text) {
  $('notice').textContent = $('album-info').textContent = text
}

function ordered() {
  return files.length ? engine.photoOrder().map(i => files[i]) : []
}

function save() {
  message(files.length ? files.length + ' 张照片仅在本页展示，刷新后需重新选择' : '照片已移除，当前展示示例卡片')
}

function updateList() {
  $('manage').hidden = !files.length
  $('add').querySelector('span').textContent = files.length ? '添加照片' : '放入我的照片'
  $('append').disabled = $('add').disabled = files.length >= Number(count.max)
  $('total').textContent = files.length + ' / ' + count.max
  if (!files.length) {
    album.close()
    return
  }
  for (const [i, row] of [...list.children].entries()) {
    if (row.querySelector('button')) continue
    for (const action of ['替换', '移除']) {
      const button = document.createElement('button')
      button.textContent = action
      button.setAttribute('aria-label', action + '第 ' + (i + 1) + ' 张')
      button.onclick = () => action === '替换' ? choose(i) : edit('remove', [], i)
      row.append(button)
    }
  }
}

function setCount(n) {
  if (Number(count.value) === n && engine.sceneState.photos.length === n) return
  count.value = String(n)
  count.dispatchEvent(new Event('input', { bubbles: true }))
  count.dispatchEvent(new Event('change', { bubbles: true }))
}

async function display(next) {
  setCount(next.length || Number(count.defaultValue))
  if (next.length) {
    await engine.loadPhotos(next)
    if (engine.importedCount !== next.length) throw new Error('有照片无法读取，请重新选择')
  } else engine.resetAlbum()
  files = next
  updateList()
}

function choose(action) {
  if (busy) return
  editing = action
  input.multiple = typeof action !== 'number'
  input.value = ''
  input.click()
}

async function edit(action, selected, removeIndex) {
  if (busy) return
  const next = ordered()
  if (action === 'remove') next.splice(removeIndex, 1)
  else if (action === 'group') next.splice(0, next.length, ...selected)
  else if (action === 'add') next.push(...selected)
  else next[action] = selected[0]
  if (next.length > Number(count.max)) return message('最多可挂 21 张照片，请减少选择或更换整组')
  busy = true
  list.inert = true
  message('正在布置照片…')
  try {
    for (const file of selected) {
      if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 25 * 1024 * 1024)
        throw new Error('请选择单张不超过 25 MB 的 JPG、PNG 或 WebP 图片')
      const bitmap = await createImageBitmap(file)
      bitmap.close()
    }
    const previous = ordered()
    try {
      await display(next)
    } catch (error) {
      await display(previous)
      throw error
    }
    save()
  } catch (error) {
    message(error instanceof DOMException ? '无法读取照片，请换一张图片' : error.message)
  } finally {
    busy = false
    list.inert = false
    input.value = ''
  }
}

input.addEventListener('change', event => {
  event.stopImmediatePropagation()
  if (input.files.length) edit(editing, [...input.files])
}, true)
$('add').onclick = $('append').onclick = () => choose('add')
$('group').onclick = () => choose('group')
$('manage').onclick = () => { updateList(); album.showModal() }
$('close-album').onclick = () => album.close()
list.addEventListener('change', () => {
  updateList()
  save()
})
async function startTree() {
  $('add').disabled = true
  engine = await import('./engine.js')
  await engine.ready
  if (!engine.sceneState) throw new Error('WebGL 初始化失败')
  fitCamera(false)
  window.addEventListener('resize', () => fitCamera(false))
  const dock = document.querySelector('.shape-dock')
  new MutationObserver(() => fitCamera(true)).observe(dock, {
    subtree:true, attributes:true, attributeFilter:['class']
  })
  if (compact.matches) {
    $('quality').value = 'low'
    $('quality').dispatchEvent(new Event('change'))
    $('status').textContent = '可直接触摸操作。开启手势需要浏览器允许访问摄像头。'
  }
  if (!navigator.mediaDevices?.getUserMedia || (offline && !globalThis.DecompressionStream)) {
    $('start').disabled = true
    $('status').textContent = '当前浏览器不支持本地摄像头手势，可直接触摸或点击照片球。'
  }
  const { installGestures } = await import('./gestures.js')
  installGestures(engine, reduced)
  // Keep the 3D engine warm at low cost until the movie approaches the handoff.
  const scene = engine.sceneState
  scene.renderer.setAnimationLoop(time => {
    if (!intro.hidden && !leaving && movie.currentTime < 13 && time - scene.last < 140) return
    scene.animate(time)
  })
  $('lighting-controls').addEventListener('reset', event => {
    if (!files.length) return
    event.preventDefault()
    event.stopImmediatePropagation()
    for (const field of event.target.querySelectorAll('input,select')) {
      if (field === count) continue
      const check = field.type === 'checkbox'
      const key = check ? 'checked' : 'value'
      const initial = field.tagName === 'SELECT' ? field.querySelector('option[selected]').value
        : check ? field.defaultChecked : field.defaultValue
      if (field[key] === initial) continue
      field[key] = initial
      field.dispatchEvent(new Event('input', { bubbles: true }))
      field.dispatchEvent(new Event('change', { bubbles: true }))
    }
  }, true)
  if (reduced.matches && $('motion').textContent.includes('暂停')) $('motion').click()
  engine.sceneState.controls.saveState()
  stageTree()
  $('add').disabled = files.length >= Number(count.max)
  prepared = true
}
const treeReady = startTree().catch(error => {
  console.error(error)
  $('loading').textContent = '圣诞树未能加载，请确认浏览器已开启硬件加速后刷新'
  $('loading').hidden = false
})
if (!hasIntro || movie.error || movie.ended) finishIntro()
else if (desktop) prepareStudio()
else if (reduced.matches) $('play').hidden = false
else playIntro()
