import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

type Pt = [number, number, number]
const { sin, cos, PI } = Math
const V = T.Vector3

// A first-person prop rig in camera space. Origin is the centre of the fist.
export function hands(camera: T.PerspectiveCamera, tool: T.Group) {
  const rig = new T.Group(),
    forearm = new T.Group()
  camera.add(rig, forearm)
  const skin = 0xbf7450,
    fingers = 0xd98b62,
    nails = 0xefac88,
    binding = 0xae7243,
    dark = 0x482619
  const parts: T.BufferGeometry[] = []
  function add(g: T.BufferGeometry, color: number) {
    const tint = new T.Color(color)
    const geo = g.index ? g.toNonIndexed() : g
    if (geo !== g) g.dispose()
    geo.deleteAttribute('uv')
    const normals = geo.getAttribute('normal')
    const colors = new Float32Array(normals.count * 3)
    for (let i = 0; i < normals.count; i++) {
      const ao = 0.87 + 0.11 * normals.getY(i)
      colors[i * 3] = tint.r * ao
      colors[i * 3 + 1] = tint.g * ao
      colors[i * 3 + 2] = tint.b * ao
    }
    geo.setAttribute('color', new T.BufferAttribute(colors, 3))
    parts.push(geo)
  }
  function egg(color: number, centre: Pt, radii: Pt, axis: Pt = [0, 1, 0]) {
    const q = new T.Quaternion().setFromUnitVectors(new V(0, 1, 0), new V(...axis).normalize())
    add(
      new T.SphereGeometry(1, 12, 8)
        .scale(...radii)
        .applyQuaternion(q)
        .translate(...centre),
      color,
    )
  }
  function stem(color: number, a: Pt, b: Pt, r0: number, r1 = r0, n = 12) {
    const v = new V(...a),
      w = new V(...b)
    const q = new T.Quaternion().setFromUnitVectors(new V(0, 1, 0), w.clone().sub(v).normalize())
    add(
      new T.CylinderGeometry(r1, r0, v.distanceTo(w), n)
        .applyQuaternion(q)
        .translate(...v.lerp(w, 0.5).toArray()),
      color,
    )
  }
  function cord(color: number, r: number, pts: Pt[], steps = pts.length * 2) {
    const spline = new T.CatmullRomCurve3(pts.map((p) => new V(...p)))
    add(new T.TubeGeometry(spline, steps, r, 6), color)
  }
  function coil(
    from: number,
    to: number,
    n: number,
    w: number,
    d: number,
    r: number,
    c: number,
    x = 0,
  ) {
    const pts: Pt[] = []
    for (let j = 0; j <= n * 10; j++) {
      const a = (j / 10) * 2 * PI
      pts.push([x + w * sin(a), from + ((to - from) * j) / (n * 10), d * cos(a)])
    }
    cord(c, r, pts, pts.length)
  }
  const material = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.91 })
  function attach(parent: T.Group) {
    const merged = mergeGeometries(parts)
    const mesh = new T.Mesh(merged, material)
    mesh.renderOrder = 12
    parent.add(mesh)
    for (const g of parts) g.dispose()
    parts.length = 0
  }

  // Wood with streaks and a teal salvage cord.
  stem(0x7d482d, [0, -0.183, 0], [0, 0.1, 0], 0.017, 0.015)
  stem(0x945634, [0, 0.09, 0], [0.004, 0.289, 0], 0.0149, 0.018)
  stem(0x885338, [0.004, 0.286, 0], [0.005, 0.442, 0], 0.018, 0.023)
  stem(0xc47c42, [0.005, 0.443, 0], [0.005, 0.449, 0], 0.023, 0.019)
  stem(0xbf8047, [0, -0.195, 0], [0, -0.179, 0], 0.022, 0.018)
  for (let i = 0; i < 9; i++) {
    const a = i * 1.7
    cord(i % 2 ? 0xb97240 : 0x633722, 0.00088, [
      [sin(a) * 0.015, 0.071, cos(a) * 0.015],
      [sin(a) * 0.0153 + 0.001, 0.134, cos(a) * 0.0153],
      [sin(a - 0.11) * 0.0166 + 0.002, 0.215, cos(a - 0.11) * 0.0166],
      [sin(a) * 0.017 + 0.004, 0.242, cos(a) * 0.017],
    ])
  }
  stem(dark, [0, -0.118, 0], [0, 0.092, 0], 0.018, 0.017)
  coil(-0.116, -0.05, 8, 0.018, 0.018, 0.0044, binding)
  coil(0.044, 0.094, 6, 0.018, 0.018, 0.0044, binding)
  coil(0.093, 0.109, 3, 0.016, 0.016, 0.003, 0x17847c)
  coil(-0.124, -0.111, 2, 0.018, 0.018, 0.003, 0x17847c)
  coil(0.268, 0.306, 5, 0.018, 0.019, 0.0044, 0xbd8851)
  // Chunky chipped flint, with two offset bevels and differently shaded facets.
  const edge: Pt[] = [
    [-0.174, 0.39, 0],
    [-0.125, 0.397, 0],
    [-0.081, 0.407, 0],
    [-0.047, 0.402, 0],
    [0.037, 0.39, 0],
    [0.067, 0.374, 0],
    [0.059, 0.328, 0],
    [0.02, 0.319, 0],
    [-0.055, 0.312, 0],
    [-0.096, 0.292, 0],
    [-0.125, 0.265, 0],
    [-0.155, 0.294, 0],
    [-0.177, 0.33, 0],
    [-0.174, 0.351, 0],
  ]
  const facets = [0x434752, 0x545960, 0x37414c, 0x414954, 0x617180, 0x4f5963]
  function face(c: number, a: Pt, b: Pt, d: Pt, s: number) {
    const g = new T.BufferGeometry()
    g.setAttribute(
      'position',
      new T.Float32BufferAttribute(s === 1 ? [...a, ...d, ...b] : [...a, ...b, ...d], 3),
    )
    g.computeVertexNormals()
    add(g, c)
  }
  for (const s of [-1, 1]) {
    const bevel = edge.map(([x, y], i): Pt => [
      0.758 * x - 0.011,
      0.7 * y + 0.103,
      s * (0.017 + 0.008 * sin(i * 4) + 0.007 * cos(i)),
    ])
    for (let i = 0; i < edge.length; i++) {
      const j = (i + 1) % edge.length
      face(i > 9 ? 0x9aa3a3 : 0x606976, edge[i], edge[j], bevel[i], s)
      face(i > 9 ? 0x788893 : facets[(3 * i + 2) % 6], edge[j], bevel[j], bevel[i], s)
      face(facets[i % 6], bevel[i], bevel[j], [-0.056, 0.356, 0.042 * s], s)
    }
  }
  for (let n = 0; n < 5; n++) {
    const dx = (n - 2) * 0.009
    cord(n % 2 ? binding : 0xc38f57, 0.0054, [
      [dx - 0.019, 0.291, -0.012],
      [dx - 0.025, 0.348, -0.047],
      [dx - 0.019, 0.398, -0.034],
      [dx, 0.421, -0.019],
      [dx, 0.423, 0.014],
      [dx - 0.02, 0.39, 0.042],
      [dx - 0.029, 0.343, 0.047],
      [dx - 0.013, 0.306, 0.031],
      [dx, 0.287, 0.016],
    ])
    cord(n % 2 ? 0x774029 : 0x865331, 0.0053, [
      [dx + 0.01, 0.412, -0.008],
      [dx + 0.013, 0.422, 0.015],
      [dx + 0.02, 0.4, 0.029],
      [dx + 0.021, 0.347, 0.037],
      [dx + 0.018, 0.304, 0.022],
      [dx, 0.28, 0.013],
    ])
  }
  coil(0.413, 0.434, 3, 0.022, 0.022, 0.004, 0x88552b, 0.004)
  cord(0xb38250, 0.003, [
    [0.007, 0.416, 0.02],
    [0.038, 0.409, 0.032],
    [0.052, 0.369, 0.051],
    [0.064, 0.34, 0.048],
  ])

  const propMesh = new T.Mesh(mergeGeometries(parts), material)
  propMesh.castShadow = true
  tool.add(propMesh)
  // Hand wraps from the far side of the grip. Two layers of knuckles.
  egg(skin, [0.028, 0.003, 0.006], [0.034, 0.06, 0.038], [0.09, 1, -0.12])
  egg(skin, [0.02, -0.009, 0.032], [0.037, 0.044, 0.046], [0.13, 0.26, -1])
  egg(fingers, [0.017, 0.024, 0.033], [0.034, 0.038, 0.025], [0.33, 0.95, 0.2])
  for (let i = 0; i < 4; i++) {
    const y = 0.041 - 0.022 * i,
      r = 0.0128 - 0.00068 * i,
      x = -0.024 + 0.00075 * i * i
    const a: Pt = [0.032, y - 0.004, -0.012],
      b: Pt = [-0.003, y, -0.032],
      c: Pt = [x, y + 0.001, -0.012],
      d: Pt = [x + 0.006, y, 0.013]
    stem(skin, a, b, r * 1.12, r)
    egg(fingers, b, [r, r, r])
    stem(fingers, b, c, r, r * 0.98)
    egg(fingers, c, [r, r, r])
    stem(fingers, c, d, r, r * 0.96)
    egg(fingers, d, [r * 0.96, r * 0.96, r * 0.96])
    egg(nails, [d[0] - 0.004, y + 0.001, d[2] + r * 0.85], [0.006, 0.007, 0.002], [-0.07, 1, -0.09])
  }
  egg(fingers, [-0.007, 0.037, 0.033], [0.016, 0.037, 0.017], [0.9, -0.38, 0.17])
  egg(fingers, [-0.034, 0.043, 0.012], [0.015, 0.031, 0.016], [0.43, -0.04, 0.96])
  egg(nails, [-0.044, 0.05, 0.007], [0.0035, 0.009, 0.012], [0.36, 0.99, 0])
  attach(rig)

  // Separate forearm follows the wrist during an animation.
  stem(skin, [0, 0, 0], [0, 0.26, 0], 0.033, 0.05)
  egg(skin, [0, 0.019, 0], [0.034, 0.055, 0.035])
  stem(0x786e42, [0, 0.112, 0], [0, 0.45, 0], 0.053, 0.085)
  stem(0x998d60, [0, 0.104, 0], [0, 0.16, 0], 0.055, 0.064)
  stem(0x55482c, [0, 0.15, 0], [0, 0.174, 0], 0.061, 0.059)
  stem(0xac966f, [0, 0.052, 0], [0, 0.081, 0], 0.04, 0.044)
  coil(0.064, 0.078, 2, 0.042, 0.042, 0.004, 0xd2c29e)
  coil(0.05, 0.059, 2, 0.042, 0.042, 0.0038, 0x906049)
  attach(forearm)

  const wrist = new V(),
    elbow = new V(),
    up = new V(0, 1, 0)
  return (time: number, moving: boolean, swing: number, equipped: boolean) => {
    rig.visible = forearm.visible = equipped
    if (!equipped) return
    const u = 1 - Math.max(0, Math.min(1, swing / 0.55))
    const lift = sin(PI * Math.min(1, u / 0.35))
    const arc = sin(PI * Math.min(1, Math.max(0, (u - 0.22) / 0.78))) ** 2
    const across = sin(PI * Math.min(1, Math.max(0, (u - 0.08) / 0.84))) ** 2
    const breath = sin(time * 2.05),
      stride = moving ? sin(time * 8.7) : 0
    const aspect = Math.min(1, camera.aspect / 1.5)
    rig.position.set(
      (0.314 + 0.009 * stride + 0.065 * lift - 0.215 * across) * aspect,
      -0.173 + 0.006 * breath + 0.012 * stride * stride + 0.051 * lift + 0.039 * arc,
      -0.456 + 0.024 * lift - 0.116 * arc,
    )
    rig.rotation.set(
      -0.51 + 0.017 * breath + 0.044 * stride + 0.37 * lift - 0.925 * arc,
      -0.65 - 0.16 * lift + 0.47 * arc,
      0.088 + 0.084 * lift + 0.54 * across,
      'YXZ',
    )
    wrist.set(0.023, -0.013, 0.049).applyQuaternion(rig.quaternion).add(rig.position)
    elbow.set(0.358 * aspect - 0.078 * arc, -0.436, 0.004)
    forearm.position.copy(wrist)
    forearm.quaternion.setFromUnitVectors(up, elbow.sub(wrist).normalize())
  }
}
