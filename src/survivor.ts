import * as T from 'three'
import flyaway from './cast/messy.png'
import man from './cast/survivor.json'
import woman from './cast/nia.json'
import him from './cast/survivor.bin?url&inline'
import her from './cast/nia.bin?url&inline'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
const urls = import.meta.glob<string>('./cast/*.jpg', {
  eager: true,
  query: '?inline',
  import: 'default',
})
const textures = new Map<string, T.Texture>()
function texture(key: string) {
  const old = textures.get(key)
  if (old) return old
  const tex = new T.TextureLoader().load(key === 'messy' ? flyaway : urls['./cast/' + key + '.jpg'])
  tex.name = key
  tex.colorSpace = T.SRGBColorSpace
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  textures.set(key, tex)
  return tex
}
type Coord = [number, number, number]
export function survivor(player = false) {
  const config = player ? man : woman
  const raw = atob((player ? him : her).split(',')[1])
  const data = Uint8Array.from(raw, (v) => v.charCodeAt(0))
  let offset = 0
  function read(n: number) {
    const bytes = data.slice(offset, offset + n)
    offset += n
    return bytes.buffer
  }
  const root = new T.Group(),
    byName: Record<string, T.Bone> = {}
  const joints = config.bones as [string, string, Coord, Coord][]
  const bones = joints.map(([name, , pos]) => {
    const b = (byName[name] = new T.Bone())
    b.name = name
    b.position.fromArray(pos)
    return b
  })
  for (const [k, p] of joints) {
    const b = byName[k]
    if (p) b.position.sub(new T.Vector3(...joints.find((j) => j[0] === p)![2]))
    ;(byName[p] || root).add(b)
  }
  root.name = player ? 'Survivor' : 'Nia'
  root.updateMatrixWorld(true)
  const skeleton = new T.Skeleton(bones)
  const gear: T.BufferGeometry[] = []
  function dress(g: T.BufferGeometry, mat: string, color: string) {
    const tint = new T.Color('#' + color)
    const cloth = new T.MeshStandardMaterial({
      map: mat ? texture(mat) : null,
      vertexColors: !mat,
      color: tint,
      side: T.DoubleSide,
      roughness: mat === 'eyes' ? 0.29 : 0.82,
    })
    if (mat === 'messy') cloth.alphaTest = 0.42
    if (mat === 'survivor') Object.assign(cloth, { defines: { STANDARD: '', BEARD: 1 } })
    cloth.shadowSide = T.FrontSide
    cloth.onBeforeCompile = (s) => {
      s.vertexShader =
        'varying vec3 localP;\n' +
        s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nlocalP=position;')
      s.fragmentShader =
        `varying vec3 localP;
float grit5(vec3 a){
  a=fract(a*.1031);a+=dot(a,a.yxz+33.33);return fract((a.x+a.y)*a.z);
}
float fb5(vec3 p) {
 vec3 i=floor(p),a=fract(p);a=a*a*(3.-2.*a);
 vec3 x=vec3(1.,0.,0.),y=x.yxz,z=x.yzx;
 return mix(mix(mix(grit5(i),grit5(i+x),a.x),mix(grit5(i+y),grit5(i+y+x),a.x),a.y),mix(mix(grit5(i+z),grit5(i+z+x),a.x),mix(grit5(i+y+z),grit5(i+y+z+x),a.x),a.y),a.z);
}
` +
        s.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>
    float wash=fb5(localP*14.)*.52+fb5(localP*42.)*.32+grit5(floor(localP*620.))*.16;
    float wear=smoothstep(.51,.82,wash)*mix(.61,.13,smoothstep(.4,1.54,localP.y));
    diffuseColor.rgb*=.88+.19*grit5(floor(localP*741.));
    #ifdef BEARD
      float beard=(1.-smoothstep(1.642,1.676,localP.y-.43*abs(localP.x)))*smoothstep(.061,.119,localP.z)*smoothstep(1.586,1.619,localP.y);
      diffuseColor.rgb*=1.-beard*(.31+.36*grit5(floor(localP*810.)));
    #endif
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.054,.033,.015),wear);
    `,
        )
    }
    const mesh = new T.SkinnedMesh(g, cloth)
    mesh.name = mat || 'Salvage'
    mesh.bind(skeleton, new T.Matrix4())
    mesh.normalizeSkinWeights()
    mesh.castShadow = true
    mesh.boundingSphere = new T.Sphere(new T.Vector3(0, 1, 0), 1.53)
    root.add(mesh)
  }
  for (const [, mat, color, n, ni] of config.parts as [string, string, string, number, number][]) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(read(n * 12)), 3))
    g.setAttribute('uv', new T.BufferAttribute(new Float32Array(read(n * 8)), 2))
    g.setAttribute('skinIndex', new T.BufferAttribute(new Uint8Array(read(n * 4)), 4))
    g.setAttribute(
      'skinWeight',
      new T.BufferAttribute(new Float32Array(new Uint8Array(read(n * 4))), 4),
    )
    g.setIndex(new T.BufferAttribute(new Uint16Array(read(ni * 2)), 1))
    g.computeVertexNormals()
    if (mat) dress(g, mat, color)
    else {
      const a = new Float32Array(n * 3),
        c = new T.Color('#' + color)
      for (let i = 0; i < n; i++) c.toArray(a, i * 3)
      g.setAttribute('color', new T.BufferAttribute(a, 3))
      gear.push(g)
    }
  }
  if (offset !== data.byteLength) throw Error('Rig catalog mismatch')
  dress(mergeGeometries(gear), '', 'ffffff')
  const { pelvis, spine_01, spine_02, spine_03, head, neck_01, jaw } = byName
  const hip = pelvis.position.clone()
  const limbs = ['l', 'r'].map((suffix, index) => {
    const bone = (n: string) => byName[n + '_' + suffix]
    return {
      s: index ? -1 : 1,
      shoulder: bone('clavicle'),
      arm: bone('upperarm'),
      elbow: bone('lowerarm'),
      hand: bone('hand'),
      thigh: bone('thigh'),
      knee: bone('calf'),
      ankle: bone('foot'),
      toe: bone('ball'),
      eye: bone('eye'),
      lid: bone('lid'),
      fingers: ['index', 'middle', 'ring', 'pinky', 'thumb'].map((n) =>
        [1, 2, 3].map((i) => bone(n + '_0' + i)),
      ),
    }
  })
  const { min, max, sin, cos, PI } = Math
  let phase = 0,
    pace = 0,
    last = 0,
    work = 0,
    sit = 0
  function animate(t: number, speed: number, act: string, attack = 0, tool = false) {
    const dt = max(0, min(0.12, t - last)),
      ease = 1 - Math.exp(-12 * dt)
    last = t
    const sitting = act === 'sit'
    sit += ((sitting ? 1 : 0) - sit) * (dt >= 0.12 ? 1 : ease)
    work += ((act === 'work' ? 1 : 0) - work) * ease
    pace += (min(1, speed * 0.57) - pace) * ease
    phase += dt * (3.8 + min(4, speed) * 2.15)
    const step = sin(phase) * pace,
      breath = sin(t * 2.38),
      talk = act === 'talk' ? 1 : 0
    const hit = attack > 0 ? sin((PI * attack) / 0.55) : 0
    pelvis.position.copy(hip)
    pelvis.position.y -= 0.025 * step * step + sit * 0.51 + work * 0.125
    pelvis.position.x += step * 0.026
    pelvis.rotation.set(0.024, -step * 0.105, step * 0.03)
    spine_01.rotation.set(0.025 + 0.1 * pace + 0.31 * work + 0.08 * sit, step * 0.072, 0.015 * breath)
    spine_02.rotation.set(0.019 + 0.21 * work + 0.013 * breath, step * 0.08 + 0.28 * hit, 0)
    spine_03.rotation.set(0.015 + 0.12 * work, step * 0.081, -0.028 * step)
    neck_01.rotation.x = -0.045 - 0.12 * pace - 0.18 * work
    head.rotation.set(
      0.089 + 0.17 * work + 0.028 * sin(2.14 * t) + talk * 0.057 * sin(t * 6.1),
      -0.128 * step + 0.164 * sin(t * 0.88) + 0.077 * cos(t * 1.3),
      0.037 * sin(t * 1.19),
    )
    jaw.rotation.x = talk * 0.105 * Math.abs(sin(t * 13) * cos(4 * t))
    for (const { s, shoulder, arm, elbow, hand, thigh, knee, ankle, toe, eye, lid, fingers } of limbs) {
      const lift = max(0, s * cos(phase)) * pace,
        hold = s === -1 && tool ? 1 : 0
      const reach = s === -1 ? hit : talk * 0.25 * (1 + 0.33 * sin(t * 4))
      eye.rotation.set(0.026 * sin(3 * t), 0.069 * sin(1.8 * t), 0)
      lid.rotation.x = 0.71 * max(0, 1 - 16 * Math.abs(sin(0.93 * t + 0.15 * sin(2 * t))))
      shoulder.rotation.z = s * (0.014 * breath - 0.046 + 0.1 * reach)
      arm.rotation.set(
        0.12 + s * 0.52 * step - 0.46 * sit - 0.92 * work - reach * 1.47,
        0,
        s * (-0.403 + 0.019 * sin(t * 2) + 0.056 * pace + 0.12 * hold + 0.16 * reach),
        'XYZ',
      )
      elbow.rotation.x =
        0.38 -
        0.28 * pace -
        0.59 * sit -
        work * (0.33 + 0.21 * sin(t * 4 + s)) -
        0.34 * reach -
        0.3 * hold
      hand.rotation.set(-0.13 + 0.12 * pace, -s * 0.13, s * 0.06)
      fingers.forEach((chain, i) => {
        const curl = (i === 4 ? 0.4 : 1) * (0.17 + 0.037 * i + 0.058 * sin(t * 2.1) + 0.72 * hold)
        chain.forEach((b, j) => (b.rotation.z = -s * curl * (j === 1 ? 1 : 0.73)))
      })
      thigh.rotation.set(
        -0.47 * s * step - 0.34 * lift - 1.66 * sit - 0.72 * work,
        0,
        s * (-0.082 + 0.14 * sit),
        'ZXY',
      )
      knee.rotation.x = 0.046 + 0.83 * lift + 0.12 * pace + 1.56 * sit + 1.12 * work
      ankle.rotation.x = -0.061 - 0.26 * lift + 0.14 * s * step - 0.26 * work
      toe.rotation.x = -0.21 * lift
    }
  }
  animate(0, 0, 'idle')
  return { root, animate, wrist: byName.hand_r }
}
