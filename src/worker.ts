import { init, simulate, type Init, type Batch } from './partition.ts'
let sim: ReturnType<typeof init>
self.onmessage = ({ data }: MessageEvent<Init | Batch>) => {
  if (data.type === 'init') {
    sim = init(data)
    return
  }
  const result = simulate(sim, data)
  self.postMessage(result, { transfer: [result.data.buffer] })
}
