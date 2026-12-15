import test from 'node:test'
import assert from 'node:assert/strict'
import { Sim, restore, home, station } from '../src/sim'
import { height, waterAt, dist } from '../src/world'
const wait = (g: Sim, t: number) => {
  for (let i = 0; i < t * 10; i++) g.tick(0.1)
}
test('fresh character, crafting and companion with no path', () => {
  const g = new Sim(),
    s = g.s
  assert.equal(s.met, false)
  assert.equal(g.make('fire'), false)
  g.interact('nia')
  assert.ok(s.met)
  g.order('gather')
  wait(g, 34)
  assert.ok(s.inv.timber > 0)
  g.order('follow')
  s.nia = { x: 30, z: -70 }
  g.solids = [{ ...s.nia, r: 4 }]
  wait(g, 15)
  assert.ok(dist(s.nia, s.p) < 5)
})
test('boat can launch and make either shore at high and low water', () => {
  for (const t of [0, 150]) {
    const g = new Sim(),
      s = g.s
    s.t = t
    s.met = true
    s.inv.timber = 12
    s.inv.rope = 8
    s.inv.scrap = 6
    s.inv.tool = 1
    assert.ok(g.make('boat'))
    assert.ok(s.boat && height(s.boat.x, s.boat.z) < waterAt(t))
    s.p = { x: s.boat.x, z: s.boat.z }
    g.interact('boat')
    assert.ok(s.aboard)
    for (let i = 0; i < 700 && dist(s.p, station) > 18; i++) {
      s.heading = s.yaw = Math.atan2(station.x - s.p.x, s.p.z - station.z)
      g.move(0.08, 1, 0, false)
      g.tick(0.08)
    }
    assert.ok(dist(s.p, station) < 41)
    assert.ok(g.land())
    assert.ok(!s.aboard && height(s.p.x, s.p.z) > waterAt(s.t))
  }
})
test('save, log and storm state survive reload', () => {
  let g = new Sim()
  g.s.met = true
  g.order('camp')
  g.s.inv.timber = 5
  g.s.inv.palm = 6
  assert.ok(g.make('shelter'))
  wait(g, 300)
  g.interact('log')
  g.s.pinned = true
  const next = restore(JSON.stringify(g.s))
  assert.deepEqual(next, g.s)
  assert.ok(next?.log && next.revealed && next.shelter && next.job === 'camp')
  assert.equal(restore('no'), null)
  assert.equal(restore('{"v":1}'), null)
})
