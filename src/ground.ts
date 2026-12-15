import * as T from 'three'
import { height, clamp } from './world'
export function ground(scene: T.Scene) {
  let seed = 30
  const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const m = 512,
    pix = new Uint8Array(m * m * 4)
  for (let i = 0; i < pix.length; i += 4) {
    const x = (i / 4) % m,
      y = Math.floor(i / 4 / m)
    pix[i] = rnd() * 235
    pix[i + 1] = 128 + Math.cos(y * 0.27 + x * 0.024 + 2 * Math.sin(x * 0.049)) * 34 + 65 * rnd()
    pix[i + 2] = rnd() > 0.987 ? 0 : 250
    pix[i + 3] = 255
  }
  const noise = new T.DataTexture(pix, m, m)
  noise.generateMipmaps = true
  noise.magFilter = T.LinearFilter
  noise.minFilter = T.LinearMipmapLinearFilter
  noise.wrapS = noise.wrapT = T.RepeatWrapping
  noise.needsUpdate = true
  const mat = new T.MeshLambertMaterial({ vertexColors: true })
  const tide = { value: 0 }, storm = { value: 0 }
  mat.onBeforeCompile = (s) => {
    s.uniforms.uSea = tide
    s.uniforms.uStorm = storm
    s.uniforms.grain = { value: noise }
    s.vertexShader =
      'varying vec3 loc;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n loc=position;')
    s.fragmentShader =
      'varying vec3 loc; uniform sampler2D grain;uniform float uSea,uStorm;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `
 #include <color_fragment>
 vec2 uvv=loc.xz+vec2(.32,.61)*loc.y;
 vec3 dt=texture2D(grain,uvv*.132).rgb;
 float detail2=texture2D(grain,uvv*.042).r;
 float fleck=texture2D(grain,uvv*.013).r;
 float splotch=texture2D(grain,uvv*.002).r;
 float wet=1.-smoothstep(.02,.52,loc.y-uSea+.135*fleck);
 float ripple=cos(uvv.y*15.4+uvv.x*4.8+5.7*detail2);
 float sand=1.-smoothstep(3.1,4.05,loc.y);
 float lum=.64+.16*dt.r+.10*dt.g+.13*detail2+.11*fleck+.13*splotch;
 float damp=max(wet,uStorm*.5*(.55+.45*splotch));
 diffuseColor.rgb*=lum*mix(vec3(1.),vec3(.58,.65,.68),damp)*(.90+.10*dt.b);
 diffuseColor.rgb*=1.+sand*.065*ripple;
 `,
      )
  }
  const sand = new T.Color(0xe3c59f),
    earth = new T.Color(0x765641),
    grass = new T.Color(0x58653a),
    rock = new T.Color(0x656557)
  for (const [x, z, s, n] of [
    [-10, -9, 262, 266],
    [130, -205, 108, 108],
  ]) {
    const g = new T.PlaneGeometry(s, s, n, n)
    g.rotateX(-Math.PI / 2)
    g.translate(x, 0, z)
    const pos = g.getAttribute('position'),
      col = []
    for (let i = 0; i < pos.count; i++) pos.setY(i, height(pos.getX(i), pos.getZ(i)))
    g.computeVertexNormals()
    const norm = g.getAttribute('normal')
    for (let i = 0; i < pos.count; i++) {
      const xx = pos.getX(i),
        zz = pos.getZ(i),
        y = pos.getY(i),
        f = 0.32 * Math.cos(0.33 * xx + 0.21 * zz) + 0.31 * Math.sin(0.73 * zz - 0.18 * xx)
      const c = sand
        .clone()
        .lerp(earth, clamp((y - 3.7 + f) * 1.68))
        .lerp(grass, clamp((y - 4.1 + f) * 2.4))
      c.lerp(rock, clamp((0.97 - norm.getY(i)) * 3.2) * clamp(y * 0.33))
      const shade = clamp((height(xx + 2.8, zz - 3) - y - 1) * 0.3)
      col.push(...c.multiplyScalar((1 + rnd() * 0.14 + f * 0.15) * (1 - 0.48 * shade)).toArray())
    }
    g.setAttribute('color', new T.Float32BufferAttribute(col, 3))
    // Shared positions and normals keep all tile boundaries seamless.
    const chunks = new Map<number, number[]>(),
      indices = g.index!.array
    for (let j = 0; j < indices.length; j += 3) {
      const a = indices[j],
        b = indices[j + 1],
        c = indices[j + 2]
      if (Math.max(pos.getY(a), pos.getY(b), pos.getY(c)) < -1.45) continue
      const k = Math.floor(pos.getX(a) / 46) * 32 + Math.floor(pos.getZ(a) / 46)
      if (!chunks.has(k)) chunks.set(k, [])
      chunks.get(k)!.push(a, b, c)
    }
    const pt = new T.Vector3()
    for (const tri of chunks.values()) {
      const tile = new T.BufferGeometry(),
        bb = new T.Box3()
      tile.setIndex(tri)
      for (const key of ['position', 'normal', 'color']) tile.setAttribute(key, g.getAttribute(key))
      for (const idx of tri) bb.expandByPoint(pt.fromBufferAttribute(pos, idx))
      tile.boundingSphere = bb.getBoundingSphere(new T.Sphere())
      const land = new T.Mesh(tile, mat)
      land.receiveShadow = true
      scene.add(land)
    }
  }
  const geo = new T.IcosahedronGeometry(1, 0),
    stones = new T.InstancedMesh(geo, new T.MeshLambertMaterial(), 3200)
  const ob = new T.Object3D()
  for (let i = 0; i < 3200; i++) {
    let a = rnd() * 6.28,
      d = 81 + rnd() * 16,
      x = d * Math.cos(a),
      z = d * Math.sin(a)
    const r = 0.02 + 0.16 * rnd() ** 4
    ob.position.set(x, height(x, z) + 0.004, z)
    ob.scale.set(r, r * 0.55, r * (0.4 + rnd()))
    ob.rotation.set(0.3 * rnd(), a, 0.1)
    ob.updateMatrix()
    stones.setMatrixAt(i, ob.matrix)
    stones.setColorAt(i, new T.Color(i % 3 === 0 ? 0x74515a : i % 3 === 1 ? 0x89869b : 0xffdfc1))
  }
  scene.add(stones)
  return (y: number, rain: number) => { tide.value = y; storm.value = rain }
}
