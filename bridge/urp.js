import { coastDepth } from '../src/sky.ts'
// The Unity build has no THREE renderer. Only the deterministic simulation,
// projection math, DOM menus, sound and pose graph run in the Web template.
import * as T from 'three'
let graph,
  pose,
  scale = 1
const pos = new T.Vector3(),
  rot = new T.Quaternion(),
  size = new T.Vector3()
function unpack(m, buf, i) {
  m.decompose(pos, rot, size)
  buf[i] = pos.x
  buf[i + 1] = pos.y
  buf[i + 2] = -pos.z
  buf[i + 3] = -rot.x
  buf[i + 4] = -rot.y
  buf[i + 5] = rot.z
  buf[i + 6] = rot.w
  buf[i + 7] = size.x
  buf[i + 8] = size.y
  buf[i + 9] = size.z
}
function shown(o) {
  while (o) {
    if (!o.visible) return false
    o = o.parent
  }
  return true
}
function catalog(scene) {
  const dynamic = [],
    batches = []
  // First slots are bone world transforms in parent-first order. The render
  // slots reference them so each of the character's materials shares a skeleton.
  scene.traverse((o) => {
    if (o.isBone) dynamic.push({ o })
  })
  scene.traverse((o) => {
    if (!o.isMesh || o.material.transparent || o.renderOrder === 200) return
    if (o.isInstancedMesh && o.count !== 44) batches.push(o)
    else if (o.isInstancedMesh) for (let i = 0; i < o.count; i++) dynamic.push({ o, i })
    else dynamic.push({ o })
  })
  return { dynamic, batches }
}
const matrix = new T.Matrix4()
export function transfer(scene, camera, g, t, fire) {
  scene.updateMatrixWorld(true)
  if (!graph) {
    graph = catalog(scene)
    pose = new Float32Array(24 + graph.dynamic.length * 11)
    window.tidePose = pose
    if (import.meta.env.MODE === 'bake') window.bake = () => bake(graph)
  }
  unpack(camera.matrixWorld, pose, 0)
  pose[10] = g.water
  pose[11] = g.day
  pose[12] = g.storm
  pose[13] = t
  pose[14] = g.s.light ? 1 : 0
  pose[15] = scale
  pose[16] = fire.intensity
  pose[17] = fire.position.x
  pose[18] = fire.position.y
  pose[19] = -fire.position.z
  let off = 24
  for (const { o, i } of graph.dynamic) {
    pose[off] = shown(o) ? 1 : 0
    if (pose[off]) {
      if (i !== undefined) {
        o.getMatrixAt(i, matrix)
        matrix.premultiply(o.matrixWorld)
      }
      unpack(i === undefined ? o.matrixWorld : matrix, pose, off + 1)
    }
    off += 11
  }
}
export const stub = {
  shadowMap: {},
  setSize() {},
  setPixelRatio(v) {
    scale = v
  },
}
function bake({ dynamic, batches }) {
  const b = new ArrayBuffer(96 * 1024 * 1024),
    w = new DataView(b)
  let ptr = 0
  const int = (n) => {
    w.setInt32(ptr, n, true)
    ptr += 4
  }
  const float = (n) => {
    if (!Number.isFinite(n)) throw Error('Invalid vertex')
    w.setFloat32(ptr, n, true)
    ptr += 4
  }
  const byte = (n) => w.setUint8(ptr++, Math.round(255 * Math.max(0, Math.min(n, 1))))
  const geos = new Map()
  for (const { o } of [...dynamic, ...batches.map((o) => ({ o }))])
    if (!o.isBone && !geos.has(o.geometry)) geos.set(o.geometry, { id: geos.size, o })
  int(5505)
  int(geos.size)
  let leaves
  for (const [geo, { o }] of geos) {
    const { position: p, normal: n, color: c, uv: u } = geo.attributes
    const kind = o.isSkinnedMesh
      ? 6
      : o.material.map
        ? 1
        : o.renderOrder === 90
          ? 2
          : o.receiveShadow && o.parent.isScene
            ? 3
            : o.isInstancedMesh && o.count === 44
              ? 4
              : o.material.isMeshStandardMaterial
                ? 5
                : 0
    if (kind === 1) leaves = o.material.map.image.toDataURL().split(',')[1]
    int(kind)
    if (kind === 6) {
      const tex = o.material.map?.name || ''
      int(tex.length)
      for (const c of tex) w.setUint8(ptr++, c.charCodeAt(0))
      int(o.skeleton.bones.length)
      o.skeleton.bones.forEach((bone, i) => {
        const slot = dynamic.findIndex((d) => d.o === bone)
        if (slot < 0) throw Error('Missing joint')
        int(slot)
        // Bind bones are in model coordinates with identity rest rotations.
        const v = o.skeleton.boneInverses[i].elements
        float(v[12])
        float(v[13])
        float(-v[14])
      })
    }
    const ids = geo.index?.array || Uint32Array.from({ length: p.count }, (_, i) => i)
    const map = new Map()
    for (const i of ids) if (!map.has(i)) map.set(i, map.size)
    int(map.size)
    int(ids.length)
    for (const i of map.keys()) {
      float(p.getX(i))
      float(p.getY(i))
      float(-p.getZ(i))
      float(n?.getX(i) ?? 0)
      float(n?.getY(i) ?? 1)
      float(-(n?.getZ(i) ?? 0))
      float(u?.getX(i) ?? 0)
      float(kind === 6 ? u.getY(i) : 1 - (u?.getY(i) ?? 0))
      const col = o.material.color
      byte(c?.getX(i) ?? col?.r ?? 1)
      byte(c?.getY(i) ?? col?.g ?? 1)
      byte(c?.getZ(i) ?? col?.b ?? 1)
      byte(1)
      if (kind === 6) {
        for (let k = 0; k < 4; k++) w.setUint8(ptr++, geo.attributes.skinIndex.getComponent(i, k))
        for (let k = 0; k < 4; k++) float(geo.attributes.skinWeight.getComponent(i, k))
      }
    }
    for (let k = 0; k < ids.length; k += 3) {
      int(map.get(ids[k]))
      int(map.get(ids[k + 2]))
      int(map.get(ids[k + 1]))
    }
  }
  int(dynamic.length)
  for (const { o } of dynamic) {
    if (!o.isBone) {
      int(geos.get(o.geometry).id)
      continue
    }
    int(-1)
    int(dynamic.findIndex((d) => d.o === o.parent))
    int(o.name.length)
    for (const c of o.name) w.setUint8(ptr++, c.charCodeAt(0))
  }
  int(batches.length)
  for (const o of batches) {
    int(geos.get(o.geometry).id)
    int(o.count)
    const c = new T.Color(),
      v = new Float32Array(10)
    for (let i = 0; i < o.count; i++) {
      o.getMatrixAt(i, matrix)
      matrix.premultiply(o.matrixWorld)
      unpack(matrix, v, 0)
      v.forEach(float)
      if (o.instanceColor) o.getColorAt(i, c)
      float(c.r)
      float(c.g)
      float(c.b)
    }
  }
  window.blobBytes = new Uint8Array(b, 0, ptr)
  const depthBytes = coastDepth()
  let depth = ''
  for (let i = 0; i < depthBytes.length; i += 16384)
    depth += String.fromCharCode(...depthBytes.subarray(i, i + 16384))
  return { depth: btoa(depth), leaves, bytes: ptr, geos: geos.size, objects: dynamic.length, batches: batches.length }
}
