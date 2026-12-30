import { Factory, validate, type Design, type World } from './sim.ts'
import { pioneer, scenes, type Scene } from './plans.ts'
import { startLine, prepared } from './warm.ts'
const prefix = 'orbitalWorks.3.'
const ref = '@db'
type Saved = { world: World; template?: Design }
function connectDB() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open('orbitalWorks.v2', 1)
    const timer = window.setTimeout(() => reject(Error('timeout')), 2200)
    req.onupgradeneeded = () => req.result.createObjectStore('saves')
    req.onblocked = req.onerror = () => reject(Error('blocked'))
    req.onsuccess = () => {
      clearTimeout(timer)
      resolve(req.result)
    }
  })
}
export class Session {
  slots = new Map<string, World>()
  current = scenes[14]
  sim = new Factory(this.current.b)
  undo: World[] = []
  sound = false
  issue = ''
  db?: IDBDatabase
  ready = this.open()
  blocked = new Set<string>()
  async open() {
    try {
      this.db = await connectDB()
    } catch {}
    try {
      this.sound = this.read('audio') === 'on'
      let custom = this.read('customTemplate')
      for (const id of [...scenes.map((s) => s.id), 'custom', 'career']) {
        if (this.read('slot.' + id) !== ref) continue
        try {
          const saved = await new Promise<Saved>((resolve, reject) => {
            if (!this.db) return reject()
            const request = this.db.transaction('saves').objectStore('saves').get(id)
            request.onsuccess = () => (request.result ? resolve(JSON.parse(request.result)) : reject())
            request.onerror = () => reject()
          })
          validate(saved.world)
          this.slots.set(id, saved.world)
          if (id === 'custom' && saved.template) custom = JSON.stringify(saved.template)
        } catch {
          this.blocked.add(id)
          this.issue = '大地图存档暂不可用，已保护原存档。请重新打开游戏。'
        }
      }
      if (custom && custom !== ref) scenes.push(this.custom(validate(JSON.parse(custom))))
      const id = this.read('active')
      this.current = id === 'career' ? pioneer : scenes.find((s) => s.id === id) || this.current
    } catch {
      this.issue = '无法读取浏览器存储，建议导出蓝图。'
    }
    await prepared
    this.load(this.current)
  }
  read(k: string) {
    return (
      localStorage.getItem(prefix + k) ??
      localStorage.getItem('orbitalWorks.2.' + k) ??
      localStorage.getItem('orbitalWorks.1.' + k)
    )
  }
  write(k: string, v: string) {
    localStorage.setItem(prefix + k, v)
  }
  custom(b: Design) {
    return { id: 'custom', b, desc: '外部导入的独立布局。重新载入可清空生产记录。' }
  }
  checkpoint() {
    this.undo.push(structuredClone(this.sim.w))
    let size = 0
    for (let i = this.undo.length - 1; i >= 0; i--) {
      size += this.undo[i].tiles.length + this.undo[i].rocks.length
      if (size > 80000 || this.undo.length - i > 25) {
        this.undo.splice(0, i + 1)
        break
      }
    }
  }
  saving = new Map<string, number>()
  async save() {
    const w = this.sim.w,
      { id, b } = this.current
    this.slots.set(id, w)
    if (this.blocked.has(id)) return false
    const token = (this.saving.get(id) || 0) + 1
    this.saving.set(id, token)
    try {
      this.write('active', id)
      this.write('audio', this.sound ? 'on' : 'off')
      const key = 'slot.' + id
      const template = id === 'custom' ? b : undefined
      if (this.db && (w.tiles.length >= 256 || w.rocks.length > 4096 || this.read(key) === ref)) {
        const raw = JSON.stringify({ world: w, template })
        const db = this.db
        await new Promise<void>((resolve, reject) => {
          const tx = db.transaction('saves', 'readwrite')
          tx.oncomplete = () => resolve()
          tx.onabort = tx.onerror = () => reject()
          tx.objectStore('saves').put(raw, id)
        })
        if (this.saving.get(id) === token) {
          this.write(key, ref)
          if (template) this.write('customTemplate', ref)
        }
      } else {
        if (template) this.write('customTemplate', JSON.stringify(template))
        this.write(key, JSON.stringify(w))
      }
      return true
    } catch {
      return false
    }
  }
  exists(id: string) {
    if (this.slots.has(id)) return true
    try {
      return !!this.read('slot.' + id)
    } catch {
      return false
    }
  }
  load(scene: Scene, reset = false) {
    this.current = scene
    this.undo = []
    this.sim = new Factory(scene.b, scene.id === 'career')
    if (!reset) {
      try {
        const saved = this.slots.get(scene.id) ?? JSON.parse(this.read('slot.' + scene.id) || 'null')
        if (saved) {
          this.sim.restore(saved)
          return
        }
      } catch {
        if (!this.blocked.has(scene.id)) this.issue = '存档读取失败，已恢复初始布局。'
      }
    }
    if (!reset && scene.id !== 'career' && scene.id !== 'free' && scene.id !== 'custom')
      startLine(this.sim, scene.id)
  }
}
