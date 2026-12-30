import { startLine } from './warm.ts'
import { View } from './view.ts'
import { Factory, HZ } from './sim.ts'
import { scenes } from './plans.ts'
import { icon } from './icons.ts'
import { $, btn } from './hud.ts'
const classic: [string, string, number, number, number, number][] = [
  ['量子芯片联合线', '三条矿脉 · 两级合成 · 双站交付', 0.5, 0, 20.5, 9.6],
  ['开采与冶炼', '铁矿向右上方运输。每块矿石在熔炉中加工成一块铁板。', -6, -2, 8.7, 5.2],
  ['双路供料', '铁板和铜板从两侧进入装配机，合成一块电路板。', -1.7, 0, 10.5, 7.5],
  ['芯片封装', '一块电路板与一枚紫晶进入封装机，产出一枚量子芯片。', 1.6, -2.9, 8.7, 6.1],
  ['分流与交付', '芯片轮流运往两座货运站。单侧停机时，另一侧接管全部货流。', 6, 1.2, 10.5, 5.4],
  ['稳定量产', '单台封装机每 1.2 秒完成一次加工，整线稳定交付 50 枚芯片 / 分钟。', 0.5, 0, 20.5, 9.6],
]
const advanced: typeof classic = [
  ['双翼储能港', '四座矿场，两条电池生产线，每分钟交付 80 枚蓄电池。', 0, 0.5, 25.6, 13.6],
  ['两层货流，互不干扰', '硅片从上层通过，铜线圈走下层。两个方向都可以独立停运。', 0, 0, 9.6, 5.6],
  ['机械臂接力', '机械臂从身后的仓库夹取线圈，交给前方的装配线。', 1, -6.7, 8.8, 5.3],
  ['霓虹分拣环', '铁板、铜板先合流。中央分流器识别物料，分别送往上下两翼。', 0, 0, 29.6, 14.5],
  ['按材料分流', '指定铁板直行，铜板右转。对应出口堵塞时，分流器保留在手的货物。', 0.5, -0.4, 11, 6.3],
  ['星核机械臂总装城', '五座矿场为三条生产支线供料，再由中央装配机完成总装。', -1, 1, 31.6, 15.5],
  ['从零件到机械臂', '每套机械臂组件消耗一枚齿轮、一块电路板和一枚电池。', 0, 0, 10.5, 6.4],
  ['日蚀芯片矩阵', '镜像双厂同时封装芯片，四站合计每分钟交付 100 枚。', 0, 0, 34, 15],
]
const ids = ['aurora', 'aurora', 'aurora', 'sort', 'sort', 'forge', 'forge', 'lattice']
const pan: typeof classic = [
  ['极光织造港', '四个工区同步制造蓄电池，24 座货运站轮流接货。', 0, 0, 101, 59],
  ['穿过立体织网', '蓝色硅片与橙色线圈沿不同高度直行，两路在桥上互不抢道。', 0, 24, 12, 7.8],
  ['仓储与取料', '铜矿经过熔炼、绕线，机械臂从仓库取出超过保留量的线圈。', 7, 17, 12, 7.8],
  ['天琴芯片星阵', '20 座封装机分居两岸，产出的芯片向中间的货运站汇集。', 0, 0, 149, 86],
  ['双线合流', '两台封装机共享一条主干，分流器把来货轮流送往两座站台。', -11, -12, 20, 11],
  ['日冕总装环', '组件与芯片沿四条混合干线运输，分拣站把两种货物分开。', 0, 0, 118, 68],
  ['三路总装', '齿轮、电路板和电池从三面进入总装机，机械臂接力送出组件。', 8, -36, 13, 7.6],
  ['群星工业母港', '64 个生产分区，3,492 格设备与运输线，三种成品同步交付。', 0, 0, 246, 144],
]
const cities = ['weave', 'weave', 'weave', 'lyra', 'lyra', 'corona', 'corona', 'capital']
const showcase: typeof classic = [
  ['双翼星河港', '98 座车间分列两岸，11 座交换站串起同一条中央航道。', 0, -1, 574, 358],
  ['三向汇流', '左右两岸的成品在这里与上游来货汇合。观察合流器如何轮流放行。', 0, 0, 15, 8.4],
  ['靠岸卸货', '侧线仓库保留一件货物，机械臂把余量送往货运站。', -11, 0, 11, 6.2],
  ['焰心螺旋城', '沿顺时针方向追踪货流。108 座车间围成一条向内收拢的方螺旋。', 12, -1, 569, 351],
  ['双路封装', '两台封装机各自接收电路板和紫晶，成品经合流器汇到同一条支线。', 22, -258, 29, 16],
  ['逐站分流', '每个车间都向螺旋干线供货，一部分成品在沿途站台卸下。', 21, -239, 15.5, 8.8],
  ['万象晶格阵', '25,932 格设施接成一张网。12 条横向干线与 12 条纵向干线逐站交换货物。', 0, 2, 870, 532],
  ['晶格中的回路', '分流器把部分货流引向下游，另一部分继续沿横向干线运送。', 10, 17, 86, 48],
  ['立体换线', '横向干线从桥上通过。纵向来货在桥后与侧线汇合，再向下一站分流。', -26, 20, 18, 10.2],
  ['三路总装', '齿轮、电路板、蓄电池从三面汇入总装机，成品接入晶格。', 39, -7, 13.5, 7.8],
]
const newIds = [
  'estuary',
  'estuary',
  'estuary',
  'helix',
  'helix',
  'helix',
  'matrix',
  'matrix',
  'matrix',
  'matrix',
]
export class Tour {
  root = document.createElement('section')
  view: View
  sim = new Factory(scenes[0].b)
  elapsed = 0
  index = -1
  hold = false
  frac = 0
  active = 'orbital'
  constructor(
    public original = false,
    public previous = false,
    public giant = false,
  ) {
    this.sim.run(80 * HZ)
    this.root.id = 'tour'
    this.root.innerHTML = `<canvas></canvas><div class="tourBar"><div class="brand">${icon('logo', 34)}<h1>星轨工厂</h1></div><nav>${btn('tourHold', 'pause', '暂停导览')}${btn('tourNext', 'right', '下一镜')}${btn('tourClose', 'cross', '退出导览', '退出演示')}</nav></div>
    <div class="caption"><div id="sceneNum"></div><h2></h2><p></p></div><div class="timeline"></div>`
    document.body.append(this.root)
    this.view = new View($('#tour canvas'), this.sim)
    this.view.labels = true
    this.resize()
    $('#tour button').focus()
  }
  resize() {
    this.view.size()
    this.index = -1
  }
  toggle() {
    this.hold = !this.hold
    $('#tour button').innerHTML = icon(this.hold ? 'play' : 'pause')
    $('#tour button').setAttribute('aria-label', this.hold ? '继续导览' : '暂停导览')
  }
  skip() {
    this.elapsed = (this.index + 1) * (this.original ? 5 : 4)
  }
  draw(dt: number) {
    const shots = this.original ? classic : this.previous ? advanced : this.giant ? pan : showcase,
      duration = this.original ? 5 : 4
    if (!this.hold) {
      this.elapsed += dt
      this.frac += dt * HZ
      this.sim.run(Math.floor(this.frac))
      this.frac %= 1
    }
    const i = Math.floor(this.elapsed / duration) % shots.length
    if (i !== this.index) {
      const [title, desc, x, y, w, h] = shots[i],
        v = this.view
      const id = this.original ? 'orbital' : this.previous ? ids[i] : this.giant ? cities[i] : newIds[i]
      if (id !== this.active) {
        this.active = id
        this.sim = new Factory(scenes.find((s) => s.id === id)!.b)
        if (this.previous) this.sim.run(104 * HZ)
        else startLine(this.sim, id)
        v.sim = this.sim
      }
      v.labels = this.original || w > 14
      const bottom = v.width < 640 ? 134 : 110
      v.u = Math.max(0.1, Math.min(v.width / w, (v.height - bottom - 50) / h))
      v.cx = v.width / 2 - x * v.u
      v.cy = (v.height - bottom + 50) / 2 + v.u * (0.38 - y / Math.sqrt(3))
      v.dirty = true
      this.index = i
      $('#sceneNum').textContent =
        String(i + 1).padStart(2, '0') + '  /  ' + String(shots.length).padStart(2, '0')
      $('#tour h2').textContent = title
      $('#tour p').textContent = desc
    }
    this.view.draw(this.frac)
    const t = (this.elapsed % duration) / duration
    this.view.canvas.style.transform = 'scale(' + (1 + t * 0.045) + ')'
    $('#tour .timeline').style.width = (100 * (i + t)) / shots.length + '%'
  }
  close() {
    this.root.remove()
  }
}
