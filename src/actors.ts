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

const salt = 0xffebc4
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
