// Inflate the detector only when the camera is explicitly requested.
let modelAssets, workerUrl

function unpackHands() {
  if (!globalThis.DecompressionStream) throw new Error('请用新版浏览器开启手势，或直接触摸照片球。')
  if (!modelAssets) modelAssets = Promise.all(['vision','loader','wasm','task'].map(async id => {
    const el = document.getElementById(id + '-bytes')
    const response = await fetch('./' + id + '.bin')
    if (!response.ok) throw new Error('手势资源加载失败 ' + id + ' ' + response.status)
    const compressed = await response.blob()
    const bytes = await new Response(compressed.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
    return new Blob([bytes], {type:el.dataset.mime})
  }))
  return modelAssets
}

async function createModel([vision, wasmLoaderPath, wasmBinaryPath, modelAssetPath]) {
  const { HandLandmarker } = await import(vision)
  const options = {
    baseOptions:{modelAssetPath,delegate:'GPU'}, runningMode:'VIDEO', numHands:2,
    minHandDetectionConfidence:.6, minHandPresenceConfidence:.6, minTrackingConfidence:.6
  }
  const files = { wasmLoaderPath, wasmBinaryPath }
  try {
    return await HandLandmarker.createFromOptions(files, options)
  } catch {
    options.baseOptions.delegate = 'CPU'
    return HandLandmarker.createFromOptions(files, options)
  }
}

export async function fallbackModel() {
  return createModel((await unpackHands()).map(blob => URL.createObjectURL(blob)))
}

export async function offlineWorker() {
  if (!workerUrl) {
    // file: pages and their workers may have different opaque origins.
    // Pass blobs once and create the module URLs in the worker that uses them.
    const code = 'const makeModel = ' + createModel.toString() + `;
      let embedded
      self.addEventListener('message', event => {
        event.stopImmediatePropagation()
        embedded = event.data.map(blob => URL.createObjectURL(blob))
      }, {once:true});
    `
    const src = document.getElementById('worker-js').textContent
    workerUrl = URL.createObjectURL(new Blob([code, src], {type:'text/javascript'}))
  }
  const assets = await unpackHands()
  const worker = new Worker(workerUrl)
  worker.postMessage(assets)
  return worker
}
