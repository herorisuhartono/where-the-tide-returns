import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

type P = [number, number, number]
const V = T.Vector3,
  PI = Math.PI,
  tau = 2 * PI
const steel = 0x6b777a,
  gunmetal = 0x33383b,
  soot = 0x242228,
  ash = 0x4c3d36,
  white = 0xe9e4d3,
  orange = 0xe65319,
  amber = 0xffac36,
  teal = 0x164755,
  cord = 0xc5a36a
const paint = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.79, side: T.DoubleSide })
// All component parts use the same weathered material and are batched per object.
paint.onBeforeCompile = (shader) => {
  shader.vertexShader =
    'varying vec3 vWeather;\n' +
    shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\n vWeather = position;',
    )
  shader.fragmentShader =
    `
 varying vec3 vWeather;
 float speckle(vec3 p){
   p=fract(p*vec3(.1031,.11369,.13787));
   p+=dot(p,p.yzx+19.19);
   return fract((p.x+p.y)*p.z);
 }
 float grunge(vec3 p){
   vec3 b=floor(p),f=fract(p); f=f*f*(3.-2.*f);
   return mix(mix(mix(speckle(b),speckle(b+vec3(1,0,0)),f.x),mix(speckle(b+vec3(0,1,0)),speckle(b+vec3(1,1,0)),f.x),f.y),
    mix(mix(speckle(b+vec3(0,0,1)),speckle(b+vec3(1,0,1)),f.x),mix(speckle(b+vec3(0,1,1)),speckle(b+vec3(1,1,1)),f.x),f.y),f.z);
 }
 ` +
    shader.fragmentShader.replace(
      '#include <color_fragment>',
      `
 #include <color_fragment>
 float stain=grunge(vWeather*vec3(4.,2.,5.));
 float grain=grunge(vWeather*vec3(17.,42.,23.));
 diffuseColor.rgb*=.79+.34*grain+.13*stain;
 diffuseColor.rgb*=1.-.38*smoothstep(1.18,1.57,stain+.75*grain);
 `,
    )
}
class SetPiece {
  parts: T.BufferGeometry[] = []
  seed = 10492
  rnd() {
    this.seed = (1664525 * this.seed + 1013904223) >>> 0
    return this.seed / 4294967296
  }
  wood() {
    return [0x664332, 0x875334, 0x7c4930, 0x95643d, 0x76452c, 0x9a6d4d][Math.floor(this.rnd() * 6)]
  }
  add(g: T.BufferGeometry, c: number, at: P = [0, 0, 0], rot: P = [0, 0, 0]) {
    if (g.index) g = g.toNonIndexed()
    g.deleteAttribute('uv')
    if (!g.attributes.normal) g.computeVertexNormals()
    g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(...rot)))
    g.translate(...at)
    const cols = [],
      p = g.attributes.position,
      base = new T.Color(c)
    for (let i = 0; i < p.count; i++) {
      const a = (0.94 + this.rnd() * 0.095) * (0.68 + 0.32 * Math.min(1, Math.max(0, p.getY(i)) * 1.33))
      cols.push(base.r * a, base.g * a, base.b * a)
    }
    g.setAttribute('color', new T.Float32BufferAttribute(cols, 3))
    this.parts.push(g)
  }
  box(c: number, at: P, size: P, rot: P = [0, 0, 0]) {
    this.add(new T.BoxGeometry(...size), c, at, rot)
  }
  rod(c: number, a: P, b: P, r: number, r2 = r, n = 9) {
    const start = new V(...a),
      end = new V(...b)
    const g = new T.CylinderGeometry(r2, r, start.distanceTo(end), n)
    g.applyQuaternion(
      new T.Quaternion().setFromUnitVectors(new V(0, 1, 0), end.clone().sub(start).normalize()),
    )
    this.add(g, c, start.lerp(end, 0.5).toArray())
  }
  oval(c: number, at: P, size: P, rot: P = [0, 0, 0]) {
    this.add(new T.SphereGeometry(1, 14, 9).scale(...size), c, at, rot)
  }
  quad(c: number, a: P, b: P, d: P, e: P) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute([...a, ...b, ...d, ...a, ...d, ...e], 3))
    this.add(g, c)
  }
  ring(c: number, at: P, r: number, thick: number, rot: P = [0, 0, 0]) {
    this.add(new T.TorusGeometry(r, thick, 5, 18), c, at, rot)
  }
  finish() {
    const group = new T.Group()
    const geo = mergeGeometries(this.parts)
    geo.computeBoundingSphere()
    const model = new T.Mesh(geo, paint)
    model.castShadow = model.receiveShadow = true
    group.add(model)
    return group
  }
}
// Fade the edges of a few projected contact shadows. Flat shore and station sites only.
const penumbra = new T.MeshBasicMaterial({
  transparent: true,
  vertexColors: true,
  color: 0x291e23,
  depthWrite: false,
  polygonOffset: true,
  polygonOffsetFactor: -1,
  polygonOffsetUnits: -3,
})
function shade(group: T.Group, ellipses: [number, number, number, number, number][]) {
  const verts: T.BufferGeometry[] = []
  for (const [x, z, rx, rz, opacity] of ellipses) {
    const g = new T.PlaneGeometry(rx * 2, rz * 2, 18, 14)
    const p = g.getAttribute('position'),
      rgba = []
    for (let i = 0; i < p.count; i++) {
      const d = Math.hypot(p.getX(i) / rx, p.getY(i) / rz)
      rgba.push(1, 1, 1, opacity * (1 - T.MathUtils.smoothstep(d, 0.04, 1)))
    }
    g.setAttribute('color', new T.Float32BufferAttribute(rgba, 4))
    g.rotateX(-PI * 0.5).translate(x, 0.034, z)
    verts.push(g)
  }
  group.add(new T.Mesh(mergeGeometries(verts), penumbra))
  return group
}
function plume() {
  const n = 20,
    geo = new T.BufferGeometry()
  const ps: number[] = []
  for (let i = 0; i < n; i++)
    for (const [x, y] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, -1],
      [1, 1],
      [-1, 1],
    ])
      ps.push(x, y, i / n)
  geo.setAttribute('position', new T.Float32BufferAttribute(ps, 3))
  const smoke = new T.Mesh(
    geo,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { t: { value: 0 } },
      vertexShader: `uniform float t;varying vec2 v;varying float a;
   void main(){
    v=position.xy;
    float age=fract(position.z+t*.102);
    vec3 c=vec3(4.45+age*age*7.+sin(age*10.+position.z*51.)*.7*age,1.8+age*9.,.18+age*1.5);
    vec4 p=modelViewMatrix*vec4(c,1.);
    p.xy+=v*(.54+age*2.3);
    a=.32*(1.-age);
    gl_Position=projectionMatrix*p;}`,
      fragmentShader: `varying vec2 v; varying float a;void main(){
     gl_FragColor=vec4(.077,.071,.069,a*pow(max(0.,1.-dot(v,v)),2.));
     #include <colorspace_fragment>
   }`,
    }),
  )
  smoke.frustumCulled = false
  smoke.onBeforeRender = () => {
    smoke.material.uniforms.t.value = performance.now() * 0.001
  }
  return smoke
}

export function plane() {
  const m = new SetPiece()
  const xaxis: P = [0, PI / 2, 0]
  // Shaped alloy passenger hull. Several rings are left exposed at the fracture.
  const frames = [
    [-7.1, 0.16, 1.23],
    [-6.98, 0.48, 1.25],
    [-6.65, 0.81, 1.26],
    [-5.94, 1.03, 1.32],
    [-4.95, 1.23, 1.45],
    [-4.4, 1.26, 1.47],
    [-2, 1.27, 1.47],
    [0.2, 1.26, 1.47],
    [2.1, 1.24, 1.46],
    [3.5, 1.14, 1.43],
    [4.5, 1.0, 1.42],
    [4.95, 0.89, 1.33],
    [6.1, 0.66, 1.3],
    [7.69, 0.26, 1.45],
    [8, 0.075, 1.52],
  ]
  const point = (i: number, k: number): P => {
    let [x, r, y] = frames[i]
    const a = (tau * k) / 32
    if (i === 10 || i === 11) x += 0.23 * Math.sin(k * 32.5)
    return [x, y + r * Math.sin(a), r * Math.cos(a) + (i > 10 ? -0.27 : 0)]
  }
  for (let i = 0; i < frames.length - 1; i++) {
    if (i === 10) continue
    for (let k = 0; k < 32; k++) {
      if (i === 9 && k > 0 && k < 10) continue
      let j = k > 7 && k < 24 ? 15 - k : k > 23 ? k - 32 : k
      let color =
        j === -1
          ? amber
          : j === 0 || j === 1 || j === 2
            ? orange
            : j === -3 || j === -2
              ? teal
              : j < -3
                ? 0x98a7a5
                : white
      if (i < 2) color = teal
      if (i === 9 || i === 11) color = m.rnd() < 0.35 ? ash : 0x92837a
      m.quad(color, point(i, k), point(i, k + 1), point(i + 1, k + 1), point(i + 1, k))
    }
  }
  m.rod(soot, [3.61, 1.44, 0], [3.7, 1.44, 0], 1.109, 1.11, 24)
  m.rod(ash, [5.19, 1.34, -0.27], [5.25, 1.34, -0.27], 0.78, 0.77, 24)
  m.rod(teal, [-7.1, 1.23, 0], [-7.13, 1.23, 0], 0.163)
  for (let i = 0; i < 5; i++)
    m.ring(i % 2 ? steel : soot, [3.53 + i * 0.19, 1.435, 0], 1.11 - i * 0.027, 0.036, xaxis)
  for (let j = 0; j < 12; j++) {
    const a = (j * tau) / 12
    m.rod(
      j % 3 ? gunmetal : 0x824a2b,
      [3.64, 1.44 + 0.85 * Math.sin(a), 0.85 * Math.cos(a)],
      [4.67 + m.rnd() * 0.57, 1.32 + 1.03 * Math.sin(a), 1.1 * Math.cos(a)],
      0.028,
    )
  }
  for (const side of [-1, 1]) {
    // Cockpit windscreen facets and side lights.
    const wind = (i: number, j: number): P => {
      const p = point(i === 4 ? 4 : 3, side === 1 ? j : 16 - j)
      return [p[0] - 0.035, p[1] + 0.034, p[2] + side * 0.02]
    }
    for (let j = 1; j < 8; j++)
      m.quad(j === 1 ? teal : 0x183342, wind(3, j), wind(3, j + 1), wind(4, j + 1), wind(4, j))
    for (const j of [1, 4, 8]) m.rod(steel, wind(3, j), wind(4, j), 0.035)
    m.oval(gunmetal, [-4.55, 1.98, 1.117 * side], [0.42, 0.38, 0.062], [-side * 0.43, 0, 0])
    for (let j = 0; j < 7; j++) {
      const x = -3.59 + j * 0.987
      const z = side * (1.21 - 0.02 * Math.max(0, x))
      m.oval(white, [x, 1.85, z], [0.306, 0.376, 0.067], [-side * 0.315, 0, 0])
      m.oval(0x0b2934, [x, 1.85, z + side * 0.028], [0.267, 0.34, 0.062], [-side * 0.315, 0, 0])
      m.oval(0x3c5d64, [x - 0.026, 1.98, z + side * 0.042], [0.195, 0.138, 0.035], [-side * 0.35, 0, 0])
    }
    // Tapered main wings, aluminum ribs, scorched near-side tip.
    const wing = (u: number, v: number, bottom = false): P => [
      -3 + 1.44 * u + v * (3.75 - 1.78 * u),
      0.93 + 0.53 * u - (bottom ? 0.23 - 0.14 * u : 0) + 0.09 * Math.sin(PI * v),
      side * (0.88 + u * 7.43),
    ]
    const span = side > 0 ? 0.678 : 1
    for (let i = 0; i < 14; i++)
      for (let j = 0; j < 4; j++) {
        let u = (i * span) / 14,
          w = ((i + 1) * span) / 14
        if (side > 0 && i === 13) w += m.rnd() * 0.092
        const v = j * 0.25
        const color =
          i >= 12 ? (side < 0 ? orange : ash) : j === 3 ? 0xbabbb3 : j === 0 ? 0xbcc3bf : white
        for (let bottom of [false, true])
          m.quad(
            bottom ? 0x84918f : color,
            wing(u, v, bottom),
            wing(u, v + 0.25, bottom),
            wing(w, v + 0.25, bottom),
            wing(w, v, bottom),
          )
        if (j === 0 || j === 3) {
          const edge = j === 0 ? 0 : 1
          m.quad(
            i > 11 ? orange : steel,
            wing(u, edge),
            wing(w, edge),
            wing(w, edge, true),
            wing(u, edge, true),
          )
        }
        if (i === 13)
          m.quad(soot, wing(w, v), wing(w, v + 0.25), wing(w, v + 0.25, true), wing(w, v, true))
      }
    // Twin radial engine cowls and bent blades.
    const z = side * 3.55
    m.rod(0xd4d2c9, [-3.3, 1.18, z], [-1.23, 1.18, z], 0.68, 0.41, 20)
    m.rod(orange, [-3.57, 1.18, z], [-2.74, 1.18, z], 0.72, 0.633, 20)
    m.rod(soot, [-3.58, 1.18, z], [-3.565, 1.18, z], 0.6, 0.6, 20)
    m.ring(steel, [-3.59, 1.18, z], 0.602, 0.037, xaxis)
    for (let j = 0; j < 11; j++) {
      const a = (j * tau) / 11
      m.rod(
        steel,
        [-3.61, 1.18, z],
        [-3.61, 1.18 + 0.51 * Math.cos(a), z + 0.51 * Math.sin(a)],
        0.032,
        0.068,
        6,
      )
    }
    m.rod(steel, [-3.68, 1.18, z], [-4.05, 1.18, z], 0.246, 0.065, 14)
    for (let j = 0; j < 3; j++) {
      const a = (j * tau) / 3 + side * 0.54
      const reach = j === 1 ? 1.03 : 1.34
      const pos = (r: number, dx = 0): P => [-3.785 + dx, 1.18 + r * Math.cos(a), z + r * Math.sin(a)]
      m.rod(gunmetal, pos(0.12), pos(reach - 0.16), 0.058, 0.107, 6)
      m.rod(amber, pos(reach - 0.16), pos(reach, j === 1 ? 0.23 : 0.01), 0.112, 0.062)
    }
    m.quad(
      0xc8c6b8,
      [5.85, 1.6, -0.23],
      [7.46, 1.6, -0.23],
      [7.95, 1.47, side * 2.95],
      [7.01, 1.47, side * 2.95],
    )
  }
  for (let j = 0; j < 5; j++)
    m.rod(
      steel,
      [-1.44 + j * 0.235, 1.14, 5.86],
      [-1.44 + j * 0.235, 0.86, 6.45 + m.rnd() * 0.43],
      0.021,
    )
  for (let s of [-1, 1]) {
    const f = (a: number, b: number): P => [
      5.51 + b * 1.38 + a * (2.04 - 1.24 * b),
      1.38 + b * 2.68,
      -0.27 + s * 0.08 - b * 0.53,
    ]
    for (let j = 0; j < 6; j++)
      m.quad(
        [white, orange, orange, white, teal, orange][j],
        f(0, j / 6),
        f(1, j / 6),
        f(1, (j + 1) / 6),
        f(0, (j + 1) / 6),
      )
    for (let k of [0, 1]) m.rod(steel, f(k, 0), f(k, 1), 0.08, 0.068)
  }
  for (let i = 0; i < 30; i++)
    m.box(
      [orange, ash, steel, white][i % 4],
      [4 + m.rnd() * 4, 0.042, 1 + m.rnd() * 3],
      [0.1 + m.rnd() * 0.48, 0.08, 0.19],
      [m.rnd() * 0.51, m.rnd() * 6, m.rnd() * 0.19],
    )
  // Loose panels, an antenna, and torn metal around the broken cabin.
  m.rod(steel, [0.66, 2.65, 0], [1.32, 3.068, -0.065], 0.038, 0.011)
  m.rod(steel, [1.32, 3.068, -0.065], [5.57, 2.79, -0.23], 0.007)
  m.quad(0xacb4b2, [3.41, 2.44, 0.57], [4.19, 2.86, 0.43], [4.48, 2.63, 1.09], [3.46, 2.03, 1.01])
  m.quad(0x563e32, [3.5, 1.72, 1.08], [4.2, 1.63, 1.34], [4.43, 1.36, 1.46], [3.53, 1.33, 1.16])
  for (const side of [-1, 1]) {
    const hatch = (x: number, j: number): P => [
      x,
      1.462 + 1.267 * Math.sin(j * 0.189),
      side * 1.267 * Math.cos(j * 0.189),
    ]
    for (let j = -4; j < 4; j++) {
      for (let x of [1.83, 2.67]) m.rod(ash, hatch(x, j), hatch(x, j + 1), 0.011)
      if (j === -4 || j === 3)
        m.rod(ash, hatch(1.83, j === 3 ? 4 : j), hatch(2.67, j === 3 ? 4 : j), 0.011)
    }
    m.box(steel, [2.01, 1.414, side * 1.271], [0.158, 0.045, 0.068])
    m.rod(white, [2.68, 0.65, side * 0.983], [2.68, 0.17, side * 1.23], 0.055)
    for (let j = 0; j < 4; j++)
      m.rod(soot, [2.54 + j * 0.076, 1.13, 1.22], [2.54 + j * 0.076, 0.914, 1.155], 0.015)
  }
  const group = m.finish()
  // Weight rests on the broken port wing and nose rather than on invisible wheels.
  group.children[0].rotation.set(0.094, 0, 0.026)
  group.children[0].position.y = -0.302
  group.add(plume())
  return shade(group, [
    [0, 0, 10, 2.5, 0.74],
    [-2.88, 3.53, 2.5, 1.58, 0.73],
    [-1.25, 2, 2.89, 8.6, 0.48],
    [-3.13, -3.24, 2.29, 1.48, 0.43],
  ])
}

// A sewn canoe, formed from tapered planks around a shallow keel.
export function boat() {
  const m = new SetPiece()
  const hull = (i: number, t: number, s: number): P => {
    const u = i / 16,
      v = 2 * u - 1,
      flare = Math.sqrt(1 - v * v)
    return [s * (0.04 + flare * (0.44 + 0.28 * t)), -0.31 + 0.79 * t + v ** 4 * 0.33, v * 2.53]
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 16; i++) {
      const p = (t: number) => hull(i, t, s),
        q = (t: number) => hull(i + 1, t, s)
      for (let k = 0; k < 6; k++)
        m.quad(
          [ash, 0x655047, 0x9c6235, 0xa87241, teal, 0xef8d42][k],
          p(k / 6),
          q(k / 6),
          q((k + 1) / 6),
          p((k + 1) / 6),
        )
      m.rod(m.wood(), p(1), q(1), 0.048, 0.048, 6)
      if (i % 2 === 0) m.rod(ash, p(0), p(0.96), 0.042)
      if (s === 1) m.quad(m.wood(), p(0.43), q(0.43), hull(i + 1, 0.43, -1), hull(i, 0.43, -1))
    }
    for (let i = -2; i < 3; i++)
      m.rod(m.wood(), [s * 0.13, 0.055, i * 0.83], [s * 0.17, 0.065, i * 0.83 + 0.8], 0.026, 0.029)
  }
  for (let z of [-1.4, 0.6]) {
    m.box(m.wood(), [0, 0.41, z], [1.24, 0.11, 0.32])
    m.rod(0x896035, [-0.78, 0.536, z], [2.01, 0.21, z], 0.064, 0.056)
    for (let j = 0; j < 4; j++)
      m.rod(cord, [0.62 + j * 0.029, 0.395, z - 0.055], [0.62 + j * 0.029, 0.55, z + 0.07], 0.02)
  }
  m.rod(0xa76944, [1.89, 0.05, -1.77], [1.89, 0.05, 1.39], 0.109, 0.14)
  m.rod(m.wood(), [1.89, 0.05, -1.77], [1.89, 0.31, -2.19], 0.109, 0.035)
  for (let z of [-1.4, 0.6])
    for (let j = 0; j < 3; j++) m.ring(cord, [1.89, 0.13, z + j * 0.042], 0.158, 0.022)
  // Starboard crab-claw sail keeps the helmsman's forward view clear.
  m.rod(0x926039, [0.53, 0.09, -0.47], [0.72, 3.33, -0.73], 0.072, 0.042)
  const sail = (u: number, v: number): P => [
    0.66 + 1.47 * u * (1 - v) + 0.185 * Math.sin(PI * u) * (1 - v),
    0.69 + v * 2.48,
    -0.95 + 0.89 * u * (1 - v) + v * 0.205 + 0.23 * Math.sin(PI * v),
  ]
  for (let j = 0; j < 10; j++) {
    for (let k = 0; k < 6; k++) {
      const u = k / 6,
        v = j / 10
      m.quad(
        [0xdd672e, 0xe5d5a4, 0xf2e1b5, 0xf2e1b5, 0xe5d5a4, teal, 0xe5d5a4, orange, orange, white][j],
        sail(u, v),
        sail(u + 1 / 6, v),
        sail(u + 1 / 6, v + 0.1),
        sail(u, v + 0.1),
      )
    }
    for (const k of [0, 1]) m.rod(0x8f5b33, sail(k, j / 10), sail(k, (j + 1) / 10), 0.024)
  }
  for (let j = 0; j < 4; j++)
    m.ring(cord, [0.566, 0.52 + j * 0.028, -0.527], 0.091, 0.018, [PI / 2, 0, 0])
  m.rod(cord, sail(1, 0), [1.88, 0.23, 0.66], 0.012)
  m.rod(cord, [0.72, 3.28, -0.71], [0.074, 0.766, -2.5], 0.012)
  m.rod(cord, [0.72, 3.28, -0.71], [0.65, 0.47, 1.58], 0.012)
  for (let i = 0; i < 5; i++)
    m.ring(cord, [0.04, 0.116 + 0.026 * i, -0.82], 0.275 + i * 0.006, 0.022, [PI / 2, 0, 0.04 * i])
  // Bow and steering sweep
  m.rod(ash, [0, 0.37, -2.5], [0, 0.975, -2.5], 0.083, 0.064)
  m.rod(m.wood(), [-0.57, 0.62, -0.87], [-0.72, 0.46, 1.52], 0.031)
  m.oval(teal, [-0.659, 0.482, 1.18], [0.128, 0.036, 0.37], [0.08, -0.062, 0])
  return m.finish()
}

export function shelter(upgraded: boolean) {
  const m = new SetPiece()
  // Lashed poles, reed bed and thatched fronds over a dark thatch core.
  for (const x of [-1.39, 1.39]) {
    m.rod(m.wood(), [x, -0.92, 1.08], [x * 1.04, 2.18, 1.05], 0.071, 0.048)
    m.rod(m.wood(), [x, -0.88, -1.19], [x, 0.64, -1.19], 0.067, 0.057)
    m.rod(m.wood(), [x, 0.82, 1.08], [x, 1.51, 0.26], 0.049, 0.038)
    for (let i = 0; i < 5; i++)
      m.ring(cord, [x * 1.035, 1.87 + i * 0.039, 1.05], 0.108, 0.024, [1.46, 0, 0.09])
  }
  for (let i = 0; i < 7; i++) {
    const t = i / 6
    m.rod(
      m.wood(),
      [-1.58, 0.47 + 1.49 * t, -1.23 + 2.28 * t],
      [1.58, 0.47 + 1.49 * t, -1.23 + 2.28 * t],
      0.054,
      0.064,
    )
  }
  for (let i = 0; i < 6; i++)
    m.rod(m.wood(), [-1.425 + i * 0.57, 0.41, -1.44], [-1.425 + i * 0.57, 2.214, 1.36], 0.057, 0.051)
  m.quad(0x605226, [-1.56, 0.404, -1.46], [1.56, 0.404, -1.46], [1.56, 2.26, 1.32], [-1.56, 2.26, 1.32])
  for (let i = 0; i < 23; i++) {
    const x = -1.52 + i * 0.14
    let base = upgraded ? 0x717038 : 0x839244
    for (let j = 0; j < 5; j++) {
      let t = j / 5
      let end = t + 0.237 + m.rnd() * 0.033
      const point = (v: number, b: number): P => [
        x + b * 0.135,
        2.311 - v * 1.86 + (0.119 - 0.04 * Math.abs(b)) - 0.045 * (v - t) * 4,
        1.31 - v * 2.81,
      ]
      for (let s of [-1, 1]) {
        m.quad(
          [base, 0x686e36, 0x7c803e, 0xa9a04b, 0x956e36][Math.floor(m.rnd() * 5)],
          point(t, 0),
          point(t, s),
          point(end, s * 0.49),
          point(end + 0.036, 0),
        )
      }
    }
    for (let s of [-1, 1])
      m.quad(
        base,
        [x, 2.38, 1.31],
        [x + s * 0.103, 2.35, 1.31],
        [x + s * 0.055, 2.11, 1.51],
        [x + 0.07, 2.025 - m.rnd() * 0.232, 1.55],
      )
  }
  for (let j = 0; j < 11; j++)
    m.rod(m.wood(), [-1.18, 0.112, 0.869 - j * 0.105], [1.18, 0.112, 0.869 - j * 0.105], 0.067, 0.067, 6)
  m.box(0x536961, [0.15, 0.208, 0.33], [1.94, 0.092, 0.801])
  m.rod(0xc6a579, [-0.855, 0.302, -0.07], [-0.855, 0.302, 0.73], 0.121, 0.121, 11)
  for (let j = 0; j < 3; j++)
    m.rod(0x956037, [-1.472, 0.141 + j * 0.12, -1.15], [1.472, 0.141 + j * 0.12, -1.15], 0.068)
  if (upgraded) {
    for (let s of [-1, 1]) {
      for (let j = 0; j < 15; j++) {
        const x = s * 1.398,
          z = -1.13 + j * 0.14
        m.rod(m.wood(), [x, -0.3, z], [x, 0.483 + j * 0.089, z], 0.086, 0.068, 7)
      }
      m.rod(ash, [s * 1.29, 0.264, -1.17], [s * 1.29, 0.264, 0.95], 0.051)
    }
    m.quad(teal, [-0.43, 2.43, 1.37], [0.84, 2.43, 1.37], [1.1, 0.349, -1.79], [-0.82, 0.349, -1.79])
    m.quad(0x657a74, [-1.44, 2.37, 1.31], [1.44, 2.37, 1.31], [1.59, 2.08, 2.22], [-1.59, 2.08, 2.22])
    for (let s of [-1, 1]) m.rod(cord, [s * 1.59, 2.08, 2.22], [s * 1.88, -0.17, 2.41], 0.011)
  }
  return shade(m.finish(), [[0, 0, 2.54, 2.26, 0.71]])
}

export function wreck() {
  const m = new SetPiece()
  const h = (i: number, j: number, s: number): P => {
    const d = i / 8 - 1,
      w = j / 10
    const z = (1.76 - 0.85 * d ** 2 - 0.78 * Math.max(0, d) ** 4) * (0.27 + w * 0.75)
    return [d * (4.6 + w * 0.56), -0.96 + 3 * w + Math.pow(d, 4) * 1.11 - s * z * 0.21, z * s]
  }
  for (let s of [-1, 1]) {
    for (let i = 0; i < 16; i++) {
      const peak = s === 1 && i > 4 && i < 12 ? 2 : 6 + Math.floor(m.rnd() * 4.7)
      const end = h(i, peak + 0.43, s)
      m.rod(0x432c23, h(i, 0.5, s), end, 0.148, 0.09, 7)
      if (i % 2 === 0)
        m.rod(
          0x6e4432,
          [end[0], end[1] - 0.08, end[2]],
          [end[0] + m.rnd() * 0.14, end[1] + 0.39 * m.rnd(), end[2] + 0.04],
          0.11,
          0.025,
        )
      for (let j = 0; j < peak; j++) {
        if (j > 4 && m.rnd() < 0.15) continue
        const a = h(i, j, s),
          b = h(i + 1, j, s),
          c = h(i + 1, j + 0.94, s),
          d = h(i, j + 0.94, s)
        for (const p of [a, b, c, d]) p[2] += 0.098 * s
        m.quad(j === 6 ? 0x254343 : j < 4 ? 0x4a3b30 : m.wood(), a, b, c, d)
      }
    }
  }
  m.rod(ash, [5.08, -0.27, 0], [5.17, 2.73, 0], 0.21, 0.129)
  m.rod(m.wood(), [4.36, 1.41, 0.45], [5.17, 2.73, 0], 0.124, 0.111)
  m.rod(ash, [-4.93, 0, -0.81], [-4.94, 2.84, -1.11], 0.13)
  for (let j = 0; j < 9; j++)
    m.box(m.wood(), [-4.85, j * 0.273, 0.04], [0.097, 0.23, 1.58], [0.215, 0, 0.03])
  m.rod(0x624231, [0.13, -1, -0.57], [0.53, 3.7, -1.32], 0.212, 0.109, 11)
  m.rod(ash, [-1.86, 3.26, -1.13], [2.9, 2.98, -1.39], 0.068)
  for (let j = 0; j < 7; j++) m.ring(cord, [0.481, 2.95 + j * 0.046, -1.217], 0.16, 0.027, [1.45, 0, 0])
  m.rod(cord, [0.53, 3.68, -1.32], [4.05, 1.29, -1.04], 0.018)
  m.rod(cord, [-1.86, 3.26, -1.13], [-3.22, 1.4, -1.54], 0.016)
  for (let j = 0; j < 5; j++) {
    const x = -1.62 + j * 0.34
    m.quad(
      j === 3 ? orange : 0xbbaa84,
      [x, 3.17, -1.16],
      [x + 0.35, 3.14, -1.16],
      [x + 0.43, 2.03 + m.rnd() * 0.45, -0.83],
      [x + 0.13, 1.46 + m.rnd() * 0.64, -0.88],
    )
  }
  return m.finish()
}

export function station() {
  const m = new SetPiece()
  // Weather hut with an open threshold, plank walls and corrugated roofs.
  const boards = [0x7a9386, 0x5b786d, 0xa8ae92, 0x8a9b87, 0x768671]
  for (let i = 0; i < 27; i++) m.box(m.wood(), [-2.86 + i * 0.22, 0.012, 0], [0.214, 0.076, 4.64])
  for (let s of [-1, 1]) {
    for (let z of [2.18, -2.18]) m.box(0x4a392e, [s * 2.86, 1.05, z], [0.19, 3.92, 0.19])
    m.box(0x684331, [s * 0.96, 1.465, 2.18], [0.15, 2.93, 0.15])
    for (let i = 0; i < 12; i++) {
      const y = i * 0.234 + 0.092,
        c = boards[Math.floor(m.rnd() * boards.length)]
      m.box(i < 2 ? teal : c, [s * 1.91, y, 2.18], [1.8, 0.226, 0.105])
      if (i > 3 && i < 9) {
        for (let j of [-1, 1]) m.box(c, [s * 2.86, y, j * 1.525], [0.109, 0.226, 1.28])
      } else m.box(i < 2 ? teal : c, [s * 2.86, y, 0], [0.109, 0.227, 4.35])
      if (s === 1) m.box(i < 2 ? teal : c, [0, y, -2.18], [5.7, 0.226, 0.117])
    }
    for (let y of [0.91, 2.089]) m.box(m.wood(), [s * 2.86, y, 0], [0.247, 0.125, 2.13])
    for (let z of [-0.95, 0, 0.95]) m.box(m.wood(), [s * 2.86, 1.509, z], [0.143, 1.17, 0.098])
    // Green galvanized roof with seams and a pair of patched sheets.
    m.box(0x284643, [s * 1.55, 3.23, 0], [3.48, 0.13, 5.44], [0, 0, -s * 0.28])
    for (let j = 0; j < 32; j++) {
      m.rod(
        j % 4 ? 0x536251 : 0x84523b,
        [0, 3.768, -2.69 + 0.17 * j],
        [s * 3.22, 2.845, -2.69 + 0.17 * j],
        0.032,
        0.032,
        6,
      )
    }
    for (let z of [-2.24, 2.24]) {
      m.rod(m.wood(), [0, 3.64, z], [s * 3.16, 2.72, z], 0.086)
      m.quad(0x7e6143, [0, 2.78, z], [s * 2.88, 2.78, z], [s * 2.81, 2.835, z], [0, 3.66, z])
    }
  }
  m.box(ash, [0, 2.721, 2.18], [5.73, 0.332, 0.18])
  m.box(0x254847, [0, 2.85, 2.31], [2.91, 0.562, 0.078])
  m.box(white, [0, 2.85, 2.36], [2.67, 0.393, 0.036])
  // Painted distress signal on the lintel, three dots, three dashes, three dots.
  let x = -1.073
  for (let j = 0; j < 9; j++) {
    let w = j >= 3 && j < 6 ? 0.321 : 0.088
    m.box(orange, [x + w / 2, 2.85, 2.39], [w, 0.117, 0.018])
    x += w + 0.088
  }
  // Painted flotation ring and utility box flank the entrance.
  m.ring(orange, [-1.93, 1.53, 2.29], 0.415, 0.112)
  for (let j = 0; j < 4; j++) {
    const a = (j * PI) / 2 + 0.78
    m.rod(
      white,
      [-1.93 + 0.415 * Math.cos(a - 0.2), 1.53 + 0.415 * Math.sin(a - 0.2), 2.29],
      [-1.93 + 0.415 * Math.cos(a + 0.2), 1.53 + 0.415 * Math.sin(a + 0.2), 2.29],
      0.12,
    )
  }
  m.box(steel, [2.029, 1.69, 2.356], [0.61, 0.83, 0.23])
  m.box(0x3c4842, [2.17, 1.69, 2.495], [0.615, 0.786, 0.041], [0, -0.41, 0])
  for (let j = 0; j < 6; j++)
    m.box(0x272623, [1.954 + 0.028 * j, 1.98 - 0.06 * j, 2.489], [0.217, 0.026, 0.028])
  m.rod(soot, [2.04, 1.29, 2.36], [2.04, 0.77, 2.34], 0.026)
  m.rod(soot, [2.04, 0.77, 2.34], [2.84, 0.5, 2.28], 0.026)
  // Shortwave receiver on a field table at the back.
  m.box(0x6f503b, [0, 0.845, -1.523], [3.58, 0.135, 0.934])
  for (let j of [-1, 1])
    for (let k of [-1, 1]) m.box(ash, [j * 1.58, 0.411, -1.52 + k * 0.345], [0.127, 0.88, 0.135])
  m.box(0x465651, [0.66, 1.18, -1.58], [1.1, 0.55, 0.52])
  m.box(soot, [0.66, 1.19, -1.308], [0.995, 0.45, 0.026])
  for (let i = 0; i < 9; i++) m.box(steel, [0.26, 1.04 + i * 0.036, -1.28], [0.148, 0.01, 0.024])
  m.box(0xda9958, [0.757, 1.29, -1.281], [0.62, 0.132, 0.017])
  for (let i = 0; i < 19; i++)
    m.box(ash, [0.481 + i * 0.031, 1.294, -1.268], [0.006, i % 3 ? 0.047 : 0.095, 0.011])
  for (let i = 0; i < 5; i++)
    m.rod(
      i === 2 ? orange : steel,
      [0.502 + i * 0.142, 1.085, -1.301],
      [0.502 + i * 0.142, 1.085, -1.209],
      0.047,
    )
  m.rod(gunmetal, [1.095, 1.37, -1.672], [1.41, 2.27, -1.66], 0.018, 0.009)
  for (let j = 0; j < 4; j++)
    m.box(
      0xf2e6bc,
      [-0.58 - j * 0.105, 0.924 + j * 0.015, -1.53],
      [0.573, 0.012, 0.36],
      [0, j * 0.24, 0],
    )
  // Rusted lattice beacon with a torn pennant and VHF crossbars.
  const node = (k: number, j: number): P => {
    const a = (k * tau) / 3,
      r = 0.41 - 0.017 * j
    return [2.45 + r * Math.cos(a), j * 1.25, -1.72 + r * Math.sin(a)]
  }
  for (let j = 0; j < 12; j++)
    for (let k = 0; k < 3; k++) {
      const c = Math.floor(j / 2) % 2 ? 0xe74628 : white
      m.rod(c, node(k, j), node(k, j + 1), 0.055, 0.052, 6)
      m.rod(c, node(k, j), node(k + 1, j + 1), 0.038, 0.038, 6)
      m.rod(c, node(k, j + 1), node(k + 1, j + 1), 0.036, 0.036, 6)
    }
  m.rod(steel, [2.45, 14.73, -1.72], [2.45, 16.91, -1.72], 0.052, 0.032)
  for (let j = 0; j < 3; j++)
    m.rod(
      steel,
      [1.02 + 0.37 * j, 15.16 + j * 0.42, -1.72],
      [3.88 - 0.37 * j, 15.16 + j * 0.42, -1.72],
      0.049,
    )
  m.oval(orange, [2.45, 16.89, -1.72], [0.111, 0.151, 0.111])
  m.quad(orange, [2.71, 11.46, -1.72], [4.53, 11.24, -1.3], [5.08, 10.93, -1.25], [2.71, 10.63, -1.72])
  return shade(m.finish(), [
    [0, 0, 4.27, 3.46, 0.74],
    [-1.56, 2.2, 2.56, 0.61, 0.36],
    [1.56, 2.2, 2.56, 0.61, 0.36],
  ])
}
