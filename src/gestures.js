import { fireworks } from './fireworks.js'
import { jointTracker } from './joints.js'

// Measure in palm lengths. The camera reports x and y as fractions of different dimensions.
function pairPose([a, b], aspect) {
  const p = a.points, q = b.points
  const dist = (u, v) => Math.hypot(u.x - v.x, (u.y - v.y) * aspect)
  const size = (dist(p[0], p[9]) + dist(q[0], q[9])) / 2
  if (size < .01) return null
  const gap = dist(p[9], q[9]) / size
  const heart = gap > 1.05 && dist(p[0], q[0]) > 1.35 * size &&
    dist(p[8], q[8]) < .62 * size && dist(p[4], q[4]) < .65 * size &&
    [p, q].every(hand => (hand[4].y - hand[8].y) * aspect > .37 * size &&
      Math.abs(hand[9].x - hand[8].x) > .38 * size)
  return { heart, gap }
}

export function installGestures(engine, reduced) {
  const scene = engine.sceneState
  const grip = new engine.PinchTracker()
  const track = jointTracker(engine, document.getElementById('swap-hands'))
  const aim = document.getElementById('aim')
  const preview = aim.querySelector('img')
  const feedback = document.getElementById('gesture-feedback')
  const threshold = document.getElementById('threshold')
  const album = document.getElementById('album')
  const photo = document.getElementById('photo-dialog')
  const show = fireworks(scene, reduced)
  let target = -1, aimedAt = -Infinity, holding = false
  let candidate = null, candidateAt
  let treePhoto = false, changedAt = null, nextPhoto = 0, treeAlbum
  let heartSince = null, apartAt = -Infinity, contactAt = null, clapAt = -Infinity

  // On small screens the settings drawer covers the camera preview.
  document.getElementById('video').addEventListener('loadeddata', () => {
    const drawer = document.getElementById('settings-drawer')
    if (!drawer.hidden && drawer.contains(document.getElementById('start')))
      document.getElementById('settings-toggle').click()
  })

  function clearAim() {
    if (aimedAt === -Infinity) return
    scene.hovered = target = -1
    candidate = null
    aimedAt = -Infinity
    aim.className = ''
    preview.removeAttribute('src')
  }

  function point(tip, now) {
    const x = (1 - tip.x) * innerWidth, y = tip.y * innerHeight
    let next = scene.pick(x, y)
    // Keep a locked ball through a brief crossing or a twitch just before pinching.
    if (target >= 0 && scene.photos[target]?.group.visible && next !== target) {
      if (candidate !== next) {
        candidate = next
        candidateAt = now
      }
      if (now - candidateAt < 90) next = scene.hovered = target
    } else candidate = null
    if (next >= 0 && next !== target) preview.src = scene.photos[next].url
    target = next
    const pos = target < 0 ? { x, y } : scene.screenPhoto(target)
    const scale = target < 0 ? .25 : Math.max(.8, Math.min(1.25, innerHeight / 760))
    aim.style.transform = 'translate(' + pos.x + 'px,' + pos.y + 'px) translate(-50%,-50%) scale(' + scale + ')'
    aim.className = target < 0 ? 'active' : 'active locked'
  }

  function resetPair() {
    heartSince = contactAt = null
    apartAt = clapAt = -Infinity
  }

  function pair(frame) {
    const { hands, aspect, now } = frame
    const pose = hands.length === 2 && pairPose(hands, aspect)
    if (pose?.heart) {
      apartAt = -Infinity
      contactAt = null
      if (heartSince === null) heartSince = now
      if (now - heartSince < 260) return { text:'保持比心' }
      // Send the existing heart action through the same shape and caption transition.
      return { text:'双手比心 · 爱心', action:'four' }
    }
    heartSince = null
    if (now - clapAt < 650) return { text:'拍掌 · 烟花' }
    // A fast approach AND rebound distinguish a clap from holding both palms together.
    if (contactAt !== null) {
      if (now - contactAt > 360) contactAt = null
      else if (pose && pose.gap > 1.8) {
        contactAt = null
        clapAt = now
        show.burst()
        return { text:'拍掌 · 烟花' }
      } else return { text:'拍掌后分开双手' }
    }
    if (!pose || hands.some(h => h.gesture === 'fist' || h.gesture === 'pinch')) return
    if (pose.gap > 2.3) apartAt = now
    if (pose.gap < 1.15 && now - apartAt < 280) {
      apartAt = -Infinity
      contactAt = now
      return { text:'拍掌后分开双手' }
    }
  }

  function update(frame, detail) {
    if (!frame || album.open) {
      resetPair()
      grip.reset()
      clearAim()
      if (holding || treePhoto) detail.photoEdge = 'release'
      holding = treePhoto = false
      changedAt = treeAlbum = null
      if (!frame) show.stop()
      return
    }

    const { hands, now } = frame
    const right = hands.length === 1 && hands[0].side === '右手' ? hands[0] : undefined
    const isL = right?.gesture === 'point' && right.thumbOpen
    const tree = scene.shape === 'tree'
    if (!tree || treeAlbum !== scene.photos) {
      nextPhoto = 0
      treeAlbum = scene.photos
    }
    // In tree mode, the L itself holds the photo. Ignore brief tracking gaps.
    if (treePhoto) {
      if (isL && tree) changedAt = null
      else changedAt ??= now
      const delay = !right || right.gesture === 'unknown' ? 500 :
        right.gesture === 'pinch' || right.gesture === 'fist' ? 60 : 180
      if (!tree || (changedAt !== null && now - changedAt >= delay)) {
        treePhoto = false
        changedAt = null
        detail.photoEdge = 'release'
        return { text:'再张开 L 形看下一张' }
      }
      detail.photoEdge = null
      return { text:'右手 L 形 · 合拢收回' }
    }
    if (!tree || !isL || photo.open || detail.photoEdge) changedAt = null
    if (holding) {
      const edge = grip.update(right, now, threshold.valueAsNumber, 'none')
      holding = edge !== 'release'
      detail.photoEdge = edge
      return { text: holding ? '右手捏住 · 松开归位' : '照片归位' }
    }
    if (photo.open || detail.photoEdge || detail.action === 'pinch') {
      grip.reset()
      clearAim()
      resetPair()
      return
    }
    if (tree) {
      grip.reset()
      clearAim()
      if (!isL) return pair(frame)
      resetPair()
      changedAt ??= now
      if (now - changedAt >= 100) {
        const order = engine.photoOrder()
        if (order.length && engine.grabPhoto(order[nextPhoto])) {
          treePhoto = true
          changedAt = null
          nextPhoto = (nextPhoto + 1) % order.length
        }
      }
      return { text:treePhoto ? '右手 L 形 · 合拢收回' : '保持 L 形' }
    }
    if (isL) {
      aimedAt = now
      point(right.points[8], now)
    }
    if (!hands.length && now - aimedAt < 150) return { text:'保持瞄准' }
    // Keep the last lit ball briefly as the index finger bends toward the thumb.
    if (right && now - aimedAt < 420 && ['point','unknown','pinch'].includes(right.gesture)) {
      const edge = grip.update(right, now, threshold.valueAsNumber, 'none')
      if (edge === 'press' && target >= 0 && engine.grabPhoto(target)) {
        holding = true
        clearAim()
        return { text:'右手捏住 · 松开归位' }
      }
      return { text: target < 0 ? '食指瞄准照片球' : '已选中 · 捏合查看' }
    }
    grip.reset()
    clearAim()
    return pair(frame)
  }

  engine.observeHands((frame, detail) => {
    if (!frame) track(null)
    const hint = update(frame, detail)
    if (hint) detail.action = detail.gesture = hint.action ?? 'none'
    const text = hint ? hint.text : ''
    if (feedback.textContent !== text) feedback.textContent = text
  }, track)
}
