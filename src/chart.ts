import { Sim, targets, home, shoal, spring, station, Target, wrap, bearing, crash, islet } from './sim'
import { height, dist, Point } from './world'
export type Marker = Point & { title: string; id: string }
export const pointOf = (p: Point, title: string, id: string): Marker => ({ ...p, title, id })
const locker = targets.find((o) => o.id === 'salvage')!
const logbook = targets.find((o) => o.id === 'log')!
export function marks(g: Sim) {
  const s = g.s
  const list = [
    pointOf(g.base, s.shelter || s.fire ? 'Camp' : 'Crash beach', 'home'),
    pointOf(s.nia, s.met ? 'Nia' : 'Survivor', 'nia'),
    pointOf(spring, 'Spring', 'spring'),
    pointOf(locker, 'Wreck', 'salvage'),
    pointOf(logbook, 'Relay Cay', 'log'),
  ]
  if (s.boat && !s.aboard) list.unshift(pointOf(s.boat, 'Canoe', 'boat'))
  if (!s.foundCase) list.push(pointOf({ x: 13, z: -90 }, 'Flight case', 'case'))
  if (s.revealed && g.active(targets[2])) list.push(pointOf(targets[2], 'Crate', 'crate'))
  if (s.fire) list.push(pointOf(s.fire, 'Fire', 'fire'))
  return list
}
export function nearby(g: Sim) {
  const s = g.s
  if (s.aboard) return g.canLand() ? pointOf(s.p, 'Land canoe', 'boat') : undefined
  let best: Marker | undefined,
    score = 100
  const check = (o: Marker, range = 3.1) => {
    const d = dist(o, s.p)
    if (d > range) return
    const a = Math.abs(wrap(bearing(s.p, o) - s.yaw))
    if (d > 1.2 && a > 1.41 && o.id !== 'boat') return
    const cost = d + a * 1.7 - (o.id === 'nia' && s.met ? -1 : 0)
    if (cost < score) {
      score = cost
      best = o
    }
  }
  for (const o of targets) if (g.active(o)) check(o)
  check(pointOf(s.nia, s.met ? 'Talk to Nia' : 'Meet the survivor', 'nia'), 3.8)
  if (s.fire) check(pointOf(s.fire, 'Use campfire', 'fire'))
  if (s.shelter) check(pointOf(s.shelter, 'Rest at lean-to', 'shelter'), 3.7)
  if (s.boat) check(pointOf(s.boat, 'Board canoe', 'boat'), 15)
  if (s.animalHP === 0) check(pointOf(s.animal, 'Harvest boar', 'animal'))
  return best
}
export function guide(g: Sim, manual: string) {
  const s = g.s,
    loc = marks(g)
  let id = '',
    msg = ''
  if (s.aboard) {
    id = !s.log ? 'log' : 'home'
    msg = id === 'home' ? 'Sail southwest to camp' : 'Find the mast on Relay Cay'
  } else if (islet(s.p)) {
    id = s.log ? 'boat' : 'log'
    msg = s.log ? 'Return to the canoe' : 'Inspect the signal hut'
  } else if (!s.met) {
    id = 'nia'
    msg = 'Find the other survivor'
  } else if (s.log) {
    id = 'home'
    msg = dist(s.p, g.base) > 6 ? 'Bring the log home' : 'First landfall complete · M for chart'
  } else if (s.boat) {
    id = 'boat'
    msg = 'Board the canoe'
  } else if (!s.foundCase) {
    id = 'case'
    msg = 'Search the flight case'
  } else if (!s.shelter || !s.fire) {
    msg = 'B  ·  Make camp above the tide'
  } else if (!s.meals) {
    id = s.inv.raw ? 'fire' : 'crab'
    msg = s.inv.raw ? 'Roast your catch' : 'Look for crabs on wet sand'
  } else if (s.revealed && g.active(targets[2])) {
    id = 'crate'
    msg = 'Check the washed-up crate'
  } else msg = 'B  ·  Prepare a sailing canoe'
  if (manual) id = manual
  let mark: Marker | undefined = loc.find((m) => m.id === id)
  if (id && !mark)
    mark = targets
      .filter((o) => g.active(o) && o.kind === id && islet(s.p) === islet(o))
      .sort((a, b) => dist(a, s.p) - dist(b, s.p))[0]
  if (manual) msg = mark ? 'Tracking  ·  ' + mark.title : 'No nearby supplies · M to reset'
  return { mark, msg }
}

// North is always up. Draw a single bathymetric raster from the same elevation
// function as the terrain. Only re-colour the fringe when water crosses a step.
type Ink = CanvasRenderingContext2D
const centre = { x: 38, z: -73 }
const size = 420,
  half = size / 2
const tau = Math.PI * 2
const limit = (v: number) => Math.max(0, Math.min(1, v))
function terrain() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!
  const img = ctx.createImageData(size, size),
    pixels = img.data
  const relief = new Float32Array(size * size)
  const fringe: number[] = []
  for (let i = 0; i < relief.length; i++) {
    const x = (i % size) - half + centre.x,
      z = ((i / size) | 0) - half + centre.z
    relief[i] = height(x, z)
    if (relief[i] > -7 && relief[i] < 3.2) fringe.push(i)
  }
  function shade(i: number, water: number) {
    const a = relief[i],
      h = a - water,
      j = i * 4
    // Gentle stipple and relief give the hills an illuminated north-west face.
    const grain = ((Math.imul(i, 92837111) ^ Math.imul(i, 689287499)) >>> 24) / 255 - 0.5
    const slope = a <= -7 ? 0 : Math.max(-1, Math.min(1, a * 2 - relief[i - 1] - relief[i - size]))
    let r = 26,
      g = 129,
      b = 158
    if (a <= -7) {
      r = 29
      g = 89
      b = 168
    } else if (h < -0.1) {
      const f = limit((a + 7) / (6.9 + water))
      const surf = h > -0.44 ? limit((h + 0.44) / 0.33) * 50 : 0
      r = 29 + 60 * f * f + surf
      g = 89 + 143 * f + surf * 0.56
      b = 168 + 57 * f + surf * 0.6
    } else if (a < 3.2) {
      const f = limit((a - 2.1 + grain * 0.42) * 1.3)
      const surf = limit((0.62 - h) * 1.5)
      r = 255 - 139 * f
      g = 207 + 33 * surf - 18 * f
      b = 182 + 54 * surf - 39 * f
    } else {
      const f = limit((a - 3) / 27)
      r = 100 - 83 * f
      g = 193 - 87 * f
      b = 135 - 36 * f
    }
    const shade = grain * (a > 2 ? 18 : 6) + slope * (a > 3.2 ? 31 : 7)
    pixels[j] = r + shade
    pixels[j + 1] = g + shade
    pixels[j + 2] = b + shade
    pixels[j + 3] = 255
  }
  for (let i = 0; i < relief.length; i++) shade(i, 0)
  let last = Infinity
  return (water: number) => {
    if (last !== water) {
      for (const i of fringe) shade(i, water)
      ctx.putImageData(img, 0, 0)
      last = water
    }
    return canvas
  }
}
let raster: ReturnType<typeof terrain> | undefined
// Warm once while the title is idle, instead of on the first interactive frame.
if (typeof window !== 'undefined' && window.requestIdleCallback) {
  window.requestIdleCallback(() => {
    if (!raster) raster = terrain()
  })
}
function circle(
  c: Ink,
  x: number,
  y: number,
  r: number,
  fill: string | CanvasGradient,
  stroke: string | CanvasGradient = '',
  line = 1,
) {
  c.beginPath()
  c.arc(x, y, r, 0, tau)
  c.fillStyle = fill
  c.fill()
  if (stroke) {
    c.lineWidth = line
    c.strokeStyle = stroke
    c.stroke()
  }
}
function rim(c: Ink, mini: boolean) {
  const r = mini ? 208 : 216
  const rimLight = c.createLinearGradient(-110, -226, 20, 215)
  rimLight.addColorStop(0, '#bafff4')
  rimLight.addColorStop(0.36, '#2bb6d8')
  rimLight.addColorStop(0.55, '#295da1')
  rimLight.addColorStop(1, '#7af4e3')
  circle(c, 0, 0, 233, '#12193e', '#051536', 5)
  circle(c, 0, 0, 228, '#0c2358', rimLight, mini ? 6 : 3)
  circle(c, 0, 0, r + 1, '#127bb5', '#051335', 3)
  c.save()
  for (let i = 0; i < 72; i++) {
    const major = i % 18 === 0,
      mid = i % 9 === 0
    c.fillStyle = major ? '#f6fffe' : mid ? '#79fbea' : '#6dbed8'
    if (!mini || i % 3 === 0)
      c.fillRect(major ? -2 : -1, -230, major ? 4 : 2, major ? 230 - r : mid ? 10 : 5)
    c.rotate(tau / 72)
  }
  c.restore()
  c.save()
  c.beginPath()
  c.arc(0, 0, r, 0, tau)
  c.clip()
  return r
}
function north(c: Ink, mini: boolean) {
  const r = mini ? 25 : 12,
    y = -239 + r
  circle(c, 0, y + 2, r + 1, '#121942')
  circle(c, 0, y, r, '#fe6472', '#f1f7ff', mini ? 4 : 1.7)
  c.fillStyle = '#fff'
  c.font = '900 ' + Math.round(r * 1.28) + 'px Text, sans-serif'
  c.fillText('N', 0, y + 1)
}
function player(c: Ink, x: number, y: number, yaw: number, mini: boolean) {
  c.save()
  c.translate(x, y)
  c.rotate(yaw)
  const k = mini ? 2.36 : 1
  c.scale(k, k)
  c.beginPath()
  c.moveTo(0, -14)
  c.lineTo(10, 10)
  c.lineTo(0, 6)
  c.lineTo(-10, 10)
  c.closePath()
  c.lineWidth = 4
  c.strokeStyle = '#0d0c43b9'
  c.stroke()
  c.lineWidth = 2
  c.strokeStyle = '#ffffff'
  c.stroke()
  c.fillStyle = '#ff7086'
  c.fill()
  c.beginPath()
  c.moveTo(0, -13)
  c.lineTo(9, 9)
  c.lineTo(0, 5)
  c.closePath()
  c.fillStyle = '#e63a65'
  c.fill()
  c.restore()
}
type XY = { x: number; y: number }
function bound(x: number, y: number, cap: number): XY {
  const factor = Math.min(1, cap / (Math.hypot(x, y) || 1))
  return { x: x * factor, y: y * factor }
}
function labelPins(c: Ink, points: Marker[], map: (p: Point) => XY, origin: XY, g: Sim) {
  const order = ['log', 'salvage', 'spring', 'home', 'boat', 'crate', 'nia', 'case', 'fire']
  points.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id))
  const pins = points.map((m) => ({ ...map(m), m }))
  const occupied = [{ ...origin, w: 16, h: 16 }, ...pins.map((p) => ({ ...p, w: 6, h: 6 }))]
  c.font = 'bold 13px Text,sans-serif'
  const tags: { x: number; y: number; text: string; color: string }[] = []
  for (const pin of pins) {
    const { x, y, m } = pin
    if (m.id === 'nia' && g.s.aboard) continue
    const text = m.id === 'log' && g.s.pinned ? 'Relay Cay • 01' : m.title
    const w = c.measureText(text).width / 2 + 3,
      h = 10
    const color = m.id === 'nia' ? '#ffe1d1' : m.id === 'spring' ? '#8cffff' : '#f9fcff'
    // Several labelled locations can cluster around a single campsite. Fit the
    // labels inside the compass and keep them clear of the arrow and each other.
    const sign = x < 0 ? 1 : -1
    let placed = false
    for (const dy of [0, -20, 20, -40, 40, -60, 60, -80, 80]) {
      for (const dx of [sign * (w + 10), -sign * (w + 10), 0]) {
        const lx = x + dx,
          ly = y + dy
        if (Math.hypot(Math.abs(lx) + w, Math.abs(ly) + h) > 210) continue
        if (occupied.some((b) => Math.abs(lx - b.x) < w + b.w && Math.abs(ly - b.y) < h + b.h)) continue
        tags.push({ x: lx, y: ly, text, color })
        occupied.push({ x: lx, y: ly, w, h })
        c.beginPath()
        c.moveTo(x, y)
        c.lineTo(lx - Math.sign(dx) * (w - 4), ly)
        c.lineWidth = 3
        c.strokeStyle = '#0a124aba'
        c.stroke()
        c.lineWidth = 1.3
        c.strokeStyle = color
        c.stroke()
        placed = true
        break
      }
      if (placed) break
    }
    circle(c, x, y, 4.7, color, '#100e35', 2)
  }
  c.lineWidth = 3.7
  c.strokeStyle = '#0a2044'
  for (const tag of tags) {
    c.fillStyle = tag.color
    c.strokeText(tag.text, tag.x, tag.y)
    c.fillText(tag.text, tag.x, tag.y)
  }
}
function compass(el: HTMLCanvasElement, g: Sim, mini: boolean, tracked?: Point) {
  const width = mini ? 224 : 960
  if (el.width !== width || el.height !== width) el.width = el.height = width
  const c = el.getContext('2d')!,
    s = g.s
  c.setTransform(width / 480, 0, 0, width / 480, width / 2, width / 2)
  c.clearRect(-240, -240, 480, 480)
  c.lineJoin = 'round'
  c.lineCap = 'round'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  const r = rim(c, mini)
  const focus = mini ? s.p : centre
  const zoom = mini ? (s.aboard ? 1.13 : 2.48) : 1.045
  const map = (p: Point) => ({ x: (p.x - focus.x) * zoom, y: (p.z - focus.z) * zoom })
  const anchor = map(centre)
  if (!raster) raster = terrain()
  const water = Math.round(g.water * 5) / 5
  c.drawImage(raster(water), anchor.x - half * zoom, anchor.y - half * zoom, size * zoom, size * zoom)
  const shade = c.createRadialGradient(0, 0, r * 0.46, 0, 0, r)
  shade.addColorStop(0, '#00334300')
  shade.addColorStop(0.9, '#00243a2e')
  shade.addColorStop(1, '#001d327a')
  circle(c, 0, 0, r, shade)
  const line = (p: Point, q: Point, color: string) => {
    const a = map(p),
      b = map(q)
    c.beginPath()
    c.moveTo(a.x, a.y)
    c.lineTo(b.x, b.y)
    c.strokeStyle = '#173c41aa'
    c.lineWidth = mini ? 7 : 4
    c.stroke()
    c.strokeStyle = color
    c.lineWidth = mini ? 4 : 2
    c.setLineDash([4, 6])
    c.stroke()
    c.setLineDash([])
  }
  line(locker, { x: -60, z: -61 }, g.water > 0.35 ? '#ff7486' : '#a8ffee')
  if (s.met || s.boat) line(crash, logbook, '#edfffc')
  const points = marks(g)
  const pos = map(s.p),
    arrow = bound(pos.x, pos.y, r - 18)
  if (mini) {
    for (const m of points) {
      const { x, y } = map(m)
      const d = Math.hypot(x, y)
      if (d > r - 14) {
        if (['log', 'salvage', 'home', 'boat'].includes(m.id)) {
          const pin = bound(x, y, r - 16)
          circle(c, pin.x, pin.y, 12, '#17234f', '#ddfaff', 3)
        }
        continue
      }
      if (d < 40) continue
      circle(
        c,
        x,
        y,
        15,
        m.id === 'spring' ? '#6ffbfd' : m.id === 'nia' ? '#ffad96' : '#17234f',
        '#ddfaff',
        4,
      )
    }
    if (tracked) {
      const p = map(tracked),
        pin = bound(p.x, p.y, r - 22)
      const d = Math.hypot(pin.x, pin.y)
      if (d > 4) {
        // Separate the target from the player's arrow at conversational distance.
        const k = Math.max(1, 57 / d)
        circle(c, pin.x * k, pin.y * k, 21, '#ff7086', '#0c1443', 5)
        circle(c, pin.x * k, pin.y * k, 8, '#0c1443')
      }
    }
  } else {
    const title = map({ x: 0, z: 15 })
    c.fillStyle = '#edffff'
    c.font = '900 13px Text,sans-serif'
    c.lineWidth = 3.5
    c.strokeStyle = '#0a22479f'
    c.strokeText('DRIFT ISLAND', title.x, title.y)
    c.fillText('DRIFT ISLAND', title.x, title.y)
    labelPins(c, points, map, arrow, g)
  }
  player(c, arrow.x, arrow.y, s.yaw, mini)
  c.restore()
  north(c, mini)
}
export function drawMap(el: HTMLCanvasElement, g: Sim) {
  compass(el, g, false)
}
const miniState = new WeakMap<HTMLCanvasElement, string>()
export function drawMini(el: HTMLCanvasElement, g: Sim, tracked?: Point) {
  const s = g.s
  const position = (p?: Point | null) => (p ? Math.round(p.x) + ',' + Math.round(p.z) : '-')
  const key = [
    position(s.p),
    Math.round(s.yaw * 70),
    position(s.nia),
    position(s.boat),
    position(s.shelter),
    position(s.fire),
    position(tracked),
    s.met,
    s.foundCase,
    s.revealed,
    g.active(targets[2]),
    s.aboard,
    Math.round(g.water * 5),
    g.water > 0.35,
  ].join('/')
  if (miniState.get(el) === key) return
  compass(el, g, true, tracked)
  miniState.set(el, key)
}
