import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
for (const who of ['survivor', 'nia']) {
  test(who + ' full rig, skin weights, triangles and maps', () => {
    const dir = 'src/cast/'
    const { bones, parts } = JSON.parse(readFileSync(dir + who + '.json', 'utf8'))
    const parents = new Map<string, string>(bones.map(([k, p]: string[]) => [k, p]))
    assert.equal(parents.size, 58)
    for (const key of parents.keys()) {
      let p = key
      for (let j = 0; p !== 'Root'; j++) {
        assert.ok(j < 58 && parents.has(p), 'broken hierarchy ' + key)
        p = parents.get(p)!
      }
    }
    for (const side of ['l', 'r']) {
      for (const finger of ['thumb', 'index', 'middle', 'ring', 'pinky']) {
        for (let i = 1; i <= 3; i++) assert.ok(parents.has(finger + '_0' + i + '_' + side))
      }
      for (const joint of [
        'upperarm',
        'lowerarm',
        'hand',
        'thigh',
        'calf',
        'foot',
        'ball',
        'eye',
        'lid',
      ])
        assert.ok(parents.has(joint + '_' + side))
    }
    const data = readFileSync(dir + who + '.bin')
    let cursor = 0,
      blended = 0
    const weighted = new Set<number>()
    for (const [, mat, , n, m] of parts) {
      if (mat) assert.ok(existsSync(dir + mat + (mat === 'messy' ? '.png' : '.jpg')))
      assert.equal(m % 3, 0)
      for (let i = 0; i < 5 * n; i++) assert.ok(Number.isFinite(data.readFloatLE(cursor + 4 * i)))
      cursor += 20 * n
      for (let i = 0; i < n; i++) {
        let sum = 0,
          links = 0
        for (let j = 0; j < 4; j++) {
          const idx = data[cursor + 4 * i + j],
            w = data[cursor + n * 4 + 4 * i + j]
          assert.ok(idx < bones.length)
          sum += w
          if (w) {
            links++
            weighted.add(idx)
          }
        }
        assert.ok(Math.abs(sum - 255) <= 2)
        if (links > 1) blended++
      }
      cursor += 8 * n
      for (let k = 0; k < m; k++) assert.ok(data.readUInt16LE(cursor + 2 * k) < n)
      cursor += 2 * m
    }
    assert.equal(data.byteLength, cursor)
    assert.ok(blended > 6000)
    for (let i = 0; i < bones.length; i++)
      if (bones[i][0] !== 'Root') assert.ok(weighted.has(i), bones[i][0])
  })
}
