import * as T from 'three'

// Frustum-test each piece in an instanced batch. Preserve the original transforms
// and only send new buffers when the compacted list actually changes.
export function visibleBatches(scene: T.Scene) {
  const frustum = new T.Frustum(),
    vp = new T.Matrix4(),
    ball = new T.Sphere()
  const runs: (() => void)[] = []
  for (const item of scene.children) {
    if (!(item instanceof T.InstancedMesh) || !item.instanceColor || item.count < 2) continue
    const geom = item.geometry
    geom.computeBoundingSphere()
    const original = item.instanceMatrix.array.slice(),
      colors = item.instanceColor.array.slice()
    const used = new Int32Array(item.count).fill(-1),
      count = item.count
    const trans = new T.Matrix4()
    const bounds = Array.from({ length: count }, (_, i) => {
      trans.fromArray(original, i * 16)
      return (geom.boundingSphere as T.Sphere).clone().applyMatrix4(trans)
    })
    const pebble = count > 2500
    item.frustumCulled = false
    runs.push(() => {
      let n = 0,
        dirty = false
      for (let i = 0; i < count; i++) {
        ball.copy(bounds[i])
        if (pebble && ball.center.distanceToSquared(eye) > 33 * 33) continue
        if (!frustum.intersectsSphere(ball)) continue
        if (used[n] !== i) {
          dirty = true
          used[n] = i
          const v = item.instanceMatrix.array,
            c = item.instanceColor!.array
          for (let k = 0; k < 16; k++) v[n * 16 + k] = original[i * 16 + k]
          for (let k = 0; k < 3; k++) c[n * 3 + k] = colors[i * 3 + k]
        }
        n++
      }
      item.count = n
      item.visible = n > 0
      if (dirty) {
        item.instanceMatrix.needsUpdate = true
        item.instanceColor!.needsUpdate = true
      }
    })
  }
  const eye = new T.Vector3()
  return (camera: T.PerspectiveCamera) => {
    camera.updateMatrixWorld()
    eye.copy(camera.position)
    frustum.setFromProjectionMatrix(
      vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    )
    for (const f of runs) f()
  }
}
