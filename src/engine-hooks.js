// Register before vi() installs the original action handler on window.
let sample, receiveHands, refineHands;
window.addEventListener('hand-frame', ({ detail }) => {
  receiveHands?.(sample, detail);
  sample = undefined;
});
export const ready = vi();
export { bi as loadPhotos, Fe as photoOrder, mt as importedCount, w as sceneState };
export { Gt as PinchTracker, di as angle, nt as distance, ao as classifyHand };

// Keep the normalized landmarks private and use the original camera stop/release event.
export function observeHands(handle, refine) {
  receiveHands = handle;
  refineHands = refine;
}

let handsPaused = false;
export function cameraReady() {
  return ge && lt?.getVideoTracks()[0]?.readyState === 'live';
}

export async function warmHands() {
  if (!cameraReady()) await po();
  if (!cameraReady()) {
    if (lt && !ge) gt();
    return;
  }
  // Wait for a real inference result, including a valid empty frame.
  await new Promise(resolve => window.addEventListener('hand-frame', resolve, { once: true }));
}

export function pauseHands(pause) {
  if (pause === handsPaused) return;
  handsPaused = pause;
  if (pause) {
    cancelAnimationFrame(xe);
    sample = undefined;
    Yt.reset();
    Nt.reset();
    ho.reset();
    if (W.open || _) Rt();
    window.dispatchEvent(new CustomEvent('hand-frame', {
      detail: { action:'none', gesture:'none', photoEdge:'release' }
    }));
  } else if (ge && !be) {
    Ee = -1;
    _t = 0;
    $t = performance.now();
    xe = requestAnimationFrame(uo);
  }
}

// The existing detector validates the 21 points and maps camera labels first.
// Use the same filtered frame for the preview, the pair tracker and both pinch trackers.
function prepareFrame(hands, aspect, now, threshold) {
  if (v('tree-app').inert) return [];
  sample = { hands, aspect, now };
  refineHands(sample, threshold);
  if (Vt.checked && !wt.hidden && O.clientWidth) {
    for (const hand of hands) {
      const finger = hand.points[8], thumb = hand.points[4];
      const unit = Math.max(O.width / O.clientWidth, O.height / O.clientHeight);
      U.save();
      U.shadowColor = '#071911da';
      U.shadowOffsetY = .85 * unit;
      mi(hand.points, hand.side);
      const pinch = hand.gesture === 'pinch';
      U.lineWidth = 1.6 * unit;
      U.strokeStyle = pinch ? '#6cffbf' : '#fff3bb';
      U.beginPath();
      if (pinch) {
        U.moveTo(thumb.x * O.width, thumb.y * O.height);
        U.lineTo(finger.x * O.width, finger.y * O.height);
      }
      U.arc(finger.x * O.width, finger.y * O.height, 5 * unit, 0, Math.PI * 2);
      U.stroke();
      U.restore();
    }
  }
  return hands;
}

export function grabPhoto(index) {
  const position = Fe().indexOf(index);
  if (position < 0 || _ || W.open || ct) return false;
  ct = true;
  yt(position);
  return true;
}

export function resetAlbum() {
  Rt();
  w.clearPhotos();
  Ct.length = 0;
  Et = -1;
  bt = mt = te = 0;
  Le();
}

// Keep the full-size image for the viewer and share a small preview between lists.
function thumbnail(photo) {
  if (!photo.preview) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 144;
    canvas.getContext('2d').drawImage(photo.texture.image, 0, 0, 144, 144);
    photo.preview = canvas.toDataURL('image/jpeg', .88);
  }
  return photo.preview;
}
