import { Point, clamp, height, dist, waterAt, stormAt, daylightAt } from './world'
export const home = { x: 0, z: -78 },
  station = { x: 127, z: -193 },
  spring = { x: 33, z: -60 },
  shoal = { x: -122, z: -105 },
  crash = { x: 18, z: -94 }
export const fresh = () => ({
  v: 1,
  p: { ...home },
  yaw: 0.54,
  pitch: -0.077,
  t: 0,
  light: false,
  hunger: 88,
  thirst: 83,
  warmth: 96,
  health: 100,
  inv: {
    timber: 0,
    palm: 0,
    stone: 0,
    rope: 0,
    scrap: 0,
    tool: 0,
    raw: 0,
    meal: 0,
    fruit: 0,
    bottle: 1,
  },
  taken: {} as Record<string, number>,
  nia: { x: 8, z: -87 },
  met: false,
  job: 'follow',
  work: 0,
  niaYaw: -0.65,
  helped: false,
  shelter: null as Point | null,
  upgraded: false,
  fire: null as Point | null,
  fuel: 0,
  meals: 0,
  boat: null as Point | null,
  heading: 0,
  aboard: false,
  speed: 0,
  shore: 0,
  log: false,
  pinned: false,
  returned: false,
  radio: false,
  revealed: false,
  salvage: false,
  foundCase: false,
  animal: { x: 38, z: -70 },
  animalHP: 3,
  animalYaw: -2.4,
  angry: 0,
  away: 0,
  warned: false,
  visited: false,
  story: 0,
  rescues: 0,
})
export type State = ReturnType<typeof fresh>
export type Item = keyof State['inv']
export type Recipe = 'tool' | 'rope' | 'shelter' | 'fire' | 'upgrade' | 'boat'
export const names: Record<Item, string> = {
  timber: 'Driftwood',
  palm: 'Fronds',
  stone: 'Flint',
  rope: 'Cord',
  scrap: 'Salvage',
  tool: 'Stone hatchet',
  raw: 'Raw food',
  meal: 'Roast',
  fruit: 'Coconut',
  bottle: 'Water',
}
export const recipes: Record<
  Recipe,
  { name: string; detail: string; cost: Partial<Record<Item, number>> }
> = {
  tool: {
    name: 'Stone hatchet',
    detail: 'Harvest more wood and defend yourself.',
    cost: { stone: 2, timber: 1, palm: 1 },
  },
  rope: { name: 'Twist cord', detail: 'Bind fronds into one length of cord.', cost: { palm: 2 } },
  shelter: {
    name: 'Lean-to',
    detail: 'Build here. Rest and wait out the tide.',
    cost: { timber: 4, palm: 5 },
  },
  fire: {
    name: 'Campfire',
    detail: 'Cook, dry off and stay warm after dark.',
    cost: { stone: 3, timber: 2 },
  },
  upgrade: {
    name: 'Storm lining',
    detail: 'Reinforce the lean-to against the squall.',
    cost: { rope: 1, palm: 3, scrap: 1 },
  },
  boat: {
    name: 'Sailing canoe',
    detail: 'Requires hatchet. Launch at nearby beach.',
    cost: { timber: 12, rope: 4, scrap: 4 },
  },
}
export const inventoryKeys = Object.keys(names) as Item[]
const point = (o: any) => o && Number.isFinite(o.x) && Number.isFinite(o.z)
export function restore(raw: string | null): State | null {
  try {
    const s = JSON.parse(raw || ''),
      base = fresh()
    if (
      s.v !== 1 ||
      !Object.keys(base).every(
        (k) =>
          k in s &&
          typeof s[k] === typeof (base as any)[k] &&
          (typeof s[k] !== 'number' || Number.isFinite(s[k])),
      )
    )
      return null
    if (
      ![s.p, s.nia, s.animal].every(point) ||
      ![s.shelter, s.fire, s.boat].every((o) => o === null || point(o)) ||
      (s.aboard && !s.boat)
    )
      return null
    if (
      !inventoryKeys.every((k) => Number.isInteger(s.inv[k]) && s.inv[k] >= 0) ||
      !s.taken ||
      s.t < 0 ||
      !['follow', 'camp', 'gather'].includes(s.job)
    )
      return null
    return s
  } catch {
    return null
  }
}
export type Solid = Point & { r: number }
export type Target = Point & { id: string; kind: string; title: string }
export const targets: Target[] = []
function put(kind: string, p: Point, title: string, id = kind) {
  targets.push({ ...p, id, kind, title })
}
put('spring', spring, 'Drink & refill')
put('case', { x: 13, z: -90 }, 'Search flight case')
put('crate', { x: -25, z: -85 }, 'Open washed-up crate')
put('log', { x: 127, z: -189.6 }, 'Read weather log')
put('radio', { x: 129.6, z: -190.4 }, 'Inspect radio')
put('salvage', { x: -121, z: -102.6 }, 'Recover deck locker')
put('gauge', { x: -70, z: -68 }, 'Read tide marks')
put('gauge', { x: 0, z: -96 }, 'Read tide marks', 'eastGauge')
let seed = 621
const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
function loot(kind: string, x: number, z: number) {
  const label = kind === 'crab' ? 'Catch crab' : 'Take ' + names[kind as Item].toLowerCase()
  put(kind, { x, z }, label, 'loot' + targets.length)
}
for (const [k, x, z] of [
  ['timber', 2, -81],
  ['palm', -2, -79],
  ['fruit', 5, -85],
  ['stone', -5, -78],
  ['timber', 13, -82],
  ['crab', -11, -89],
  ['scrap', 23, -88],
  ['palm', -8, -81],
  ['stone', -15, -83],
  ['stone', 3, -73],
  ['fruit', 28, -71],
  ['scrap', 2, -87],
  ['palm', 6, -72],
] as const)
  loot(k, x, z)
for (let i = 0; i < 800; i++) {
  const a = rand() * 6.283,
    r = 60 + rand() * 40,
    x = Math.sin(a) * r,
    z = -Math.cos(a) * r,
    y = height(x, z)
  if (y < 0.85 || y > 6.7 || dist({ x, z }, crash) < 9 || targets.some((o) => dist(o, { x, z }) < 4))
    continue
  const k =
    y < 1.55
      ? ['crab', 'timber', 'scrap', 'crab']
      : y > 4
        ? ['fruit', 'stone', 'palm', 'timber']
        : ['stone', 'palm', 'timber', 'fruit', 'scrap', 'timber', 'palm', 'rope']
  loot(k[Math.floor(rand() * k.length)], x, z)
  if (targets.length >= 177) break
}
for (const [kind, x, z] of [
  ['fruit', 112, -190],
  ['fruit', 147, -187],
  ['crab', 119, -174],
  ['bottle', 124, -190],
  ['timber', 134, -182],
] as const)
  loot(kind, x, z)
loot('stone', -19, -75)
loot('stone', -24, -78)
loot('timber', -11, -75)
const add = (p: Point, a: number, r: number) => ({ x: p.x + Math.sin(a) * r, z: p.z - Math.cos(a) * r })
export const bearing = (p: Point, q: Point) => Math.atan2(q.x - p.x, p.z - q.z)
export const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
export const islet = (p: Point) => p.z < -145
export class Sim {
  s: State
  solids: Solid[] = []
  text = ''
  ttl = 0
  speech = ''
  speakTime = 0
  attack = 0
  blocked = 0
  walking = false
  niaSpeed = 0
  animalSpeed = 0
  onSound = (name: string) => {}
  onPanel = (name: string) => {}
  onSave = () => {}
  constructor(state = fresh()) {
    this.s = state
  }
  get water() {
    return waterAt(this.s.t)
  }
  get storm() {
    return stormAt(this.s.t)
  }
  get day() {
    return daylightAt(this.s.t)
  }
  get base() {
    return this.s.shelter || this.s.fire || home
  }
  get nearFire() {
    return !!this.s.fire && this.s.fuel > 0 && dist(this.s.p, this.s.fire) < 6
  }
  get sheltered() {
    return !!this.s.shelter && dist(this.s.p, this.s.shelter) < 3.7
  }
  note(msg: string, sound = 'click') {
    this.text = msg
    this.ttl = 3.6
    this.onSound(sound)
    return false
  }
  say(msg: string) {
    this.speech = msg
    this.speakTime = 6
    this.onSound('talk')
  }
  active(o: Target) {
    const s = this.s
    return !(s.taken[o.id] > s.t || (o.id === 'crate' && !s.revealed))
  }
  done(k: Recipe) {
    const s = this.s
    return k === 'tool' ? !!s.inv.tool : k === 'upgrade' ? s.upgraded : k === 'rope' ? false : !!s[k]
  }
  affordable(k: Recipe) {
    return inventoryKeys.every((i) => this.s.inv[i] >= (recipes[k].cost[i] || 0))
  }
  clear(p: Point, r = 0.28) {
    return !this.solids.some(
      (a) => Math.abs(a.x - p.x) < r + a.r && Math.hypot(a.z - p.z, a.x - p.x) < r + a.r,
    )
  }
  safe(p: Point, min: number, max: number, angle: number, water = false, here = this.water) {
    for (let r = min; r <= max; r += 0.45) {
      for (let i = 0; i < 40; i++) {
        const q = add(p, angle + ((i % 2 ? 1 : -1) * Math.ceil(i / 2) * Math.PI) / 20, r)
        const h = height(q.x, q.z)
        if ((water ? h < here - 0.49 : h > here + 0.22) && this.clear(q, 0.5)) return q
      }
    }
    return null
  }
  make(k: Recipe) {
    const s = this.s
    if (this.done(k) || s.aboard) return this.note('Already built or at sea.')
    if (!this.affordable(k)) return this.note('Gather the missing materials first.')
    if (k === 'upgrade' && !s.shelter) return this.note('Build a lean-to first.')
    if (k === 'boat' && !s.inv.tool) return this.note('Craft a stone hatchet first.')
    if (k === 'boat') {
      const b = this.safe(s.p, 3, 36, s.yaw, true, -0.8)
      if (!b || islet(s.p) || dist(s.p, shoal) < 26)
        return this.note('Stand on the main beach, near the water.')
      s.boat = b
      s.heading = bearing(s.p, b)
    }
    if (k === 'shelter' || k === 'fire') {
      const r = k === 'fire' ? 1 : 2
      let q: Point | undefined
      for (const arc of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2, -2, 3]) {
        const spot = add(s.p, s.yaw + arc, r + 1.3),
          h = height(spot.x, spot.z)
        if (h < 1.1 || h > 7 || islet(spot) || dist(spot, shoal) < 20 || !this.clear(spot, r)) continue
        if ([s.fire, s.shelter, spring].some((p) => p && dist(p, spot) < 3.6)) continue
        if (
          [0, 1.57, 3.14, 4.71].some((a) => {
            const pt = add(spot, a, r)
            return Math.abs(height(pt.x, pt.z) - h) > 0.68
          })
        )
          continue
        q = spot
        break
      }
      if (!q) return this.note('Find level, open ground above the main beach.')
      s[k] = q
      if (k === 'fire') s.fuel = 295
    }
    for (const i of inventoryKeys) s.inv[i] -= recipes[k].cost[i] || 0
    if (k === 'upgrade') s.upgraded = true
    if (k === 'tool' || k === 'rope') s.inv[k]++
    this.note(
      k === 'boat' ? 'Canoe afloat • follow its marker to board' : recipes[k].name + ' ready',
      k === 'fire' ? 'fire' : 'craft',
    )
    this.onSave()
    return true
  }
  order(job: State['job']) {
    const s = this.s
    if (!s.met) return
    s.job = job
    this.say(
      job === 'follow'
        ? 'I’m with you. The red mast offshore is our best lead.'
        : job === 'camp'
          ? 'I’ll watch the fire and collect rainwater. You scout.'
          : 'I’ll collect fallen wood and palm fronds near camp.',
    )
  }
  interact(id: string) {
    const s = this.s,
      b = s.inv
    if (id === 'nia') {
      if (!s.met) {
        s.met = true
        this.say('I’m Nia. I survey reefs. Only two of us made it. I saw a red mast northeast of here.')
        this.onSave()
      }
      this.onPanel('nia')
      return
    }
    if (id === 'boat' && s.boat) {
      if (s.aboard) return this.land()
      this.walking = false
      s.aboard = true
      s.p = { ...s.boat }
      s.yaw = s.heading
      s.pitch = -0.13
      s.speed = 0
      if (s.met)
        this.say(
          this.storm > 0.4
            ? 'I’d wait for calmer water. Keep the bow into the swell.'
            : 'I’ll keep watch. W to sail, A and D to steer. E to land near shore.',
        )
      this.note('At the helm • W / S throttle · A / D steer', 'launch')
      this.onSave()
      return
    }
    if (id === 'fire') {
      this.onPanel('fire')
      return
    }
    if (id === 'shelter') {
      this.onPanel('rest')
      return
    }
    if (id === 'animal' && s.animalHP === 0) {
      s.animalHP = -1
      b.raw += 4
      this.note('Wild boar • 4 portions', 'pickup')
      return
    }
    const o = targets.find((a) => a.id === id)
    if (!o || !this.active(o)) return
    switch (o.kind) {
      case 'log':
        s.log = true
        this.onSound('clue')
        this.onPanel('log')
        this.onSave()
        return
      case 'radio':
        s.radio = true
        this.onPanel('radio')
        return
      case 'spring':
        s.thirst = 100
        b.bottle = Math.max(3, b.bottle)
        this.note('Fresh water • canteens refilled', 'drink')
        return
      case 'gauge':
        this.note('Red band = flooded spit • wait for LOW to reach the wreck.')
        return
      case 'case':
        s.foundCase = true
        b.scrap += 2
        b.rope++
        b.bottle++
        this.note('Flight 408 • 2 salvage, cord and water', 'pickup')
        break
      case 'crate':
        s.radio = true
        b.rope += 2
        b.scrap += 3
        this.note('Expedition crate • 2 cord, 3 salvage, radio schematic', 'pickup')
        break
      case 'salvage':
        s.salvage = true
        b.rope += 3
        b.scrap += 3
        b.meal++
        this.note('Deck locker • 3 cord, 3 salvage, ration', 'pickup')
        break
      default: {
        const item = o.kind === 'crab' ? 'raw' : (o.kind as Item)
        const amount = item === 'timber' ? (b.tool ? 3 : 1) : item === 'palm' ? 2 : 1
        b[item] += amount
        this.note('+' + amount + '  ' + names[item], 'pickup')
      }
    }
    s.taken[id] = id.startsWith('loot') ? s.t + 245 : 1e10
  }
  use(k: 'drink' | 'eat' | 'cook' | 'fuel' | 'distract') {
    const s = this.s,
      b = s.inv
    if (k === 'drink') {
      if (!b.bottle) return this.note('Refill at the spring or drink a coconut with EAT.')
      b.bottle--
      s.thirst = Math.min(100, s.thirst + 55)
      this.note('Water • thirst restored', 'drink')
    } else if (k === 'eat') {
      if (b.meal) {
        b.meal--
        s.hunger = Math.min(100, s.hunger + 58)
        s.health = Math.min(100, s.health + 20)
        this.note('A hot meal • vitality restored', 'eat')
      } else if (b.fruit) {
        b.fruit--
        s.hunger = Math.min(100, s.hunger + 22)
        s.thirst = Math.min(100, s.thirst + 24)
        this.note('Fresh coconut • food and water', 'eat')
      } else return this.note('Find a coconut or cook raw food on the fire.')
    } else if (k === 'cook') {
      if (!this.nearFire || b.raw === 0) return this.note('Bring raw food to a lit fire.')
      b.raw--
      b.meal++
      s.meals++
      this.note('Roast packed • F to eat', 'fire')
    } else if (k === 'fuel') {
      if (!b.timber || !s.fire || dist(s.fire, s.p) > 6) return this.note('Bring driftwood to campfire.')
      b.timber--
      s.fuel += 200
      this.note('Fire stoked', 'fire')
    } else {
      if (s.animalHP <= 0 || dist(s.p, s.animal) > 19)
        return this.note('Nothing near enough to distract.')
      if (!b.fruit && !b.raw) return this.note('Carry a coconut or raw food to distract it.')
      if (b.fruit) b.fruit--
      else b.raw--
      s.away = 70
      s.angry = 0
      s.warned = true
      this.note('The boar turns away • trail clear', 'pickup')
    }
    return true
  }
  strike() {
    const s = this.s
    if (this.attack > 0 || s.aboard) return
    this.attack = 0.55
    this.onSound('strike')
    if (
      s.animalHP > 0 &&
      dist(s.p, s.animal) < 3.25 &&
      Math.abs(wrap(bearing(s.p, s.animal) - s.yaw)) < 1.04
    ) {
      s.animalHP -= s.inv.tool ? 2 : 1
      s.animalHP = Math.max(0, s.animalHP)
      s.angry = 4
      s.warned = true
      this.note(s.animalHP ? 'Boar staggered • step back' : 'Boar down • E to harvest', 'hit')
    }
  }
  canLand() {
    const s = this.s
    return s.aboard && !!this.safe(s.p, 1, 13, s.heading)
  }
  land() {
    const s = this.s
    if (!s.aboard) return false
    const q = this.safe(s.p, 1, 13, s.heading)
    if (!q) return this.note('Move closer to the beach to land.')
    s.p = q
    s.aboard = false
    s.heading = wrap(s.heading + Math.PI)
    s.speed = 0
    if (s.met) s.nia = this.safe(q, 1.7, 5, s.yaw + 1.4) || { ...q }
    if (islet(q)) {
      s.visited = true
      if (s.met) this.say('There’s a log by the mast. Check the date against that transmission.')
    }
    if (!islet(q) && s.log) {
      s.returned = true
      if (s.met) this.say('Home shore. Let’s keep the log safe until we can repair that radio.')
    }
    this.note(islet(q) ? 'Landfall • Relay Cay' : 'Back on Drift Island', 'land')
    this.onSave()
    return true
  }
  move(dt: number, f: number, r: number, sprint: boolean) {
    const s = this.s
    if (s.aboard && s.boat) {
      const turn = r * dt * 1.42
      s.heading = wrap(s.heading + turn)
      s.yaw = wrap(s.yaw + turn)
      s.speed += ((f > 0 ? 6.8 : f < 0 ? -3 : 0) - s.speed) * Math.min(1, dt * 2.3)
      let next = add(s.p, s.heading, s.speed * dt)
      const old = height(s.p.x, s.p.z),
        y = height(next.x, next.z)
      if (
        (y < this.water - 0.17 || y < old) &&
        Math.hypot(next.x - 45, next.z + 75) < 285 &&
        this.clear(next, 0.65)
      ) {
        s.p = next
        s.boat = { ...next }
      } else s.speed = 0
      return
    }
    this.walking = false
    if (!f && !r) return
    const angle = s.yaw + Math.atan2(r, f),
      water = this.water,
      h = height(s.p.x, s.p.z),
      wet = h < water
    const len = dt * (wet ? 1.63 : sprint ? 5 : 3.05)
    const next = add(s.p, angle, len)
    for (let axis of ['x', 'z'] as const) {
      const q = { ...s.p, [axis]: next[axis] },
        y = height(q.x, q.z)
      if (!this.clear(q) || y - height(s.p.x, s.p.z) > len * 1.74) continue
      if (y < water - 0.58 && y < h - 0.000001) continue
      if (y < water - 0.58 && h >= water - 0.58) continue
      s.p = q
      this.walking = true
    }
  }
  companion(dt: number) {
    const s = this.s,
      n = s.nia
    this.niaSpeed = 0
    if (!s.met) return
    if (s.aboard) {
      s.nia = add(s.p, s.heading, 1.36)
      s.niaYaw = -s.heading
      return
    }
    const danger = s.animalHP > 0 && s.away <= 0 && dist(n, s.animal) < 9
    let dest = s.p,
      range = 2.6
    if (s.job !== 'follow' && !islet(s.p)) {
      const a = s.t * 0.077
      dest = s.job === 'gather' ? add(this.base, a, 5.2) : s.fire || this.base
      range = s.job === 'gather' ? 1.6 : 2.1
      if (s.job === 'gather' && s.work >= 33) {
        s.work = 0
        s.inv.timber += 2
        s.inv.palm += 1
        this.note('Nia collected 2 wood and 1 frond', 'pickup')
      }
      if (s.job === 'camp' && s.work >= 38) {
        s.work = 0
        if (s.fire && s.fuel < 300) s.fuel += 50
        if (this.storm > 0.25) {
          s.inv.bottle++
          this.say('Caught some clean rain. I filled a bottle for you.')
        }
      }
      if (dist(n, this.base) < 12) s.work += dt
    }
    if (danger)
      dest = dist(this.base, s.animal) > 12 ? this.base : add(s.animal, bearing(s.animal, n), 15)
    let d = dist(n, dest)
    if (d < range && this.clear(n) && height(n.x, n.z) > this.water - 0.4) {
      this.blocked = 0
      s.niaYaw = Math.PI - bearing(n, s.p)
      return
    }
    const a = bearing(n, dest),
      speed = danger ? 4.8 : d > 7 ? 4 : 2.4
    let moved = false
    for (let j of [0, 0.53, -0.6, 1.17, -1.2]) {
      const q = add(n, a + j, speed * dt)
      if (height(q.x, q.z) > this.water - 0.36 && this.clear(q, 0.33)) {
        s.nia = q
        s.niaYaw = Math.PI - a - j
        this.niaSpeed = speed
        moved = true
        break
      }
    }
    this.blocked = moved && dist(s.nia, dest) < d - speed * dt * 0.5 ? 0 : this.blocked + dt
    if (this.blocked > 3 || d > 33 || height(s.nia.x, s.nia.z) < this.water - 0.65) {
      s.nia = this.safe(dest, 2.8, 13, s.yaw + Math.PI) || { ...s.p }
      this.blocked = 0
    }
  }
  wildlife(dt: number) {
    const s = this.s,
      w = s.animal,
      d = dist(s.p, w)
    this.animalSpeed = 0
    if (s.animalHP <= 0) return
    s.away = Math.max(0, s.away - dt)
    const go = (q: Point, v: number) => {
      const a = bearing(w, q)
      const next = add(w, a, v * dt)
      if (height(next.x, next.z) > 0.42) {
        s.animal = next
        this.animalSpeed = v
      }
      s.animalYaw = Math.PI - a
    }
    if (s.away > 0 || s.aboard || this.nearFire) {
      s.angry = 0
      if (d < 20 && s.away > 60) go({ x: 60, z: -45 }, 3.8)
      return
    }
    if (d > 13) {
      s.angry = 0
      if (dist(w, { x: 38, z: -70 }) > 2) go({ x: 38, z: -70 }, 1.3)
      return
    }
    if (!s.angry) {
      this.onSound('warning')
      if (s.met) this.say('Listen. Tusk marks by the spring. Give it space or throw food with Q.')
      s.warned = true
    }
    s.angry += dt
    s.animalYaw = Math.PI - bearing(w, s.p)
    if (s.angry > 2.7 && d < 10 && this.attack < 0.31) {
      if (d > 1.5) go(s.p, 3.6)
      else {
        this.note('Gored • back away or press Q to distract', 'hit')
        s.health -= 22
        s.angry = 0.3
      }
    }
  }
  tick(dt: number) {
    const s = this.s,
      prev = s.t
    s.t += dt
    this.ttl -= dt
    this.speakTime -= dt
    this.attack -= dt
    if (prev < 180 && s.t >= 180) {
      this.onSound('thunder')
      if (s.met) this.say('A squall. I’d head for camp before the shore disappears.')
    }
    if (prev < 224 && s.t >= 224) this.onSound('thunder')
    if (s.t >= 290 && !s.revealed) {
      s.revealed = true
      this.note('Squall passed • cargo washed up west of the crash', 'clue')
      if (s.met) this.say('There’s an expedition crate in the wrack line, west of the plane.')
    }
    if (prev < 340 && s.t >= 340) this.note('Nightfall • L toggles your headlamp')
    if (!s.aboard && height(s.p.x, s.p.z) < this.water - 0.63) {
      s.p = this.safe(s.p, 1, 18, s.yaw) || this.base
      s.p = { ...s.p }
      this.note('The tide pushed you to dry ground. Wait for low water.')
    }
    if (s.boat && !s.aboard && height(s.boat.x, s.boat.z) > this.water - 0.13) {
      s.boat = this.safe(s.boat, 1, 12, s.heading, true) || s.boat
    }
    s.fuel = Math.max(0, s.fuel - dt * (1 + this.storm * 0.7))
    s.hunger = Math.max(0, s.hunger - dt * (this.walking ? 0.105 : 0.077))
    s.thirst = Math.max(0, s.thirst - dt * (this.walking ? 0.174 : 0.12))
    let heat = 0.19 - (1 - this.day) * 0.54 - this.storm * 1.09
    if (this.sheltered) heat = s.upgraded ? 0.72 : 0.04
    if (this.nearFire) heat = 1.92
    s.warmth = clamp(s.warmth + dt * heat, 0, 100)
    this.companion(dt)
    this.wildlife(dt)
    if (Math.min(s.warmth, s.hunger, s.thirst) <= 0) s.health -= dt * 0.66
    else if (this.sheltered || this.nearFire) s.health = Math.min(100, s.health + dt * 0.38)
    if (s.health <= 0) {
      s.rescues++
      s.health = 60
      s.thirst = 35
      s.hunger = 38
      s.warmth = 58
      s.speed = 0
      s.away = 35
      const p = islet(s.p) && s.visited ? { x: 119, z: -182 } : this.base
      s.aboard = false
      s.p = { ...p }
      if (s.met) s.nia = { ...p }
      if (s.boat) s.boat = this.safe(p, 3, 115, s.yaw, true) || s.boat
      this.note(
        s.met
          ? 'Nia pulled you to safety. Rest and resupply.'
          : 'You came to on the beach. Refill at the spring.',
        'hit',
      )
    }
  }
  wait(seconds: number) {
    this.walking = false
    for (let i = 0; i < seconds; i++) this.tick(Math.min(1, seconds - i))
    this.onSave()
  }
}
