import test from 'node:test'
import assert from 'node:assert/strict'
import { Sim, home, station, targets, shoal, restore, bearing, wrap, islet } from '../src/sim'
import { nearby } from '../src/chart'
import { Point, height, dist, clamp } from '../src/world'

// Exercise the simulation without scene meshes. Steering uses the same throttle,
// turn rate and tides as play. Positions are only set when arranging a fixture.
const dt = 0.05
function walk(g: Sim, to: Point, seconds = 25, stop = 0.65) {
  assert.equal(g.s.aboard, false)
  for (let i = 0; i < seconds / dt && dist(g.s.p, to) > stop; i++) {
    g.s.yaw = bearing(g.s.p, to)
    g.move(dt, 1, 0, false)
    g.tick(dt)
  }
  return dist(g.s.p, to)
}
function sail(g: Sim, to: Point, seconds: number) {
  const s = g.s
  assert.equal(s.aboard, true)
  for (let i = 0; i < seconds / dt; i++) {
    const turn = wrap(bearing(s.p, to) - s.heading)
    g.move(dt, Math.abs(turn) < 0.3 ? 1 : 0, clamp(turn / (dt * 1.42), -1, 1), false)
    g.tick(dt)
  }
}
function reload(g: Sim) {
  const copy = restore(JSON.stringify(g.s))
  assert.deepEqual(copy, g.s)
  assert.ok(copy)
  return new Sim(copy)
}
const target = (id: string) => targets.find((o) => o.id === id)!

test('stranded at wreck through high tide, walk back on the next ebb', () => {
  const g = new Sim(),
    neck = { x: -60, z: -61 }
  g.s.p = { ...neck }
  assert.ok(walk(g, shoal, 34) < 1)
  g.wait(150 - g.s.t)
  assert.ok(walk(g, neck, 15) > 60, 'shoal should be cut off at high water')
  g.wait(300 - g.s.t)
  assert.ok(walk(g, neck, 34) < 1)
  assert.equal(g.s.rescues, 0)
})

test('rising water on the spit redirects to safety without erasing inventory', () => {
  const g = new Sim()
  g.s.p = { x: -91, z: -83 }
  const before = { ...g.s.inv }
  g.wait(150)
  assert.ok(height(g.s.p.x, g.s.p.z) > g.water)
  assert.deepEqual(g.s.inv, before)
  assert.equal(g.s.rescues, 0)
})

for (const phase of [0, 150])
  test('launch, reload at sea, land, get log, reboard, return from tide phase ' + phase, () => {
    let g = new Sim()
    g.s.t = phase
    g.s.met = true
    Object.assign(g.s.inv, { timber: 12, rope: 4, scrap: 4, tool: 1 })
    assert.ok(g.make('boat'))
    assert.ok(g.s.boat)
    assert.ok(walk(g, g.s.boat, 16, 8) <= 8)
    assert.equal(nearby(g)?.id, 'boat')
    g.interact('boat')
    sail(g, station, 10)
    assert.equal(g.land(), false, 'cannot disembark in the open channel')
    g = reload(g)
    sail(g, station, 22)
    assert.equal(nearby(g)?.id, 'boat')
    assert.ok(g.land())
    assert.ok(islet(g.s.p))
    assert.ok(walk(g, target('log')) < 1)
    assert.equal(nearby(g)?.id, 'log')
    g.interact('log')
    g.s.pinned = true
    g.wait(phase + 150 - g.s.t) // Allow a complete tidal change before reboarding.
    g = reload(g)
    assert.ok(g.s.boat)
    assert.ok(walk(g, g.s.boat, 16, 8) <= 8)
    assert.equal(nearby(g)?.id, 'boat')
    g.interact('boat')
    sail(g, { x: 41, z: -76 }, 35) // Use open beach east of the aircraft.
    assert.equal(nearby(g)?.id, 'boat')
    assert.ok(g.land())
    assert.ok(walk(g, home) < 1)
    assert.ok(g.s.visited && g.s.log && g.s.pinned && g.s.returned)
    assert.equal(g.s.rescues, 0)
    assert.equal(g.s.salvage, false, 'optional wreck not required')
    assert.equal(g.s.radio, false, 'optional storm crate not required')
  })

test('squall reveals a permanent, single-use crate and Nia stores rainwater', () => {
  let g = new Sim()
  const crate = target('crate')
  g.interact('nia')
  g.order('camp')
  assert.equal(g.active(crate), false)
  g.wait(219)
  assert.equal(g.storm, 1)
  g = reload(g)
  g.wait(81)
  assert.equal(g.storm, 0)
  assert.ok(g.s.inv.bottle > 1)
  assert.equal(g.active(crate), true)
  g.wait(310)
  assert.equal(g.active(crate), true)
  g.s.p = { x: crate.x, z: crate.z }
  g.interact('crate')
  g = reload(g)
  assert.equal(g.active(crate), false)
  assert.equal(g.s.inv.scrap, 3)
})

test('warning precedes boar damage, food distraction buys time, retreat is safe', () => {
  const g = new Sim(),
    s = g.s
  s.met = true
  s.p = { x: s.animal.x - 5, z: s.animal.z }
  s.inv.fruit = 1
  g.wait(2)
  assert.ok(s.warned && s.angry > 0)
  assert.equal(s.health, 100)
  assert.ok(g.use('distract'))
  assert.equal(s.inv.fruit, 0)
  g.wait(3)
  assert.ok(dist(s.animal, s.p) > 10)
  assert.equal(s.health, 100)
  assert.equal(s.angry, 0)
  const retreat = new Sim()
  retreat.s.p = { x: 30, z: -70 }
  retreat.wait(1)
  assert.ok(retreat.s.warned)
  assert.ok(walk(retreat, home) < 1)
  assert.equal(retreat.s.health, 100)
  assert.equal(retreat.s.angry, 0)
})

test('hunt, cook and eat after save; unlit fire consumes no food', () => {
  const g = new Sim(),
    s = g.s
  s.p = { x: s.animal.x - 1.8, z: s.animal.z }
  s.yaw = bearing(s.p, s.animal)
  s.inv.tool = 1
  g.strike()
  for (let i = 0; i < 12; i++) g.tick(dt)
  g.strike()
  assert.equal(s.animalHP, 0)
  g.interact('animal')
  assert.equal(s.inv.raw, 4)
  assert.ok(walk(g, home) < 1)
  Object.assign(s.inv, { timber: 3, stone: 3 })
  assert.ok(g.make('fire'))
  s.fuel = 0
  assert.equal(g.use('cook'), false)
  assert.equal(s.inv.raw, 4)
  assert.ok(g.use('fuel'))
  assert.ok(g.use('cook'))
  assert.equal(s.inv.raw, 3)
  const saved = reload(g)
  assert.equal(saved.s.inv.meal, 1)
  assert.ok(saved.use('eat'))
  assert.equal(saved.s.inv.meal, 0)
  assert.ok(saved.s.hunger > s.hunger)
})

test('failed inland boat craft spends no materials', () => {
  const g = new Sim()
  g.s.p = { x: 0, z: 0 }
  Object.assign(g.s.inv, { timber: 12, rope: 4, scrap: 4, tool: 1 })
  const before = { ...g.s.inv }
  assert.equal(g.make('boat'), false)
  assert.deepEqual(g.s.inv, before)
  assert.equal(g.s.boat, null)
})

test('grounded beside the aircraft can make the shore at a falling tide', () => {
  const g = new Sim(),
    s = g.s
  s.t = 192
  s.p = { x: 23.07, z: -99.7 }
  s.boat = { ...s.p }
  s.aboard = true
  assert.ok(g.canLand())
  assert.ok(g.land())
  assert.equal(nearby(g)?.id, 'boat')
})
test('wildlife can be harvested just once', () => {
  const g = new Sim()
  g.s.animalHP = 0
  g.interact('animal')
  g.interact('animal')
  assert.equal(g.s.inv.raw, 4)
})
