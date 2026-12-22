const screenDistance = (a, b, aspect) => Math.hypot(a.x - b.x, (a.y - b.y) * aspect)

// Suppress small variations relative to hand size. Let fast finger and palm motion
// through immediately so that a pinch or clap isn't averaged across several poses.
function smooth(points, previous, scale, elapsed, distance) {
  return points.map((p, i) => {
    const q = previous[i]
    const motion = distance(p, q) / scale
    const alpha = 1 - Math.exp(-elapsed / 140 - 7 * Math.max(0, motion - .025))
    return {
      x: q.x + (p.x - q.x) * alpha,
      y: q.y + (p.y - q.y) * alpha,
      z: q.z + (p.z - q.z) * alpha
    }
  })
}

function classify(hand, prior, aspect, threshold, { angle, distance, classifyHand }) {
  const p = hand.worldPoints
  // Apply the original depth + image-plane pinch test to both hands.
  const pose = classifyHand(p, hand.points, aspect, threshold)
  hand.ratio = pose.ratio
  hand.screenRatio = pose.screenRatio
  if (pose.ratio === null) return 'unknown'

  // Each finger has two hinge angles. Use a wider range while it stays extended.
  let folded = 0
  hand.raised = [5, 9, 13, 17].map((base, i) => {
    const pip = angle(p[base], p[base + 1], p[base + 2])
    const dip = angle(p[base + 1], p[base + 2], p[base + 3])
    const reach = distance(p[0], p[base + 3]) / distance(p[0], p[base])
    const margin = prior?.raised?.[i] ? 9 : 0
    if (reach < 1.12 && (pip < 125 || dip < 115)) folded++
    return pip > 143 - margin && dip > 128 - margin && reach > 1.29 - margin * .008
  })
  if (folded === 4) return 'fist'
  if (pose.gesture === 'pinch' && pose.screenRatio !== null && pose.screenRatio < threshold + .18)
    return 'pinch'

  // Project the thumb onto the palm axis. A curled thumb shouldn't start aiming.
  let span = 0
  for (const axis of ['x','y','z'])
    span += (p[4][axis] - p[5][axis]) * (p[5][axis] - p[17][axis])
  span /= distance(p[5], p[17]) ** 2
  hand.thumbOpen = span > (prior?.thumbOpen ? .15 : .23) &&
    angle(p[1], p[2], p[3]) > 108 && angle(p[2], p[3], p[4]) > 116

  const count = hand.raised.filter(Boolean).length
  if (count === 4) {
    if (hand.thumbOpen) return 'open'
    return span < .14 ? 'four' : 'unknown'
  }
  if (!count || !hand.raised.slice(0, count).every(Boolean)) return 'unknown'
  return ['point','two','three'][count - 1]
}

export function jointTracker(engine, swap) {
  let previous = [], lastTime = -Infinity, swapped = swap.checked
  return function track(frame, threshold) {
    if (!frame) {
      previous = []
      return
    }
    const { hands, now, aspect } = frame
    const elapsed = now - lastTime
    if (swap.checked !== swapped || elapsed > 200 || elapsed <= 0) previous = []
    swapped = swap.checked
    const dist = (a, b) => screenDistance(a, b, aspect)

    // Match wrists and palm centres before trusting a changed handedness label.
    // Detection order can reverse even while both hands are still.
    const matches = []
    for (const hand of hands) {
      const p = hand.points
      hand.size = Math.max(dist(p[0], p[9]), dist(p[5], p[17]))
      for (const old of previous) {
        const q = old.points
        const shift = (dist(p[0], q[0]) + dist(p[9], q[9])) / (hand.size + old.size)
        const same = hand.side === old.side
        if (shift < (same ? 1.6 : .65)) matches.push({ hand, old, cost:shift + (same ? 0 : .2) })
      }
    }
    const paired = new Map(), used = new Set()
    for (const { hand, old } of matches.sort((a, b) => a.cost - b.cost)) {
      if (paired.has(hand) || used.has(old)) continue
      paired.set(hand, old)
      used.add(old)
    }
    for (const hand of hands) {
      let prior = paired.get(hand)
      if (prior && prior.side !== hand.side) {
        const since = prior.changedAt ?? now
        if (now - since < 130 && prior.side !== '未知') {
          hand.changedAt = since
          hand.side = prior.side
        } else prior = undefined
      }
      const world = hand.worldPoints
      const width = engine.distance(world[5], world[17])
      if (hand.size < .01 || width < 1e-6) {
        hand.gesture = 'unknown'
        hand.ratio = null
        continue
      }
      if (prior && prior.size >= .01) {
        hand.points = smooth(hand.points, prior.points, hand.size, elapsed, dist)
        hand.worldPoints = smooth(world, prior.worldPoints, width, elapsed, engine.distance)
      }
      hand.gesture = classify(hand, prior, aspect, threshold, engine)
    }
    if (hands.length) {
      previous = hands
      lastTime = now
    }
  }
}
