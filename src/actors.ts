import face from './face.json'
// Procedural articulated cast. Each rigid joint shares one vertex-coloured draw.
import * as T from 'three'

type XYZ = [number, number, number]
type Ring = [y: number, width: number, depth: number, z?: number, x?: number]
const { cos, sin, min, max, PI } = Math
const V = T.Vector3
const surface = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.86 })
// Local-space grit follows each articulated part, with mip filtering at distance.
const grit = new Uint8Array(128 * 128)
let soil = 8009
for (let i = 0; i < grit.length; i++) {
  soil = (Math.imul(soil, 1664525) + 1013904223) >>> 0
  grit[i] = soil >>> 24
}
const grain = new T.DataTexture(grit, 128, 128, T.RedFormat)
grain.wrapS = grain.wrapT = T.RepeatWrapping
grain.magFilter = T.LinearFilter
grain.minFilter = T.LinearMipmapLinearFilter
grain.generateMipmaps = grain.needsUpdate = true
surface.onBeforeCompile = (shader) => {
  shader.uniforms.soilMap = { value: grain }
  shader.vertexShader =
    'varying vec2 weave;\n' +
    shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
 weave=position.xy+position.z*vec2(.63,.4);`,
    )
  shader.fragmentShader =
    'varying vec2 weave;uniform sampler2D soilMap;\n' +
    shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
 float grit=texture2D(soilMap,weave*1.82).r;
 float grime=texture2D(soilMap,weave*.19).r;
 diffuseColor.rgb*=.86+.39*grit;
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.056,.031,.012),.48*smoothstep(.64,.98,grime+.18*grit));`,
    )
}
function joint(parent: T.Group, x = 0, y = 0, z = 0) {
  const g = new T.Group()
  g.position.set(x, y, z)
  parent.add(g)
  return g
}

// Horizontal contour sections ordered bottom to top.
function contour(rings: Ring[], n: number) {
  const pts: number[] = [],
    idx: number[] = []
  for (let i = 0; i < rings.length; i++) {
    const [y, w, d, z = 0, x = 0] = rings[i]
    for (let j = 0; j < n; j++) {
      const theta = (2 * PI * j) / n
      pts.push(x + w * sin(theta), y, z + d * cos(theta))
      const a = i * n + j,
        b = i * n + ((j + 1) % n)
      if (i > 0) idx.push(a - n, b - n, b, b, a, a - n)
    }
  }
  const end = (rings.length - 1) * n
  for (let j = 2; j < n; j++) idx.push(0, j, j - 1, end, end + j - 1, end + j)
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pts, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

class Batch {
  readonly p: number[] = []
  readonly n: number[] = []
  readonly c: number[] = []
  readonly ix: number[] = []
  add(g: T.BufferGeometry, color: number) {
    const base = this.p.length / 3
    const tint = new T.Color(color)
    const pos = g.getAttribute('position'),
      norm = g.getAttribute('normal')
    for (let i = 0; i < pos.count; i++) {
      this.p.push(pos.getX(i), pos.getY(i), pos.getZ(i))
      const ny = norm.getY(i)
      this.n.push(norm.getX(i), ny, norm.getZ(i))
      const ao = (0.92 + 0.12 * ny) * (0.94 + 0.06 * sin(i * 173.6))
      this.c.push(tint.r * ao, tint.g * ao, tint.b * ao)
    }
    const index = g.index!
    for (let i = 0; i < index.count; i++) this.ix.push(base + index.getX(i))
    g.dispose()
  }
  ball(
    c: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h = w,
    d = w,
    tilt = 0,
    roll = 0,
    n = 10,
  ) {
    this.add(
      new T.SphereGeometry(1, n, Math.max(5, (n * 0.625) | 0))
        .scale(w, h, d)
        .rotateX(tilt)
        .rotateZ(roll)
        .translate(x, y, z),
      c,
    )
  }
  box(c: number, x: number, y: number, z: number, w: number, h: number, d: number, r = 0) {
    this.add(new T.BoxGeometry(w, h, d).rotateZ(r).translate(x, y, z), c)
  }
  form(c: number, rings: Ring[], n = 12) {
    this.add(contour(rings, n), c)
  }
  tube(c: number, r: number, ...pts: XYZ[]) {
    const path = new T.CatmullRomCurve3(pts.map((p) => new V(...p)))
    this.add(new T.TubeGeometry(path, pts.length * 2, r, 6), c)
  }
  attach(parent: T.Group) {
    const g = new T.BufferGeometry()
    g.setIndex(this.ix)
    for (const [name, values] of [
      ['position', this.p],
      ['normal', this.n],
      ['color', this.c],
    ] as const)
      g.setAttribute(name, new T.Float32BufferAttribute(values, 3))
    const m = new T.Mesh(g, surface)
    m.castShadow = true
    parent.add(m)
  }
}

function contact(root: T.Group, w: number, d: number) {
  const g = new T.CircleGeometry(1, 20)
  const a = new Float32Array(g.getAttribute('position').count * 4)
  a[3] = 0.65
  g.setAttribute('color', new T.BufferAttribute(a, 4))
  const m = new T.Mesh(
    g,
    new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }),
  )
  m.scale.set(w, d, 1)
  m.rotation.x = -PI / 2
  m.position.y = 0.024
  root.add(m)
}

const skin = 0xa96848,
  sunSkin = 0xb97954,
  hair = 0x291b16,
  strand = 0x493126
const suit = 0x544d3d,
  inset = 0x595442,
  trim = 0x352f26
const amber = 0xb3894f,
  leather = 0x503526,
  salt = 0xffebc4,
  metal = 0xa2aaa1
const wrap = 0xb7a485,
  signal = 0xb63c20
// MakeHuman hm08 face cropped at the neck. Coordinates in tenths of a millimetre.
function portrait(head: T.Group, player: boolean) {
  const a = new Batch(),
    g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(face[0], 3))
  g.setIndex(face[1])
  g.scale(0.0001, 0.0001, 0.0001)
  g.computeVertexNormals()
  a.add(g, sunSkin)
  const eyes = new Batch(),
    gaze = joint(head, 0, 0.1154, 0.075),
    pony = joint(head, 0, 0.158, -0.092),
    jaw = joint(head, 0, 0.05, 0.103)
  for (let i = 0; i < a.p.length; i += 3) {
    const x = Math.abs(a.p[i]),
      y = a.p[i + 1],
      z = a.p[i + 2]
    const beard = player && y < 0.054 + x * 0.48 && z > 0.01 && (x > 0.026 || y < 0.038 || y > 0.053)
    const lips = x < 0.025 && y > 0.042 && y < 0.054 && z > 0.097
    const socket = Math.exp(-(((x - 0.032) / 0.026) ** 2 + ((y - 0.106) / 0.011) ** 2))
    const stain = (beard ? 0.32 + 0.18 * sin(i * 11) : 1) * (1 - 0.46 * socket)
    for (let j = 0; j < 3; j++) a.c[i + j] *= stain * (lips && j > 0 ? 0.42 : 1)
  }
  for (const s of [-1, 1]) {
    eyes.ball(0xe4d4ba, s * 0.0308, 0, 0, 0.013, 0.012, 0.014, 0, 0, 16)
    eyes.ball(0x4b3020, s * 0.0308, 0, 0.013, 0.0056, 0.0058, 0.002)
    eyes.ball(0x1b1510, s * 0.0308, 0, 0.014, 0.003, 0.003, 0.0015)
    eyes.ball(salt, s * 0.0308 + 0.001, 0.002, 0.015, 0.00095)
    a.tube(hair, 0.0031, [s * 0.013, 0.129, 0.1], [s * 0.034, 0.135, 0.095], [s * 0.054, 0.132, 0.082])
  }
  eyes.attach(gaze)
  a.tube(0x853a28, 0.0016, [0.041, 0.09, 0.093], [0.048, 0.096, 0.09], [0.053, 0.101, 0.086])
  a.ball(hair, 0, 0.163, -0.015, 0.085, 0.092, 0.108, 0, 0, 20)
  a.ball(hair, 0, 0.13, -0.052, 0.079, 0.092, 0.078, 0.22, 0, 16)
  // Uneven tapered locks and loose wisps over ears.
  for (let i = 0; i < 55; i++) {
    const r = i * 2.4,
      side = sin(r),
      front = cos(r),
      back = (1 - front) / 2
    const h = 0.171 - 0.146 * back + 0.019 * cos(i * 8.96)
    const x = 0.084 * side,
      z = 0.105 * front - 0.012
    const w = 0.014 + 0.006 * sin(i * 7)
    a.form(
      [hair, 0x38251a, 0x221915, 0x402b1f][i % 4],
      [
        [h, 0.001, 0.001, z + 0.012 * sin(i), x - 0.021 * cos(i * 3)],
        [h + 0.034, w, w, z, x],
        [0.208 + 0.025 * sin(i * 5), w * 1.3, w * 1.2, z * 0.79, x * 0.85],
        [0.254 + 0.012 * cos(i * 7), 0.003, 0.003, z * 0.33, x * 0.36 + 0.01],
      ],
      6,
    )
  }
  if (!player) {
    a.form(
      signal,
      [
        [0.148, 0.089, 0.115, -0.012],
        [0.167, 0.091, 0.119, -0.012],
        [0.18, 0.089, 0.114, -0.012],
      ],
      24,
    )
    const p = new Batch()
    p.ball(hair, 0, 0.014, -0.05, 0.062, 0.064, 0.064)
    for (let i = 0; i < 12; i++)
      p.form(
        i % 3 ? hair : strand,
        [
          [-0.211 + 0.025 * sin(i * 7), 0.001, 0.002, -0.11, 0.035 * sin(i)],
          [-0.068, 0.019, 0.023, -0.085 + 0.023 * cos(i), 0.037 * sin(i)],
          [0.014, 0.015, 0.014, -0.05, 0.026 * sin(i)],
        ],
        7,
      )
    p.attach(pony)
  }
  a.attach(head)
  return { gaze, jaw, pony }
}
function sleeve(arm: T.Group, elbow: T.Group, s: number, teal: number) {
  const a = new Batch()
  a.form(teal, [
    [-0.19, 0.045, 0.048],
    [-0.13, 0.05, 0.05],
    [-0.042, 0.061, 0.06],
    [0.009, 0.059, 0.058],
    [0.048, 0.034, 0.033],
    [0.054, 0.012, 0.013],
  ])
  a.form(trim, [
    [-0.172, 0.048, 0.051],
    [-0.145, 0.053, 0.054],
  ])
  a.form(amber, [
    [-0.16, 0.05, 0.052],
    [-0.153, 0.052, 0.054],
  ])
  a.form(skin, [
    [-0.304, 0.034, 0.034],
    [-0.255, 0.036, 0.036],
    [-0.212, 0.044, 0.044],
    [-0.165, 0.043, 0.046],
  ])
  a.ball(skin, 0, -0.293, 0, 0.035, 0.038, 0.034)
  for (let i = 0; i < 12; i++) {
    const r = (i * PI) / 6
    a.form(
      teal,
      [
        [-0.198 - 0.024 * sin(i * 7), 0.002, 0.003, 0.046 * cos(r), 0.046 * sin(r)],
        [-0.174, 0.015, 0.014, 0.04 * cos(r), 0.04 * sin(r)],
      ],
      5,
    )
  }
  a.attach(arm)
  const b = new Batch()
  b.form(sunSkin, [
    [-0.25, 0.025, 0.028],
    [-0.167, 0.029, 0.033],
    [-0.073, 0.043, 0.044],
    [-0.037, 0.043, 0.044],
    [0.002, 0.033, 0.034],
  ])
  b.form(trim, [
    [-0.235, 0.029, 0.034],
    [-0.201, 0.033, 0.037],
  ])
  if (s === -1) {
    b.box(metal, s * 0.029, -0.219, 0, 0.018, 0.042, 0.044)
    b.box(teal, s * 0.04, -0.219, 0, 0.006, 0.033, 0.035)
  } else
    b.form(amber, [
      [-0.21, 0.032, 0.038],
      [-0.202, 0.034, 0.038],
    ])
  b.ball(sunSkin, 0, -0.27, 0, 0.028, 0.047, 0.043)
  b.ball(skin, -s * 0.014, -0.268, 0.035, 0.015, 0.036, 0.015, -0.53, s * 0.2)
  for (let i = 0; i < 4; i++)
    b.ball(
      sunSkin,
      -s * 0.002,
      -0.314 + i * i * 0.001,
      0.029 - i * 0.019,
      0.012,
      0.038,
      0.011,
      0.12,
      -s * 0.29,
    )
  if (s === 1)
    for (let i = 0; i < 6; i++) {
      const r = 0.0465 - i * 0.0017
      b.add(
        new T.CylinderGeometry(r, r + 0.001, 0.027, 12)
          .rotateZ(0.12 * cos(i))
          .translate(0, -0.065 - i * 0.017, 0),
        i === 2 ? 0x8e5d44 : wrap,
      )
    }
  b.attach(elbow)
}
function trouser(hip: T.Group, knee: T.Group, s: number) {
  const upper = new Batch()
  upper.form(suit, [
    [-0.424, 0.053, 0.055],
    [-0.335, 0.058, 0.064],
    [-0.21, 0.079, 0.082],
    [-0.084, 0.091, 0.099],
    [0, 0.084, 0.096],
    [0.054, 0.055, 0.064],
  ])
  upper.form(trim, [
    [-0.235, 0.079, 0.086],
    [-0.2, 0.082, 0.087],
  ])
  upper.ball(inset, 0.074 * s, -0.145, 0, 0.017, 0.093, 0.07)
  upper.box(trim, 0.078 * s, -0.195, 0, 0.031, 0.123, 0.115)
  upper.box(inset, 0.089 * s, -0.177, 0, 0.026, 0.036, 0.117)
  upper.box(amber, 0.106 * s, -0.177, 0, 0.005, 0.012, 0.043)
  upper.ball(suit, 0, -0.416, 0, 0.054, 0.055, 0.056)
  upper.attach(hip)
  const lower = new Batch()
  lower.form(inset, [
    [-0.355, 0.032, 0.039],
    [-0.228, 0.041, 0.051, -0.008],
    [-0.134, 0.056, 0.067, -0.011],
    [-0.076, 0.053, 0.066, -0.009],
    [0.002, 0.05, 0.051],
  ])
  lower.ball(trim, 0, -0.028, 0.042, 0.044, 0.064, 0.022)
  lower.form(leather, [
    [-0.402, 0.049, 0.061],
    [-0.28, 0.051, 0.053],
    [-0.246, 0.055, 0.062],
  ])
  lower.form(trim, [
    [-0.281, 0.055, 0.06],
    [-0.255, 0.056, 0.063],
  ])
  lower.ball(leather, 0, -0.392, 0.052, 0.058, 0.054, 0.119)
  lower.ball(trim, 0, -0.426, 0.053, 0.064, 0.022, 0.13)
  lower.ball(trim, 0, -0.397, 0.132, 0.054, 0.032, 0.049)
  for (let k = 0; k < 4; k++)
    lower.box(amber, 0, -0.307 - k * 0.016, 0.061 + k * 0.009, 0.049, 0.006, 0.008)
  for (let i = 0; i < 4; i++)
    lower.form(i % 2 ? suit : inset, [
      [-0.202 + i * 0.021, 0.049 + i * 0.003, 0.056 + i * 0.003, -0.011],
      [-0.19 + i * 0.021, 0.054 + i * 0.003, 0.058 + i * 0.003, -0.011],
    ])
  lower.attach(knee)
}

export function niaModel(player = false) {
  const root = new T.Group(),
    hips = joint(root, 0, 0.865, 0),
    chest = joint(hips, 0, 0.065),
    head = joint(chest, 0, 0.536, 0.019)
  contact(root, 0.39, 0.29)
  const a = new Batch()
  a.form(suit, [
    [-0.069, 0.119, 0.089],
    [-0.014, 0.17, 0.111],
    [0.04, 0.159, 0.104],
    [0.1, 0.126, 0.091],
  ])
  a.attach(hips)
  const shirt = player ? 0x8d814e : 0x386a60
  const b = new Batch()
  b.form(
    shirt,
    [
      [-0.026, 0.168, 0.111],
      [0.005, 0.177, 0.12],
      [0.023, 0.166, 0.108],
      [0.06, 0.163, 0.111],
      [0.104, 0.15, 0.101],
      [0.12, 0.158, 0.102],
      [0.144, 0.151, 0.097],
      [0.235, 0.163, 0.117],
      [0.31, 0.188, 0.133],
      [0.36, 0.194, 0.112],
      [0.398, 0.2, 0.092],
      [0.444, 0.12, 0.078],
      [0.46, 0.056, 0.06],
    ],
    20,
  )
  b.form(
    skin,
    [
      [0.415, 0.076, 0.063],
      [0.49, 0.053, 0.056],
      [0.582, 0.049, 0.06],
    ],
    16,
  )
  b.form(
    leather,
    [
      [0.014, 0.175, 0.122],
      [0.051, 0.172, 0.119],
    ],
    20,
  )
  b.box(metal, 0, 0.035, 0.123, 0.061, 0.031, 0.009)
  for (const s of [-1, 1]) {
    b.box(shirt, 0.071 * s, 0.283, 0.121, 0.082, 0.099, 0.021)
    b.box(0x635e43, 0.071 * s, 0.312, 0.135, 0.085, 0.028, 0.009)
    b.ball(amber, 0.071 * s, 0.308, 0.142, 0.006)
    b.tube(
      trim,
      0.02,
      [s * 0.128, 0.076, -0.087],
      [s * 0.159, 0.177, 0.032],
      [s * 0.116, 0.29, 0.122],
      [s * 0.139, 0.418, 0.072],
      [s * 0.127, 0.43, -0.07],
      [s * 0.108, 0.353, -0.172],
    )
    b.box(leather, s * 0.128, 0.311, 0.132, 0.04, 0.054, 0.014)
    b.box(metal, s * 0.128, 0.327, 0.144, 0.041, 0.012, 0.008)
  }
  for (let i = 0; i < 6; i++)
    b.ball(0x494432, 0, 0.123 + i * 0.05, 0.105 + 0.028 * sin(i * 0.59), 0.006)
  // Torn signal cloth around the collar, knot and frayed tails.
  b.form(
    player ? signal : 0x6c4a32,
    [
      [0.394, 0.081, 0.096, 0.021],
      [0.434, 0.107, 0.103],
      [0.449, 0.099, 0.105],
      [0.467, 0.09, 0.089],
      [0.491, 0.079, 0.08],
    ],
    18,
  )
  b.ball(signal, 0.078, 0.438, -0.078, 0.036, 0.033, 0.044)
  for (let i = 0; i < 4; i++)
    b.form(
      i % 2 ? signal : 0x8f2916,
      [
        [0.213 + i * 0.032, 0.004, 0.004, -0.258, 0.16 + i * 0.016],
        [0.345, 0.022, 0.009, -0.231, 0.153 + i * 0.017],
        [0.46, 0.018, 0.013, -0.077, 0.082],
      ],
      6,
    )
  // Waxed canvas pack, rear pouch, salvaged webbing, rolled rain sheet.
  const canvas = player ? 0x937043 : 0x7a5840
  b.form(
    canvas,
    [
      [0.058, 0.096, 0.065, -0.148],
      [0.086, 0.149, 0.101, -0.163],
      [0.133, 0.154, 0.099, -0.163],
      [0.226, 0.144, 0.094, -0.158],
      [0.314, 0.153, 0.092, -0.16],
      [0.363, 0.112, 0.077, -0.163],
    ],
    14,
  )
  b.box(0x674729, 0, 0.157, -0.252, 0.212, 0.133, 0.047)
  b.box(canvas, 0, 0.186, -0.281, 0.212, 0.056, 0.012)
  b.ball(0xa18350, 0, 0.294, -0.239, 0.15, 0.069, 0.034, 0, 0, 14)
  b.box(wrap, -0.018, 0.288, -0.273, 0.056, 0.033, 0.006, 0.16)
  for (let j = 0; j < 6; j++)
    b.box(leather, -0.038 + j * 0.008, 0.289, -0.277, 0.003, 0.019, 0.002, 0.19)
  const roll = (x: number, r: number, len: number, c: number) =>
    b.add(new T.CylinderGeometry(r, r, len, 16).rotateZ(PI / 2).translate(x, 0.386, -0.189), c)
  roll(0, 0.071, 0.411, 0x54604a)
  for (const s of [-1, 1]) {
    roll(0.207 * s, 0.057, 0.008, 0x313d30)
    roll(0.212 * s, 0.048, 0.006, 0x747357)
    roll(0.216 * s, 0.029, 0.006, 0x414638)
    roll(0.133 * s, 0.074, 0.029, leather)
    b.tube(
      leather,
      0.013,
      [s * 0.13, 0.372, -0.254],
      [s * 0.093, 0.299, -0.271],
      [s * 0.076, 0.146, -0.286],
      [s * 0.089, 0.079, -0.24],
    )
    for (const h of [0.159, 0.262]) {
      b.box(amber, s * 0.08, h, -0.289, 0.038, 0.025, 0.01)
      b.box(trim, s * 0.08, h, -0.295, 0.021, 0.012, 0.005)
    }
  }
  b.form(metal, [
    [0.055, 0.038, 0.039, -0.156, -0.168],
    [0.178, 0.041, 0.042, -0.156, -0.168],
    [0.201, 0.024, 0.025, -0.156, -0.168],
  ])
  b.ball(trim, -0.168, 0.203, -0.156, 0.024, 0.02, 0.025)
  b.ball(0x515644, -0.168, 0.127, -0.156, 0.046, 0.061, 0.048)
  b.attach(chest)
  const { gaze, jaw, pony } = portrait(head, player)
  if (player) root.scale.set(1.1, 1.044, 1.06)
  const limbs = [-1, 1].map((s) => {
    const arm = joint(chest, s * 0.193, 0.39, 0),
      elbow = joint(arm, 0, -0.293, 0)
    const hip = joint(hips, s * 0.082, 0, 0),
      knee = joint(hip, 0, -0.417, 0)
    trouser(hip, knee, s)
    sleeve(arm, elbow, s, shirt)
    return { arm, elbow, hip, knee, s }
  })
  let phase = 0,
    last = 0,
    crouch = 0,
    work = 0,
    focus = 0,
    pace = 0
  function animate(t: number, speed: number, act: string) {
    const dt = max(0, min(0.1, t - last)),
      lerp = 1 - Math.exp(-dt * 9)
    last = t
    pace += (min(1, speed * 0.58) - pace) * lerp
    phase += dt * (3 + min(4, speed) * 2.55)
    crouch += ((act === 'sit' ? 1 : 0) - crouch) * (dt === 0.1 ? 1 : lerp)
    work += ((act === 'work' ? 1 : 0) - work) * lerp
    focus += ((act === 'talk' || act === 'warn' ? 1 : 0) - focus) * lerp
    const talk = act === 'talk',
      warn = act === 'warn',
      swing = sin(phase) * pace
    let reach = 0.12
    hips.rotation.y = -0.128 * swing
    chest.rotation.set(
      0.096 + 0.012 * cos(t * 3) + 0.139 * pace + 0.18 * crouch + 0.62 * work,
      0.248 * swing + 0.04 * sin(t * 1.7),
      0.024 * swing,
    )
    head.rotation.set(
      -0.1 - 0.124 * pace + 0.15 * work + 0.041 * sin(t * 2.17) + focus * 0.04 * sin(t * 6.6),
      -0.122 * swing + (1 - focus) * (0.195 * sin(0.94 * t) + 0.134 * sin(0.33 * t)),
      -0.053 * sin(t * 1.5),
    )
    pony.rotation.x = 0.12 + 0.32 * pace * cos(phase * 2) + 0.05 * sin(t * 2.3)
    gaze.scale.y = 0.075 + 0.925 * min(1, Math.abs(sin(t * 0.94 + 0.74 * sin(t * 0.34))) * 16)
    jaw.scale.y = talk ? 1 + 1.22 * Math.abs(sin(t * 14) * sin(t * 5.5)) : 1
    for (const { arm, elbow, hip, knee, s } of limbs) {
      const lift = max(0, s * cos(phase)) * pace
      hip.rotation.x = -s * swing * 0.515 - lift * 0.41 - 2.24 * crouch - 0.565 * work
      hip.rotation.z = 0.032 * s + s * 0.32 * crouch
      knee.rotation.x = 0.087 + 0.82 * lift + 1.99 * crouch + 0.17 * pace + 1.13 * work
      // Plant the lower of the two soles on the ground, including toe roll.
      const shank = hip.rotation.x + knee.rotation.x
      const extension = 0.417 * cos(hip.rotation.x) + 0.444 * cos(shank) + max(0, 0.17 * sin(shank))
      reach = max(reach, extension * cos(hip.rotation.z))
      arm.rotation.set(
        0.154 +
          s * swing * 0.52 -
          0.48 * crouch -
          0.815 * work -
          (s === 1 ? focus * (warn ? 1.48 : 0.42) : 0),
        0,
        s * (0.154 + focus * 0.071 + 0.039 * sin(t * 2.1)),
      )
      elbow.rotation.x =
        -0.29 -
        0.36 * pace -
        0.44 * crouch -
        work * (0.32 + 0.31 * sin(t * 4 + s)) -
        (s === 1 ? focus * (warn ? 0.43 : 0.73 + 0.32 * sin(t * 5)) : 0)
    }
    hips.position.y = reach + 0.015 * pace
  }
  animate(0, 0, 'idle')
  return { root, animate, wrist: limbs[0].elbow }
}

export function boar() {
  const root = new T.Group(),
    body = joint(root, 0, 0.574),
    head = joint(body, 0, 0.051, 0.381)
  const bark = 0x47302b,
    black = 0x241e22,
    umber = 0x79513c,
    muzzle = 0xae6d57
  contact(root, 0.51, 0.987)
  const a = new Batch()
  a.ball(bark, 0, 0.038, 0.002, 0.284, 0.322, 0.601, -0.134, 0, 16)
  a.ball(0x53392c, 0, 0.104, 0.194, 0.281, 0.344, 0.387, -0.18, 0, 14)
  a.ball(black, 0, 0.085, -0.09, 0.226, 0.245, 0.423)
  a.tube(
    bark,
    0.02,
    [0, 0.143, -0.509],
    [0.044, 0.252, -0.593],
    [0.082, 0.227, -0.648],
    [0.063, 0.148, -0.659],
  )
  a.ball(black, 0.055, 0.126, -0.661, 0.026, 0.063, 0.024, 0.24)
  // Bristled ridge and wedge-shaped summer coat
  for (let j = 0; j < 18; j++) {
    const z = -0.477 + j * 0.052
    const y = 0.026 + 0.343 * Math.sqrt(1 - (z / 0.686) ** 2) + 0.16 * z
    const radius = 0.016 + 0.043 * (1 + z)
    a.ball(j % 3 ? black : bark, 0, y, z, radius, 0.105 + 0.115 * z, radius, -0.62, 0, 6)
  }
  for (const s of [-1, 1]) {
    for (let j = 0; j < 12; j++) {
      const z = -0.39 + j * 0.064
      a.ball(
        j % 2 ? 0x604238 : bark,
        s * 0.249 * Math.sqrt(1 - (z / 0.569) ** 2),
        0.104 + 0.16 * z,
        z,
        0.039,
        0.108,
        0.028,
        -0.65,
        -s * 0.06,
        6,
      )
    }
  }
  a.attach(body)
  const h = new Batch()
  h.ball(0x50362d, 0, -0.02, 0.12, 0.222, 0.228, 0.241, 0.28, 0, 14)
  h.ball(bark, 0, -0.157, 0.234, 0.153, 0.123, 0.256, 0.574, 0, 14)
  h.ball(umber, 0, -0.091, 0.24, 0.136, 0.126, 0.247, 0.79)
  h.ball(black, 0, -0.261, 0.407, 0.109, 0.085, 0.073, 0.49)
  h.ball(muzzle, 0, -0.256, 0.435, 0.106, 0.072, 0.062, 0.456)
  for (const s of [-1, 1]) {
    h.ball(bark, s * 0.15, 0.158, 0.094, 0.071, 0.164, 0.046, -0.353, -s * 0.564)
    h.ball(0xa06955, s * 0.156, 0.172, 0.13, 0.05, 0.092, 0.021, -0.16, -s * 0.56)
    h.ball(black, s * 0.146, 0.002, 0.268, 0.056, 0.047, 0.031, 0, s * 0.2)
    h.ball(0xf0a450, s * 0.146, 0.004, 0.285, 0.031, 0.027, 0.022)
    h.ball(0x110d0b, s * 0.14, 0.006, 0.296, 0.023, 0.022, 0.019)
    h.ball(salt, s * 0.134, 0.016, 0.312, 0.0065)
    h.ball(umber, s * 0.141, 0.055, 0.262, 0.079, 0.035, 0.033, 0.18, s * 0.375)
    h.ball(0x2b1919, s * 0.046, -0.254, 0.488, 0.021, 0.027, 0.014, 0.29, -s * 0.146)
    h.ball(black, s * 0.124, -0.202, 0.321, 0.044, 0.042, 0.059)
    h.form(
      0xe8ce9d,
      [
        [-0.222, 0.018, 0.026, 0.33, s * 0.11],
        [-0.175, 0.034, 0.035, 0.352, s * 0.154],
        [-0.133, 0.027, 0.027, 0.367, s * 0.178],
        [-0.072, 0.012, 0.012, 0.389, s * 0.182],
        [-0.049, 0.001, 0.001, 0.395, s * 0.173],
      ],
      8,
    )
  }
  h.attach(head)
  const legs = [-1, 1].flatMap((s) =>
    [-1, 1].map((side) => {
      const leg = joint(body, 0.159 * s, 0.024, side * 0.326),
        lower = joint(leg, 0, -0.313, -side * 0.038)
      const thigh = new Batch()
      thigh.ball(bark, 0, -0.045, 0, 0.123, 0.229, 0.169, 0.169 * side)
      thigh.ball(0x3c2722, 0, -0.221, -side * 0.022, 0.081, 0.172, 0.094, 0.146 * side)
      thigh.attach(leg)
      const calf = new Batch()
      calf.form(bark, [
        [-0.245, 0.038, 0.041],
        [-0.167, 0.042, 0.043],
        [-0.114, 0.052, 0.052],
        [0.005, 0.063, 0.061],
        [0.041, 0.043, 0.042],
      ])
      for (const e of [-1, 1])
        calf.ball(black, e * 0.024, -0.245, 0.024, 0.036, 0.042, 0.082, -0.06, 0, 7)
      calf.attach(lower)
      return { s, side, leg, lower }
    }),
  )
  let last = 0,
    phase = 0,
    threat = 0,
    fall = 0,
    pace = 0
  function animate(t: number, speed: number, act: string) {
    const dt = max(0, min(0.1, t - last)),
      k = 1 - Math.exp(-dt * 10)
    last = t
    const dead = act === 'dead'
    fall += ((dead ? 1 : 0) - fall) * k
    pace += (min(1, speed * 0.66) - pace) * k
    threat += ((act === 'warn' ? 1 : 0) - threat) * k
    if (dead) pace = 0
    phase += dt * (2.9 + min(10, speed) * 2.4)
    const stamp = threat * max(0, -cos(t * 10))
    body.position.y =
      0.574 +
      (0.038 * pace * sin(2 * phase) - 0.021 * threat + 0.008 * cos(4 * t)) * (1 - fall) -
      0.287 * fall
    body.rotation.z = fall * 1.59
    body.rotation.x = 0.032 * pace * cos(phase) + 0.094 * threat
    head.rotation.x =
      0.09 +
      0.114 * cos(3.22 * t) * (1 - pace) +
      0.081 * pace * sin(phase * 2) +
      threat * (-0.28 + 0.225 * sin(10 * t))
    head.rotation.y = 0.073 * sin(t * 4) + threat * 0.166 * sin(13 * t)
    for (const { s, side, leg, lower } of legs) {
      const beat = phase + (side === 1 ? 0.49 : 0)
      const raise =
        (s === -1 && side === 1 ? stamp * 0.47 : 0) + max(0, cos(beat) * s * side) * 0.76 * pace
      leg.rotation.x = sin(beat) * 0.64 * pace * s * side - raise * 0.55
      lower.rotation.x = raise
    }
  }
  animate(0, 0, 'idle')
  return { root, animate }
}
