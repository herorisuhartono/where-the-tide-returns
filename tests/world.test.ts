import test from 'node:test'
import assert from 'node:assert/strict'
import { height, waterAt } from '../src/world'
test('persistent dry land and deep channel', () => {
  for (const [x, z] of [
    [0, -78],
    [130, -205],
    [-122, -105],
  ])
    assert.ok(height(x, z) > 1)
  assert.ok(height(75, -150) < -2)
})
test('spit dries at ebb and floods completely', () => {
  for (let i = 0; i < 101; i++) {
    const y = height(-60 - (62 * i) / 100, -61 - (44 * i) / 100)
    assert.ok(y > waterAt(0))
    if (i === 60) assert.ok(y < waterAt(150) - 0.5)
  }
})
