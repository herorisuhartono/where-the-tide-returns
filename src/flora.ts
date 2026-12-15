import * as T from 'three'
import { height } from './world'

const PI = Math.PI,
  TAU = PI * 2,
  cos = Math.cos,
  sin = Math.sin
function rng(seed: number) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
}

// One local texture, six tiles. Draw the leaflets at full resolution and let the
// mip pyramid turn them into a continuous canopy as the viewer sails away.
function foliageAtlas() {
  const canvas = document.createElement('canvas')
  canvas.width = 2048
  canvas.height = 1536
  const ctx = canvas.getContext('2d')!,
    rand = rng(718)
  const tile = (n: number) => ctx.setTransform(1, 0, 0, 1, 1024 * (n % 2), 512 * Math.floor(n / 2))
  function blade(x: number, y: number, u: number, v: number, w: number, bend: number, c: string) {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(Math.atan2(v - y, u - x))
    const l = Math.hypot(v - y, u - x)
    ctx.fillStyle = c
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.bezierCurveTo(0.22 * l, bend + w, 0.68 * l, bend + w * 0.65, l, 0)
    ctx.bezierCurveTo(0.66 * l, bend - w * 0.63, 0.21 * l, bend - w, 0, 0)
    ctx.fill()
    ctx.fillStyle = 'rgba(8,40,58,.23)'
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.bezierCurveTo(0.2 * l, bend, 0.6 * l, bend, l, 0)
    ctx.bezierCurveTo(0.66 * l, bend - w * 0.63, 0.21 * l, bend - w, 0, 0)
    ctx.fill()
    ctx.restore()
  }
  const verdant = ['#67ce84', '#37b682', '#99da71', '#8ed87b', '#65c36e', '#3bb673', '#42a876']
  const pick = (p: string[]) => p[Math.floor(rand() * p.length)]
  tile(0)
  for (const s of [-1, 1])
    for (let i = 0; i < 84; i++) {
      if (i > 5 && rand() < 0.045) continue
      const t = i / 84,
        x = 42 + t * 927,
        len = sin(0.015 + PI * t) ** 0.54
      blade(
        x,
        256,
        x + (32 + 83 * rand()) * len,
        256 + s * (10 + (177 + rand() * 56) * len),
        8 + rand() * 7,
        s * rand() * 48,
        pick(verdant),
      )
    }
  blade(5, 256, 1011, 256, 16, 0, '#d0b15b')
  blade(0, 258, 997, 258, 6, 0, '#ffdb82')
  tile(1)
  // A bough of narrow paired leaves. The negative space breaks up its silhouette.
  for (let i = 0; i < 49; i++) {
    const a = i * 2.39996,
      r = Math.sqrt(rand())
    const x = 510 + 339 * r * cos(a),
      y = 256 + 128 * r * sin(a)
    for (let j = 0; j < 8; j++) {
      const k = a + j * 0.7854
      blade(
        x,
        y,
        x + cos(k) * (80 + rand() * 90),
        y + sin(k) * (66 + rand() * 55),
        23 + rand() * 35,
        18,
        pick(verdant),
      )
    }
  }
  tile(2)
  for (let i = 0; i < 102; i++) {
    const t = i / 102,
      x = 20 + t * 953,
      h = (25 + 197 * sin(PI * t) ** 0.67) * (1 - 0.26 * t)
    for (const s of [-1, 1]) {
      const w = rand() < 0.055 ? 0.4 + rand() * 0.57 : 0.93 + rand() * 0.075
      blade(
        x,
        256,
        x + (20 + 124 * sin(t * PI)) * w,
        256 + s * h * w,
        11.5,
        s * 23,
        pick(['#b9da75', '#c1da70', '#add25a', '#a4ca5b']),
      )
    }
  }
  blade(4, 256, 1017, 256, 17, -2, '#dada75')
  tile(3)
  for (let i = 0; i < 60; i++) {
    const t = rand(),
      y = 110 + t * 302,
      h = 210 + rand() * 750 * (1 - Math.abs(t - 0.5) * 0.69)
    blade(3, y, h, 28 + 450 * t, rand() * 5 + 3, rand() * 128 - 64, pick(verdant))
  }
  const fade = ctx.createLinearGradient(0, 0, 970, 0)
  fade.addColorStop(0, 'rgba(29,30,7,.6)')
  fade.addColorStop(0.9, 'rgba(236,204,102,.06)')
  ctx.globalCompositeOperation = 'source-atop'
  ctx.fillStyle = fade
  ctx.fillRect(0, 0, 1024, 512)
  ctx.globalCompositeOperation = 'source-over'
  tile(4)
  ctx.fillStyle = '#ab9272'
  ctx.fillRect(0, 0, 1024, 512)
  for (let i = 0; i < 1470; i++) {
    ctx.fillStyle = rand() < 0.5 ? 'rgba(43,20,15,.13)' : 'rgba(239,216,159,.15)'
    ctx.fillRect(rand() * 940, rand() * 510, rand() * 84, rand() * 5)
  }
  for (let x = 8; x < 1000; x += 31 + rand() * 37) {
    ctx.lineWidth = 6
    ctx.strokeStyle = 'rgba(79,52,37,.6)'
    ctx.beginPath()
    for (let y = 0; y <= 520; y += 13) ctx.lineTo(x + sin(y * 0.061) * 6 + rand() * 6, y)
    ctx.stroke()
    ctx.lineWidth = 2
    ctx.strokeStyle = '#d0b794'
    ctx.translate(4, 0)
    ctx.stroke()
    ctx.translate(-4, 0)
  }
  for (let i = 0; i < 730; i++) {
    const x = rand() * 1010,
      y = rand() * 503
    ctx.strokeStyle = 'rgba(42,21,10,.19)'
    ctx.lineWidth = 1 + rand() * 3
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x + rand() * 25, y + 4 * rand() - 2)
    ctx.stroke()
  }
  tile(5)
  ctx.fillStyle = '#f5f4ed'
  ctx.fillRect(0, 0, 1024, 512)
  for (let i = 0; i < 2200; i++) {
    ctx.fillStyle = 'rgba(66,54,46,.13)'
    ctx.fillRect(rand() * 1012, rand() * 510, rand() * 12, rand() * 2)
  }
  const tex = new T.CanvasTexture(canvas)
  tex.flipY = false
  tex.colorSpace = T.SRGBColorSpace
  return tex
}

class Model {
  pos: number[] = []
  uv: number[] = []
  index: number[] = []
  rgb: number[] = []
  vertex(x: number, y: number, z: number, tile: number, u: number, v: number, c: number, f = 1) {
    this.pos.push(x, y, z)
    this.uv.push(((tile % 2) + 0.007 + 0.986 * u) * 0.5, (Math.floor(tile / 2) + 0.009 + 0.982 * v) / 3)
    const tint = new T.Color(c)
    this.rgb.push(tint.r * f, tint.g * f, tint.b * f)
    return this.pos.length / 3 - 1
  }
  quad(a: number, b: number, c: number, d: number) {
    this.index.push(a, b, d, b, c, d)
  }
  build() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    g.setAttribute('color', new T.Float32BufferAttribute(this.rgb, 3))
    g.setIndex(this.index)
    g.computeVertexNormals()
    return g
  }
}

// Tapered curved trunks and branches.
function stem(m: Model, point: (t: number) => number[], n: number, sides: number, tint = 0xfff7e6) {
  const k = sides + 1
  for (let j = 0; j <= n; j++) {
    const [x, y, z, r] = point(j / n)
    for (let i = 0; i <= sides; i++) {
      const a = (i * TAU) / sides
      const id = m.vertex(
        x + r * cos(a),
        y,
        z + r * sin(a),
        4,
        j / n,
        i / sides,
        tint,
        0.71 + (0.29 * j) / n,
      )
      if (i > 0 && j > 0) m.quad(id - k - 1, id - 1, id, id - k)
    }
  }
}

function palm(lean: number) {
  const m = new Model(),
    rand = rng(151 + Math.round(lean * 20))
  const h = 7.7
  stem(
    m,
    (t) => [
      lean * t * (1.52 - 0.52 * t),
      t * (h + 0.7) - 0.7,
      0.22 * sin(t * PI),
      0.16 + 0.2 * (1 - t) ** 5 + 0.055 * t ** 9,
    ],
    8,
    7,
  )
  for (let j = 0; j < 17; j++) {
    const t = j / 17,
      a = j * 2.399,
      dx = cos(a),
      dz = sin(a)
    const l = 3.5 + rand() * 0.92 - 1.5 * t ** 3,
      gain = 3.7 * t - 0.92
    for (let i = 0; i <= 7; i++) {
      const q = i / 7,
        d = l * q,
        y = h + gain * q + sin(q * PI * 0.82) * (1.14 + rand() * 0.08) - 1.4 * q * q
      for (let s = -1; s <= 1; s++) {
        const w = s * (0.61 + 0.15 * sin(q * PI))
        const k = m.vertex(
          lean + dx * d + dz * w,
          y - Math.abs(w) * (0.56 + 0.2 * sin(a + q)),
          dz * d - dx * w,
          0,
          q,
          s * 0.5 + 0.5,
          j < 2 ? 0xc6ad63 : 0xd4ffdc,
          0.56 + t * 0.34 + q * 0.34,
        )
        if (i > 0 && s > -1) m.quad(k - 4, k - 1, k, k - 3)
      }
    }
  }
  // Coconuts nestled under the crown.
  for (let j = 0; j < 4; j++) {
    const x = lean + 0.31 * cos(j),
      z = 0.31 * sin(j)
    for (let i = 0; i < 4; i++)
      for (let k = 0; k < 5; k++) {
        const a = (k * TAU) / 4,
          w = i === 0 || i === 3 ? 0.018 : 0.142
        const id = m.vertex(
          x + w * cos(a),
          h - 0.64 + 0.148 * i + 0.08 * cos(j * 2),
          z + w * sin(a),
          5,
          0.2,
          0.3,
          j % 2 ? 0xb07d37 : 0xbab44a,
        )
        if (i * k) m.quad(id - 6, id - 1, id, id - 5)
      }
  }
  return m.build()
}

function broadleaf() {
  const m = new Model(),
    rand = rng(2555)
  stem(
    m,
    (t) => [0.15 * t, t * 8.2 - 0.84, 0.24 * sin(4 * t), 0.135 + 0.34 * (1 - t) ** 2],
    5,
    6,
    0x958d80,
  )
  for (let j = 0; j < 6; j++) {
    const a = 2.4 * j,
      l = j === 5 ? 0.5 : 1.72 + rand() * 0.62
    const x = cos(a) * l,
      z = sin(a) * l,
      y = 6.4 + j * 0.54 + rand() * 0.8
    stem(m, (t) => [x * t, y - 3 + 3 * t, z * t, 0.19 - 0.11 * t], 1, 5, 0x928976)
    for (let i = 0; i < 11; i++) {
      const angle = 2.4 * i,
        b = Math.sin(i * 5.75),
        r = 1 + rand() * 0.55
      const cx = x + r * cos(angle),
        cz = z + r * sin(angle),
        cy = y + 1.05 * b
      const c = cos(angle),
        s = sin(angle),
        w = 1.2 + rand() * 0.78
      for (const [u, v] of [
        [0, 0],
        [0, 1],
        [1, 1],
        [1, 0],
      ]) {
        const d = (u * 2 - 1) * w,
          e = (v * 2 - 1) * 1.19
        const k = m.vertex(
          cx + c * d + s * e * b,
          cy + e * 0.75,
          cz + s * d - c * e * b,
          1,
          u,
          v,
          0xc6eee2,
          (0.45 + b * 0.24 + j * 0.047) * (0.64 + 0.36 * v),
        )
        if (u === 1 && v === 0) m.quad(k - 3, k - 2, k - 1, k)
      }
    }
  }
  return m.build()
}

function bush(flower: boolean) {
  const m = new Model(),
    rand = rng(44)
  for (let j = 0; j < 13; j++) {
    const a = 2.4 * j,
      c = cos(a),
      s = sin(a),
      l = 1.48 - j * 0.079
    for (let i = 0; i <= 4; i++)
      for (const k of [-1, 1]) {
        const q = i / 4,
          w = 0.21 * k,
          d = q * l
        const y = (0.22 + j * 0.086) * q + 0.44 * sin(PI * q) - 0.14
        const id = m.vertex(
          c * d + s * w,
          y + k * 0.067,
          s * d - c * w,
          2,
          q,
          k * 0.5 + 0.5,
          j % 3 ? 0x8cddab : 0xd8ef9e,
          0.39 + q * 0.67,
        )
        if (i && k === 1) m.quad(id - 3, id - 1, id, id - 2)
      }
  }
  if (flower)
    for (let j = 0; j < 3; j++) {
      const x = 0.32 * cos(j * 2),
        z = 0.32 * sin(j * 2),
        y = 0.92 + 0.14 * j
      stem(m, (t) => [x * t, t * y, z * t, 0.014], 1, 3, 0x90bf45)
      for (let i = 0; i < 6; i++) {
        const a = i * 2.4,
          s = sin(a),
          c = cos(a),
          d = 0.15 + i * 0.01
        const k = m.vertex(x, y, z, 5, 0.5, 0.5, 0xf21657)
        m.vertex(x + s * 0.047 + c * 0.09, y + 0.07, z - c * 0.047 + s * 0.09, 5, 0.2, 0.4, 0xff6178)
        m.vertex(x + d * c, y + 0.088 + 0.028 * i, z + d * s, 5, 0.3, 0.5, 0xffb06a)
        m.vertex(x - s * 0.047 + c * 0.09, y + 0.085, z + c * 0.047 + s * 0.09, 5, 0.2, 0.4, 0xf45270)
        m.quad(k, k + 1, k + 2, k + 3)
      }
    }
  return m.build()
}

function grass() {
  const m = new Model()
  for (let i = 0; i < 3; i++) {
    const a = (TAU * i) / 3
    for (const [u, v] of [
      [0, 0],
      [0, 1],
      [1, 1],
      [1, 0],
    ]) {
      const x = (v - 0.5) * 1.16,
        z = 0.32 * u
      const k = m.vertex(
        x * cos(a) + z * sin(a),
        0.81 * u - 0.14,
        z * cos(a) - x * sin(a),
        3,
        u,
        v,
        0xe6eda2,
      )
      if (u === 1 && v === 0) m.quad(k - 3, k - 2, k - 1, k)
    }
  }
  return m.build()
}

function basalt() {
  const g = new T.DodecahedronGeometry(1),
    a = g.getAttribute('position')
  const colors = []
  for (let i = 0; i < a.count; i++) {
    const x = a.getX(i),
      y = a.getY(i),
      z = a.getZ(i)
    const f = 0.84 + 0.12 * sin(x * 23 + y * 32 + z * 11)
    a.setXYZ(i, x * f * 1.36, (y * 0.73 + 0.18) * f, z * f)
    const shade = (y * 0.29 + 0.64) * 0.52
    colors.push(shade * 1.07, shade * 0.95, shade * 0.9)
    g.getAttribute('uv').setXY(i, 0.74 + 0.2 * x, 0.82 + 0.14 * z)
  }
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.computeVertexNormals()
  return g
}

type Obstacle = { x: number; z: number; r: number }
type Piece = { x: number; y: number; z: number; scale: number; yaw: number; color: number }

// Soft vertex alpha over a terrain-conforming footprint. The spread under the
// crown is separate from the smaller dark contact shadow under the trunk.
class Shade {
  pos: number[] = []
  rgba: number[] = []
  idx: number[] = []
  patch(x: number, z: number, w: number, d: number, alpha: number) {
    const i = this.pos.length / 3
    const add = (px: number, pz: number, a: number) => {
      this.pos.push(px, height(px, pz) + 0.037, pz)
      this.rgba.push(0.054, 0.035, 0.025, a)
    }
    add(x, z, alpha)
    const big = w > 2
    const ring = (a: number, b: number) => {
      for (let j = 0; j < 8; j++) {
        const t = (j * TAU) / 8
        add(x + a * cos(t) * w, z + a * sin(t) * d, b)
      }
    }
    if (big) ring(0.56, alpha * 0.52)
    ring(1, 0)
    for (let j = 0; j < 8; j++) {
      const p = i + j + 1,
        q = i + ((j + 1) % 8) + 1
      this.idx.push(i, q, p)
      if (big) this.idx.push(p, q, q + 8, p, q + 8, p + 8)
    }
  }
  palmShade(x: number, z: number, lx: number, lz: number, s: number) {
    // A directional stroke for the trunk and leaf shadows fanning from the crown.
    const xx = x + lx - 5.1 * s,
      zz = z + lz + 5.9 * s
    const ribbon = (
      x0: number,
      z0: number,
      x1: number,
      z1: number,
      w: number,
      n: number,
      taper: boolean,
    ) => {
      const l = Math.hypot(x1 - x0, z1 - z0) || 1
      for (let j = 0; j <= n; j++) {
        const u = j / n,
          d = w * (taper ? 0.06 + 0.94 * sin(PI * u) : 1 - 0.5 * u)
        for (let k = -1; k <= 1; k++) {
          const px = x0 + (x1 - x0) * u + (k * (z1 - z0) * d) / l
          const pz = z0 + (z1 - z0) * u - (k * (x1 - x0) * d) / l
          const i = this.pos.length / 3
          this.pos.push(px, height(px, pz) + 0.044, pz)
          this.rgba.push(0.073, 0.033, 0.028, k === 0 ? (taper ? 0.21 : 0.42) : 0)
          if (j > 0 && k > -1) this.idx.push(i - 4, i - 1, i - 3, i - 3, i - 1, i)
        }
      }
    }
    ribbon(x, z, xx, zz, 0.43 * s, 8, false)
    this.patch(xx, zz, s * 3.86, s * 3.61, 0.35)
    for (let i = 0; i < 8; i++) {
      const a = (TAU * i) / 8 + x + 0.21 * sin(i * 11),
        length = s * (3.18 + 0.81 * cos(i * 5))
      ribbon(xx, zz, xx + length * cos(a), zz + length * sin(a), 0.83 * s, 3, true)
    }
  }
  install(scene: T.Scene) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.rgba, 4))
    g.setIndex(this.idx)
    const material = new T.MeshBasicMaterial({
      transparent: true,
      vertexColors: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -2,
    })
    const mesh = new T.Mesh(g, material)
    mesh.renderOrder = -3
    scene.add(mesh)
  }
}

export function flora(scene: T.Scene, clear: (x: number, z: number) => boolean): Obstacle[] {
  const obstacles: Obstacle[] = []
  const rand = rng(841331)
  const mat = new T.MeshLambertMaterial({
    map: foliageAtlas(),
    vertexColors: true,
    alphaTest: 0.33,
    side: T.DoubleSide,
  })
  const shade = new Shade()
  const kinds = [palm(2.45), palm(1.15), broadleaf(), basalt(), bush(false), bush(true), grass()]
  const batches = kinds.map(() => [[] as Piece[], [] as Piece[]])
  function piece(kind: number, x: number, z: number, scale: number, yaw: number, color = 0xffffff) {
    batches[kind][z < -145 ? 1 : 0].push({ x, y: height(x, z), z, scale, yaw, color })
  }
  const spaced = (x: number, z: number, gap: number) =>
    !obstacles.some((t) => (x - t.x) ** 2 + (z - t.z) ** 2 < (gap + t.r) ** 2)
  function tree(kind: number, x: number, z: number, scale: number, yaw: number) {
    if (clear(x, z)) return
    const jungle = kind === 2
    const tint = jungle ? (rand() < 0.5 ? 0x83c4d0 : 0xa4dab8) : rand() < 0.25 ? 0xf0ecb4 : 0xffffff
    piece(kind, x, z, scale, yaw, tint)
    const r = (jungle ? 0.35 : 0.3) * scale
    obstacles.push({ x, z, r })
    shade.patch(x, z, 1.25 * scale, 0.89 * scale, 0.62)
    const lean = [2.45, 1.15, 0][kind] * scale
    if (jungle) shade.patch(x - 1.8 * scale, z + 1.8 * scale, 5.4 * scale, 4.65 * scale, 0.51)
    else shade.palmShade(x, z, lean * cos(yaw), -lean * sin(yaw), scale)
  }
  function shrub(x: number, z: number, s: number) {
    if (clear(x, z)) return
    const kind = rand() < 0.24 ? 5 : 4
    piece(kind, x, z, s, rand() * TAU, rand() < 0.45 ? 0xcbeaab : 0xffffff)
    shade.patch(x, z, 1.67 * s, 1.41 * s, 0.52)
  }
  function grasses(x: number, z: number, n: number, spread: number) {
    for (let j = 0; j < n; j++) {
      const a = rand() * TAU,
        d = rand() * spread,
        xx = x + d * cos(a),
        zz = z + d * sin(a)
      if (height(xx, zz) < 1.27 || clear(xx, zz)) continue
      const size = 0.8 + rand() * 0.98
      piece(6, xx, zz, size, a, rand() > 0.5 ? 0xfcefcf : 0xe5fdb7)
      if (j === 0) shade.patch(xx, zz, size, size, 0.42)
    }
  }
  // Intro beach sight line. Outward-leaning pair and a lower fringe.
  tree(0, -4, -82, 1.04, 0.84)
  tree(1, -6.6, -81, 0.76, 2.73)
  tree(1, -1.85, -84.7, 0.79, 1.1)
  tree(1, 6, -78, 1.15, -0.54)
  tree(0, 0, -87.7, 0.88, 0.24)
  if (!clear(-0.25, -87.17)) {
    piece(5, -0.25, -87.17, 1.17, 0.5)
    shade.patch(-0.25, -87.17, 1.9, 1.65, 0.55)
  }
  shrub(-1.67, -86.37, 0.91)
  shrub(6.4, -78.3, 1.03)
  shrub(5.8, -77.7, 0.75)
  for (let i = 0; i < 9; i++) {
    const x = -3 - rand() * 5,
      z = -80 - rand() * 4
    shrub(x, z, 0.65 + rand() * 0.66)
    grasses(x, z, 5, 2.9)
  }
  for (const small of [false, true]) {
    const cx = small ? 130 : 0,
      cz = small ? -205 : 0
    for (let j = 0; j < (small ? 19 : 74); j++) {
      const a = (TAU * (j + rand())) / (small ? 19 : 74)
      for (let tries = 0; tries < 5; tries++) {
        const r = small ? 18 + rand() * 11 : 65 + rand() * 23,
          x = cx + r * cos(a),
          z = cz + r * sin(a)
        if (height(x, z) < 1.47 || !spaced(x, z, 3.25) || clear(x, z)) continue
        if (!small && x >= 0 && z < -80 && x < 27) continue
        tree(rand() < 0.52 ? 0 : 1, x, z, 0.73 + rand() * 0.73, -a + rand() * 1.9 - 0.95)
        grasses(x, z, 4, 2.25)
        if (rand() < 0.49) shrub(x + 0.71, z + 0.49, 0.73 + rand() * 0.72)
        break
      }
    }
    for (let j = 0; j < (small ? 19 : 115); j++) {
      const a = TAU * rand(),
        d = Math.sqrt(rand()) * (small ? 21 : 70)
      const x = cx + d * cos(a),
        z = cz + d * sin(a)
      if (!spaced(x, z, 2.76) || height(x, z) < 1.63 || clear(x, z)) continue
      tree(2, x, z, 0.89 + rand() * 0.94, TAU * rand())
      grasses(x, z, 6, 4.2)
      if (rand() < 0.76) shrub(x - 0.64, z - 0.67, 0.69 + rand() * 1.2)
    }
    for (let j = 0; j < (small ? 27 : 128); j++) {
      const a = TAU * rand(),
        d = Math.sqrt(rand()) * (small ? 38 : 99)
      const x = cx + d * cos(a),
        z = cz + d * sin(a)
      if (height(x, z) < 0.65 || clear(x, z)) continue
      grasses(x, z, 4, 3.2)
      if (j % 3 === 0 && height(x, z) > 1.9) shrub(x, z, 0.72 + rand() * 0.92)
    }
    for (let j = 0; j < (small ? 17 : 67); j++) {
      const a = rand() * TAU,
        d = (0.34 + 0.71 * rand()) * (small ? 36 : 98)
      const x = cx + d * cos(a),
        z = cz + d * sin(a)
      for (let i = 0; i < 3; i++) {
        const scale = i === 0 ? 0.57 + rand() * 1.87 : 0.19 + rand() * 0.78
        const xx = x + rand() * 3,
          zz = z + rand() * 3
        if (clear(xx, zz) || height(xx, zz) < -0.3 || !spaced(xx, zz, scale * 0.59)) continue
        if (!small && xx > -1 && xx < 29 && zz < -77) continue
        piece(3, xx, zz, scale, TAU * rand(), rand() < 0.5 ? 0x8e9b9f : 0xbfb3a8)
        shade.patch(xx, zz, scale * 2, scale * 1.64, 0.72)
        if (scale > 0.62) obstacles.push({ x: xx, z: zz, r: scale * 0.77 })
      }
    }
  }
  batches.forEach((islands, i) =>
    islands.forEach((arr) => {
      if (!arr.length) return
      const mesh = new T.InstancedMesh(kinds[i], mat, arr.length)
      const obj = new T.Object3D()
      arr.forEach((p, k) => {
        obj.position.set(p.x, p.y, p.z)
        obj.rotation.y = p.yaw
        obj.scale.setScalar(p.scale)
        obj.updateMatrix()
        mesh.setMatrixAt(k, obj.matrix)
        mesh.setColorAt(k, new T.Color(p.color))
      })
      mesh.computeBoundingSphere()
      scene.add(mesh)
    }),
  )
  shade.install(scene)
  return obstacles
}
