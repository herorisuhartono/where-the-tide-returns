import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Each prop is one opaque, vertex-coloured draw. Instances share the merged data.
const cache = new Map<string, T.BufferGeometry>()
const surface = new T.MeshLambertMaterial({ vertexColors: true })
type P = [number, number, number]
const up = new T.Vector3(0, 1, 0)
const { cos, sin, PI } = Math

function build(kind: string) {
  const pieces: T.BufferGeometry[] = []
  let seed = 171
  const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296

  function tint(base: T.BufferGeometry, c: number) {
    const g = base.index ? base.toNonIndexed() : base
    g.deleteAttribute('uv')
    const p = g.getAttribute('position'),
      colors = new Float32Array(3 * p.count)
    const color = new T.Color(c)
    // Lift sun-facing edges, darken the contact plane to anchor items on sand.
    for (let i = 0; i < p.count; i++) {
      const gain = kind === 'gauge' ? 1 : 0.65 + 0.35 * T.MathUtils.clamp(p.getY(i) / 0.17, 0, 1)
      colors.set([gain * color.r, gain * color.g, gain * color.b], 3 * i)
    }
    g.setAttribute('color', new T.BufferAttribute(colors, 3))
    pieces.push(g)
  }
  function shape(g: T.BufferGeometry, c: number, p: P, r: P = [0, 0, 0]) {
    tint(
      g
        .rotateX(r[0])
        .rotateZ(r[2])
        .rotateY(r[1])
        .translate(...p),
      c,
    )
  }
  function box(c: number, p: P, size: P, r?: P) {
    shape(new T.BoxGeometry(...size), c, p, r)
  }
  function lump(c: number, p: P, size: P, r?: P) {
    shape(new T.DodecahedronGeometry().scale(...size), c, p, r)
  }
  function bar(c: number, a: P, b: P, rad: number, end = rad, sides = 7) {
    const first = new T.Vector3(...a),
      last = new T.Vector3(...b)
    const axis = last.clone().sub(first)
    const g = new T.CylinderGeometry(end, rad, axis.length(), sides)
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(up, axis.normalize()))
    tint(g.translate(...first.lerp(last, 0.5).toArray()), c)
  }
  function hoop(c: number, p: P, r: number, w: number, stretch = 1, rot: P = [PI / 2, 0, 0]) {
    shape(new T.TorusGeometry(r, w, 5, 20).scale(stretch, 1, 1), c, p, rot)
  }
  const dark = 0x282926,
    rope = 0xe4b36a,
    rust = 0xb4592a,
    metal = 0x899797,
    white = 0xfff1d6
  function wood(a: P, b: P, r: number, c: number) {
    const offset = new T.Vector3(...b)
      .sub(new T.Vector3(...a))
      .normalize()
      .multiplyScalar(0.009)
    bar(c, a, b, r, r * 0.81, 9)
    bar(
      0xf7c682,
      a,
      offset
        .clone()
        .negate()
        .add(new T.Vector3(...a))
        .toArray(),
      r * 0.78,
    )
    bar(
      0xcf9965,
      b,
      offset
        .clone()
        .add(new T.Vector3(...b))
        .toArray(),
      r * 0.63,
    )
  }
  function rock(p: P, sz: number, i: number) {
    lump(
      [0x716459, 0x857465, 0xa6977f, 0x565550][i % 4]!,
      p,
      [sz, sz * (0.65 + 0.4 * rnd()), sz * 0.9],
      [rnd(), 6 * rnd(), rnd()],
    )
  }
  switch (kind) {
    case 'timber':
      wood([-0.52, 0.09, 0.17], [0.37, 0.075, 0.03], 0.108, 0x936243)
      wood([-0.42, 0.075, -0.13], [0.56, 0.068, -0.12], 0.09, 0xbb8754)
      wood([-0.43, 0.19, -0.22], [0.44, 0.23, 0.22], 0.082, 0xa5784e)
      wood([-0.25, 0.17, -0.14], [-0.39, 0.36, -0.1], 0.04, 0xb3895f)
      wood([0.28, 0.23, 0.14], [0.31, 0.26, 0.26], 0.029, 0xa5784e)
      break
    case 'palm':
      for (let n = 0; n < 3; n++) {
        const a = [-0.78, 0.64, -0.04][n]!
        const fr = (u: number, v: number, y = 0): P => [
          u * cos(a) + v * sin(a),
          0.043 + 0.058 * n + 0.078 * cos(u * 3) + y,
          u * sin(a) - v * cos(a),
        ]
        const verts: number[] = []
        for (let i = 0; i < 12; i++) {
          const u = -0.36 + i * 0.078
          bar(0xc6bb53, fr(i === 0 ? -0.65 : u, 0), fr(u + 0.078, 0), 0.011, 0.008, 5)
          for (const sign of [-1, 1]) {
            const w = 0.185 * (0.46 + 0.54 * sin((i / 11) * PI)) * sign
            const p = fr(u, 0),
              q = fr(u + 0.095, 0),
              v = fr(u + 0.13, w, -0.062),
              t = fr(u + 0.225, w, -0.062)
            verts.push(...p, ...q, ...v, ...q, ...p, ...v, ...v, ...q, ...t, ...q, ...v, ...t)
          }
        }
        const geo = new T.BufferGeometry()
        geo.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
        geo.computeVertexNormals()
        tint(geo, [0x407340, 0x839635, 0x77a845][n]!)
      }
      break
    case 'stone':
      for (let i = 0; i < 6; i++) {
        const a = (i * 2 * PI) / 6
        rock([0.27 * cos(a), 0.092, 0.18 * sin(a)], 0.13 + 0.045 * rnd(), i)
      }
      lump(0x8b9fab, [0, 0.19, 0], [0.195, 0.146, 0.165], [0.9, 0.68, 0.13])
      lump(0xcbd1ce, [0.19, 0.14, 0.13], [0.09, 0.133, 0.074], [0.5, 0.36, -0.4])
      break
    case 'rope':
      for (let i = 0; i < 4; i++)
        hoop(i % 2 ? 0xcc8b3e : rope, [0, 0.045 + 0.065 * i, 0], 0.233, 0.041, 1.28, [
          PI / 2,
          0.09 * i,
          0,
        ])
      for (const z of [-0.054, 0, 0.054])
        hoop(0x375342, [0.292, 0.137, z], 0.139, 0.014, 0.46, [0, 0, 0])
      bar(rope, [-0.2, 0.062, 0.169], [0.09, 0.04, 0.31], 0.034)
      bar(rope, [0.09, 0.04, 0.31], [0.374, 0.04, 0.36], 0.034)
      bar(rust, [0.356, 0.04, 0.36], [0.409, 0.04, 0.37], 0.04)
      break
    case 'scrap':
      box(0x697571, [0, 0.062, 0], [0.76, 0.075, 0.44], [0.02, 0.2, 0.08])
      box(0xeabf98, [0, 0.118, 0], [0.61, 0.036, 0.325], [0.1, -0.31, -0.14])
      for (let i = 0; i < 6; i++)
        box(
          i === 3 ? rust : metal,
          [0.11 * (i - 2.5), 0.16, -0.09],
          [0.074, 0.04, 0.45],
          [0.11, -0.38, 0],
        )
      bar(0x424c4b, [-0.28, 0.22, 0.25], [0.37, 0.191, 0.045], 0.07)
      bar(0xabb9b7, [-0.22, 0.225, 0.22], [0.14, 0.201, 0.11], 0.073)
      hoop(0xcb6632, [-0.18, 0.219, -0.15], 0.124, 0.028)
      break
    case 'fruit':
      for (let n = 0; n < 3; n++) {
        const x = [-0.19, 0.19, 0.01][n]!,
          z = [0.09, 0.094, -0.2][n]!,
          y = n === 2 ? 0.216 : 0.181
        lump([0x947334, 0xc69844, 0x9aac40][n]!, [x, y, z], [0.195, 0.207, 0.172], [0.3, 0.1, n])
        lump(0x5b381c, [x, y + 0.147, z + 0.087], [0.09, 0.05, 0.064], [0.55, 0.2, 0])
        bar(0xb2a041, [x, y + 0.13, z + 0.07], [x + 0.067, y + 0.222, z + 0.138], 0.02)
      }
      break
    case 'crab':
      lump(0xe34721, [0, 0.16, 0], [0.22, 0.126, 0.17])
      lump(0xffab4b, [0, 0.112, 0.045], [0.17, 0.068, 0.148])
      for (const s of [-1, 1]) {
        for (let i = 0; i < 4; i++) {
          const z = 0.065 - i * 0.075
          const knee: P = [s * (0.28 + 0.018 * i), 0.15 - 0.012 * i, z * 1.5]
          bar(0xc03419, [s * 0.13, 0.1, z * 0.63], knee, 0.036, 0.022, 5)
          bar(0xf9782e, knee, [s * (0.4 + 0.016 * i), 0.004, z * 1.9], 0.026, 0.004, 5)
        }
        bar(0x8f331c, [0.074 * s, 0.21, 0.106], [0.086 * s, 0.263, 0.14], 0.021)
        lump(0x171713, [0.086 * s, 0.27, 0.143], [0.03, 0.031, 0.029])
        bar(0xdc391c, [s * 0.16, 0.1, 0.05], [s * 0.26, 0.212, 0.178], 0.049)
        lump(0xfc4919, [s * 0.265, 0.228, 0.202], [0.108, 0.084, 0.08])
        bar(0xff9031, [s * 0.244, 0.246, 0.226], [s * 0.15, 0.292, 0.31], 0.05, 0.008)
        bar(0xffbd68, [s * 0.248, 0.206, 0.229], [s * 0.17, 0.203, 0.33], 0.036, 0.007)
      }
      break
    case 'case':
      box(0xf29d13, [0, 0.138, 0], [0.94, 0.274, 0.62])
      box(dark, [0, 0.276, 0], [0.85, 0.026, 0.532])
      box(0xef9d22, [0, 0.518, -0.42], [0.94, 0.549, 0.127], [-0.36, 0, 0])
      box(dark, [0, 0.54, -0.35], [0.86, 0.462, 0.036], [-0.36, 0, 0])
      for (const s of [-1, 1]) {
        box(dark, [s * 0.337, 0.195, 0.312], [0.089, 0.126, 0.045])
        box(metal, [s * 0.337, 0.216, 0.333], [0.067, 0.058, 0.015])
        box(dark, [s * 0.112, 0.148, 0.36], [0.054, 0.043, 0.124])
      }
      box(dark, [0, 0.148, 0.42], [0.27, 0.055, 0.044])
      box(white, [-0.173, 0.328, 0.04], [0.38, 0.09, 0.29], [0, 0.19, 0])
      for (const i of [0, 1])
        box(0xe04d23, [-0.173, 0.377, 0.04], [0.2, 0.005, 0.058], [0, 0.19 + (i * PI) / 2, 0])
      box(0x4f736b, [0.236, 0.344, 0], [0.246, 0.123, 0.38])
      break
    case 'crate':
      for (let i = 0; i < 5; i++)
        box(i % 2 ? 0x99653c : 0xb3824d, [0, 0.068 + i * 0.133, 0], [1, 0.129, 0.72])
      for (const s of [-1, 1]) {
        box(0x5f5141, [s * 0.367, 0.349, 0], [0.079, 0.693, 0.772])
        box(0x77583c, [0, 0.598, s * 0.377], [1.04, 0.092, 0.075])
        box(0x77583c, [0, 0.074, s * 0.377], [1.04, 0.092, 0.075])
        for (const y of [0.07, 0.6]) box(metal, [0.367 * s, y, 0.419], [0.05, 0.045, 0.008])
        box(0xe8c68b, [0, 0.34, s * 0.364], [0.37, 0.207, 0.012])
        for (let i = 0; i < 3; i++)
          box(0x48382c, [0, 0.3 + 0.043 * i, s * 0.376], [0.16 + 0.06 * i, 0.019, 0.01])
      }
      break
    case 'log':
      box(0xa56535, [0, 0.069, 0], [0.677, 0.14, 0.476], [0, 0.19, 0])
      box(white, [0.018, 0.151, 0.01], [0.54, 0.052, 0.395], [0, 0.19, 0])
      box(0x634022, [0, 0.181, 0], [0.649, 0.027, 0.465], [0, 0.19, 0])
      box(0xdcb554, [-0.19, 0.205, 0.047], [0.124, 0.016, 0.112], [0, 0.93, 0])
      for (const s of [-1, 1]) {
        box(white, [0.19, 0.203 + s * 0.008, 0.045], [0.337, 0.006, 0.49], [0, -0.34 * s, 0])
      }
      for (let i = 0; i < 8; i++)
        box(
          i === 0 ? rust : 0x62665c,
          [0.19 - 0.013 * i, 0.216, -0.08 + 0.036 * i],
          [0.221, 0.003, 0.009],
          [0, -0.34, 0],
        )
      break
    case 'bottle':
      lump(0x466f6b, [0, 0.238, 0], [0.191, 0.276, 0.14])
      bar(metal, [0, 0.39, 0], [0, 0.515, 0], 0.077)
      bar(0xffae2e, [0, 0.51, 0], [0, 0.575, 0], 0.091)
      box(0xd2b772, [0, 0.237, 0], [0.36, 0.113, 0.27])
      hoop(0xc78338, [0.124, 0.429, 0], 0.091, 0.015, 1, [0, 0, 0])
      break
    case 'gauge':
      box(0x6c422c, [0, 0.012, 0], [0.165, 2.264, 0.165])
      for (let j = 0; j < 4; j++) {
        const r = (j * PI) / 2
        const stripe = (x: number, y: number, w: number, h: number, c: number, d: number) => {
          box(c, [x * cos(r) + d * sin(r), y, -x * sin(r) + d * cos(r)], [w, h, 0.012], [0, r, 0])
        }
        stripe(0, 0, 0.152, 1.78, white, 0.086)
        for (let i = -8; i <= 8; i++) {
          stripe(
            i % 2 ? -0.034 : 0,
            i * 0.1,
            i % 2 ? 0.08 : 0.15,
            0.052,
            i >= 6 || i <= -6 ? 0xdc361e : 0x152b35,
            0.094,
          )
        }
      }
      box(0xc33d17, [0, 1.13, 0], [0.196, 0.09, 0.196])
      bar(0xffb633, [0, 1.17, 0], [0, 1.34, 0], 0.065)
      break
    case 'fire':
      for (let i = 0; i < 14; i++) {
        const a = (i * PI) / 7
        rock([0.58 * cos(a), 0.076, 0.58 * sin(a)], 0.148, i)
      }
      for (let i = 0; i < 6; i++) {
        const a = (i * PI) / 3
        wood(
          [0.49 * cos(a), 0.081, 0.49 * sin(a)],
          [0.08 * cos(a), 0.21, 0.08 * sin(a)],
          0.077,
          0x5c3620,
        )
      }
      break
    case 'spring':
      bar(0x359fa7, [0, -0.1, 0], [0, 0.113, 0], 0.79, 0.9, 36)
      for (let i = 0; i < 20; i++) {
        const a = (i * PI) / 10
        rock([0.91 * cos(a), 0.107, 0.91 * sin(a)], 0.2 + 0.055 * rnd(), i)
      }
      for (let i = 0; i < 6; i++) rock([rnd() - 0.5, 0.236 + rnd() * 0.35, -0.938], 0.349, i)
      bar(0x99dee0, [0.013, 0.12, -0.357], [0, 0.565, -0.59], 0.087, 0.055)
      for (const r of [0.11, 0.186, 0.313]) hoop(0xade4de, [0, 0.115, -0.35], r, 0.008, 1.3)
      break
    default:
      throw new Error('Unknown detail kind ' + kind)
  }
  const merged = mergeGeometries(pieces, false)
  merged.computeBoundingSphere()
  return merged
}

export function detail(kind: string): T.Group {
  let geometry = cache.get(kind)
  if (!geometry) {
    geometry = build(kind)
    cache.set(kind, geometry)
  }
  const group = new T.Group()
  group.name = kind
  group.add(new T.Mesh(geometry, surface))
  return group
}
