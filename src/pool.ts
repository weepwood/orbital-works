import type { Factory } from './sim.ts'
import { commit, partition, seed, type Result } from './partition.ts'
declare const WORKER_SOURCE: string
export class Pool {
  mode = 0 // 0 auto, 1 synchronous, 2 or 4 cap
  failed = false
  workers: Worker[] = []
  sim?: Factory
  rev = -1
  layout?: ReturnType<typeof partition>
  busy = false
  generation = 0
  watchdog = 0
  elapsed = 0
  compute = 0
  deferred = 0
  batches = 0
  samples: number[] = []
  record(start: number, n: number) {
    this.elapsed = (performance.now() - start) / n
    this.samples[this.batches++ % 200] = this.elapsed
  }
  p95() {
    const sorted = [...this.samples].sort((a, b) => a - b)
    return sorted[Math.ceil(sorted.length * 0.95) - 1] || 0
  }
  reset() {
    this.generation++
    this.workers.forEach((w) => w.terminate())
    this.workers = []
    clearTimeout(this.watchdog)
    this.busy = false
    this.rev = -1
    this.layout = undefined
    this.elapsed = this.compute = this.batches = 0
    this.samples = []
    this.deferred = 0
  }
  fallback() {
    this.failed = true
    this.reset()
  }
  configure(s: Factory) {
    if (s === this.sim && this.rev === s.revision) return
    this.reset()
    this.sim = s
    this.rev = s.revision
    const cap = this.mode || Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 4) - 1))
    this.layout = partition(s, cap)
    if (
      this.failed ||
      this.mode === 1 ||
      s.w.career ||
      (!this.mode && s.grid.size < 256) ||
      !this.layout.parts.length
    )
      return
    const epoch = this.generation
    let url = ''
    try {
      url = URL.createObjectURL(new Blob([WORKER_SOURCE], { type: 'text/javascript' }))
      for (const part of this.layout.parts) {
        const worker = new Worker(url, { name: '轨道分区 ' + (1 + this.workers.length) })
        this.workers.push(worker)
        worker.onerror = (e) => {
          e.preventDefault()
          if (epoch === this.generation) this.fallback()
        }
        worker.onmessageerror = () => {
          if (epoch === this.generation) this.fallback()
        }
        worker.postMessage(seed(s, part))
      }
    } catch {
      this.fallback()
    } finally {
      if (url) URL.revokeObjectURL(url)
    }
  }
  run(s: Factory, steps: number) {
    this.configure(s)
    if (this.busy || !steps) return 0
    const t = performance.now()
    if (!this.workers.length) {
      s.run(steps)
      this.record(t, steps)
      this.compute = this.elapsed
      return steps
    }
    const count = Math.min(8, steps)
    this.launch(s, count)
    return count
  }
  private launch(s: Factory, count: number) {
    const t = performance.now()
    const n = this.layout!.cuts || (s.power < s.demand && s.w.level < s.w.orders.length) ? 1 : count
    const tick = s.w.tick,
      epoch = this.generation,
      replies: Result[] = []
    this.busy = true
    this.watchdog = window.setTimeout(() => this.fallback(), 4000)
    let left = this.workers.length
    try {
      this.workers.forEach((worker, i) => {
        worker.onmessage = ({ data }: MessageEvent<Result>) => {
          if (this.generation !== epoch) return
          if (this.rev !== s.revision || s.w.tick !== tick) {
            this.reset()
            return
          }
          if (data.tick !== tick + n) {
            this.fallback()
            return
          }
          replies[i] = data
          if (--left) return
          clearTimeout(this.watchdog)
          this.deferred = commit(s, this.layout!.parts, replies, this.layout!.observe)
          this.busy = false
          this.compute = Math.max(...replies.map((r) => r.ms)) / n
          this.record(t, n)
          if (count > n) this.launch(s, count - n)
        }
        worker.postMessage({
          type: 'run',
          tick,
          n,
          power: s.power,
          demand: s.demand,
          fixes: this.layout!.parts[i].fixes,
        })
      })
    } catch {
      this.fallback()
    }
  }
}
