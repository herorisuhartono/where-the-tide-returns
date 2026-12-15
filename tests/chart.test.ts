import test from 'node:test'
import assert from 'node:assert/strict'
import { Sim, targets, home, station, islet } from '../src/sim'
import { guide } from '../src/chart'
test('unmet survivor stays on the crash beach on a solo trip', () => {
  const g = new Sim(),
    s = g.s
  const n = { ...s.nia }
  s.aboard = true
  s.boat = s.p = { x: 119, z: -173 }
  s.heading = 0
  assert.ok(g.land())
  assert.ok(!s.met)
  assert.deepEqual(g.s.nia, n)
})
test('the tracking button follows a physical item, not a prior collection', () => {
  const g = new Sim()
  const first = guide(g, 'timber').mark!
  g.interact(first.id)
  assert.notEqual(guide(g, 'timber').mark?.id, first.id)
})
test('a capsize by the main beach cannot unlock a trip to Relay Cay', () => {
  const g = new Sim(),
    s = g.s
  s.aboard = true
  s.boat = s.p = { x: 30, z: -123 }
  s.health = 0
  g.tick(0.1)
  assert.ok(!islet(s.p) && !s.visited)
})
test('Nia gives a route or warning before the first squall', () => {
  const g = new Sim()
  g.s.met = true
  g.s.t = 179
  g.wait(2)
  assert.ok(g.speakTime > 0)
})
test('a fleeing animal cannot keep damaging the player', () => {
  const g = new Sim()
  g.s.p = { ...g.s.animal }
  g.s.inv.fruit = 1
  g.tick(0.25)
  g.use('distract')
  g.wait(10)
  assert.equal(g.s.health, 100)
})

test('navigation markers lead to the locker and the log itself', () => {
  const g = new Sim()
  for (const id of ['salvage', 'log']) {
    const target = targets.find((o) => o.id === id)!
    const pin = guide(g, id).mark!
    assert.equal(pin.x, target.x)
    assert.equal(pin.z, target.z)
  }
})

test('exhaustion cannot move an unmet companion to the player’s camp', () => {
  const g = new Sim(),
    s = g.s
  const n = { ...s.nia }
  s.shelter = { x: -19, z: -75 }
  s.health = 0
  g.tick(0.05)
  assert.deepEqual(s.nia, n)
  assert.deepEqual(s.p, s.shelter)
})
