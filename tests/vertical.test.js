// Every setup here is reachable from a real save using buttons and directions.
// In particular, no test lifts a player onto a platform by mutating their pose.
import assert from 'node:assert/strict'
import test from 'node:test'
import { contains } from '../src/contacts.js'
import { binObstacles, binRadius, surfaces } from '../src/level.js'
import { BREAD as B, NOODLE as N, Driver } from './driver.js'
import {
  chill,
  kitchenZ,
  climbToCounter,
  climbToTins,
  climbToTray,
  leap,
  openBin,
  route,
  unlockLadder,
  wind,
} from './route.js'

test('both heroes land on every bin step in order and then on the counter', () => {
  const d = new Driver()
  route[0](d)
  for (const [i, landings] of d.landings.entries()) {
    const suffix = i ? 'R' : ''
    const ids = [
      'lid' + suffix,
      'tin' + suffix,
      'carton',
      'tray',
      'tray',
      'foldout' + suffix,
      'wrap' + suffix,
      'crate' + suffix,
      'chop',
    ]
    assert.deepEqual(
      landings.map((p) => p.floor),
      ids
    )
    for (const [index, p] of landings.entries()) {
      const q = surfaces[ids[index]]
      assert.equal(p.y, q.y)
      assert.ok(Math.abs(p.x - q.x) <= q.w / 2 + 0.2, 'Missed side of ' + q.id)
      assert.ok(Math.abs(p.z - q.z) <= q.d / 2 + 0.2, 'Missed edge of ' + q.id)
    }
  }
  assert.ok(d.game.flags.open && d.game.flags.wound && d.game.flags.ladder)
  assert.equal(d.game.cp, 1)
})

function reachTray() {
  const d = new Driver()
  openBin(d)
  climbToTins(d)
  wind(d)
  climbToTray(d)
  return d
}

test('the fork slips without the folded wedge and an interrupted pry loses progress', () => {
  const d = new Driver()
  d.together('slot', 'fork')
  d.tap(N)
  d.hold(90)
  assert.equal(d.game.flags.pry, 0)
  d.tap(B, 'skill')
  d.until((s) => s.flags.pry > 0.45)
  d.tap(N, 'jump')
  d.until((s) => s.players[N].ground)
  assert.ok(!d.game.flags.fork && !d.game.flags.open)
  assert.equal(d.game.flags.pry, 0)
  d.tap(N)
  d.until((s) => s.flags.open)
})

test('the ratchet needs forward rolling and the rigid pin to hold a partial stroke', () => {
  const d = new Driver()
  openBin(d)
  climbToTins(d)
  d.together('drumStart', 'pin')
  d.tap(N)
  d.move(B, 'drumEnd')
  assert.equal(d.game.flags.wind, 0, 'Flat bread must not turn the drum')
  d.hold(30)
  d.tap(B, 'skill')
  const residual = d.game.flags.wind
  d.move(B, 'drumStart')
  d.hold(12)
  assert.equal(d.game.flags.wind, residual, 'Rolling backwards must not drive the lift')
  d.move(B, { x: -4.96, z: -2.75 })
  assert.ok(d.game.flags.wind > 0 && d.game.flags.wind < 1)
  d.tap(N, 'jump')
  d.until((s) => s.players[N].ground)
  assert.ok(!d.game.flags.pin && !d.game.flags.wound)
  assert.equal(d.game.flags.wind, 0)
  d.move(B, 'drumStart')
  d.tap(N)
  d.move(B, { x: -4.96, z: -2.75 })
  d.hold(12)
  const first = d.game.flags.wind
  d.move(B, 'drumStart')
  assert.ok(d.game.flags.wind >= first && d.game.flags.wind < 1)
  d.move(B, { x: -4.96, z: -2.75 })
  d.until((s) => s.flags.wound)
  assert.equal(d.game.flags.wind, 1)
})

test('springs ignore input from below and unsynchronised jumps, then catch a joint landing', () => {
  const d = new Driver()
  openBin(d)
  d.together('socket', 'socketR')
  d.pair({ jump: true }, { jump: true })
  d.hold(90)
  assert.ok(!d.game.flags.ladder && !d.game.flags.socket)
  climbToTins(d)
  wind(d)
  climbToTray(d)
  d.hold(90)
  assert.ok(!d.game.flags.ladder && !d.game.flags.socket)
  d.tap(B, 'jump')
  d.until((s) => s.flags.springL > 0)
  d.until((s) => !s.flags.springL)
  d.tap(N, 'jump')
  d.until((s) => s.flags.springR > 0)
  d.until((s) => !s.flags.springR)
  assert.ok(!d.game.flags.ladder && !d.game.flags.socket)
  unlockLadder(d)
  climbToCounter(d, N)
  assert.equal(d.game.cp, 0, 'A single character must not advance the save')
  climbToCounter(d, B)
  assert.equal(d.game.cp, 1)
})

test('hugging the bin wall cannot lead around the locked steps', () => {
  for (const side of [-1, 1]) {
    const d = new Driver()
    for (let i = 0; i < 240; ++i) {
      const input = { x: i < 75 ? side : 0, z: -1, jump: i % 51 === 0 }
      d.frame(input, input)
      for (const p of d.game.players) {
        assert.ok(Math.hypot(p.x, p.z) <= binRadius + 0.01, d.context())
        if (!p.ground) continue
        assert.equal(p.floor, 'bin', d.context())
        // The shut lids and compressed carton are low enough to stand on.
        // Only accept their real footprint and current, locked height.
        if (p.y !== surfaces.bin.y) {
          const support = binObstacles.find(
            (q) => q.floor === 'bin' && !d.game.flags[q.unless] && q.top === p.y && contains(q, p.x, p.z, 0.08)
          )
          assert.ok(support && p.y < surfaces.lid.y, d.context())
        }
      }
    }
    assert.equal(d.game.cp, 0)
  }
})

test('a jump pressed a couple of frames after stepping off the lid can reach the tin', () => {
  const d = new Driver()
  openBin(d)
  d.move(B, { x: -4.6, z: 3.9 })
  leap(d, B, 'lid')
  d.hold(20)
  for (let i = 0; i < 40 && d.game.players[B].ground; ++i) d.single(B, { z: -1 })
  assert.ok(!d.game.players[B].ground)
  d.single(B, { z: -1 })
  d.single(B, { z: -1, jump: true })
  assert.ok(d.game.players[B].vy > 0, 'Jump grace period expired too soon')
  d.move(B, surfaces.tin)
  d.until((s) => s.players[B].ground)
  assert.equal(d.game.players[B].y, surfaces.tin.y)
})

test('a jump queued immediately before landing is consumed once, with no mid-air boost', () => {
  const d = new Driver()
  openBin(d)
  d.move(B, { x: -4.6, z: 3.9 })
  d.single(B, { z: -1, jump: true })
  d.hold(31, { z: -1 })
  const p = d.game.players[B]
  assert.ok(p.vy < 0 && !p.ground && p.y > surfaces.lid.y)
  d.single(B, { jump: true })
  assert.ok(p.vy < 0, 'Button must queue until a landing')
  d.until((s) => s.players[B].vy > 0, 12, 'Jump was lost before landing')
  d.until((s) => s.players[B].ground)
  assert.deepEqual(
    d.landings[B].map((p) => p.y),
    [surfaces.lid.y, surfaces.lid.y]
  )
})

test('the wet bread climbs onto the spoon, then jumps up to meet its partner', () => {
  const d = new Driver(1)
  route[1](d)
  const last = d.landings[B].slice(-2)
  assert.deepEqual(
    last.map((p) => p.y),
    [surfaces.spoon.y, surfaces.press.y]
  )
  assert.equal(d.game.players[N].y, surfaces.press.y)
})

test('drawer and frozen stepping stones carry both heroes through the elevation changes', () => {
  const d = new Driver(4)
  route[4](d)
  route[5](d)
  const paths = [
    ['carver', 'shelf', 'clamp', 'pull'],
    ['lowBoard', 'simmer', 'pull'],
  ]
  for (const [role, path] of d.landings.entries()) {
    const floors = [...paths[role], 'drawer', 'cooler', 'ice1', 'ice2', 'cistern']
    assert.deepEqual(
      path.map((p) => [p.floor, p.y]),
      floors.map((id) => [id, surfaces[id].y])
    )
    assert.ok(path.at(-3).x < 32 && path.at(-2).x > 32)
  }
})

test('a wet slice and its partner take different pressure bridges around the boiler', () => {
  const d = new Driver(2)
  route[2](d)
  for (const [role, ids] of [
    ['sump', 'counterBridge', 'westBank', 'mill', 'kiln'],
    ['stove', 'steamBridge', 'eastBank', 'kiln'],
  ].entries()) {
    const path = d.landings[role]
    assert.deepEqual(
      path.map((p) => p.floor),
      ids
    )
    assert.ok(path.every((p) => surfaces[p.floor].y === p.y))
  }
})

test('standing at the base of the serving plate cannot trigger a win', () => {
  const d = new Driver(10)
  d.hold(100, { z: 1 }, { z: 1 })
  assert.equal(d.game.won, false)
  assert.ok(d.game.players.every((p) => p.y === surfaces.service.y))
  route[10](d)
  assert.ok(d.game.won)
  assert.ok(d.game.players.every((p) => p.y === surfaces.plates.y))
})

test('a wrong-side landing cannot trap either player on the other tin', () => {
  for (const role of [B, N]) {
    const d = new Driver()
    const side = role ? -1 : 1
    const suffix = role ? '' : 'R'
    openBin(d)
    d.move(role, { x: side * 4.6, z: 4.08 })
    leap(d, role, 'lid' + suffix)
    d.move(role, { x: side * 4.9, z: 0.4 })
    leap(d, role, 'tin' + suffix)
    assert.ok(!d.game.players[role].binCan, 'Do not set a checkpoint at the wrong station')
    for (let i = 0; i < 29; i++) d.single(role, { x: -side })
    d.until((s) => s.players[role].floor === 'bin')
    d.move(role, { x: side * 2.53, z: 3.95 })
    climbToTins(d)
    assert.equal(d.game.players[B].binCan, 'tin')
    assert.equal(d.game.players[N].binCan, 'tinR')
    wind(d)
    assert.equal(d.game.flags.wind, 1)
  }
})

test('an early fall returns only the slipping player to their own tin', () => {
  const d = new Driver()
  openBin(d)
  climbToTins(d)
  d.tap(N)
  d.hold(27, { x: 1 })
  d.until((s) => s.sound === 'fall')
  assert.equal(d.game.players[B].floor, 'tin')
  assert.equal(d.game.players[N].floor, 'tinR')
  assert.ok(d.game.flags.pin && !d.game.flags.wound)
  wind(d)
  assert.ok(d.game.flags.wound)
})

test('one character reaching the plate starts no dinner timer', () => {
  const d = new Driver(10)
  d.move(B, { x: 30.7, z: kitchenZ(1.25) })
  leap(d, B, 'plates', 30.7, kitchenZ(4.4))
  d.move(B, 'plateL')
  d.hold(90)
  assert.equal(d.game.served, 0)
  assert.ok(!d.game.won)
  d.move(N, { x: 33.3, z: kitchenZ(1.25) })
  leap(d, N, 'plates', 33.3, kitchenZ(4.4))
  d.move(N, 'plateR')
  d.until((s) => s.won)
})

test('falling beyond the tray restores only that character to their own spring', () => {
  const d = reachTray()
  const partner = d.game.players[N]
  d.hold(30, { z: 1 })
  const partnerZ = partner.z
  d.until((s) => s.sound === 'fall')
  assert.equal(d.game.players[B].floor, 'tray')
  assert.ok(d.game.players[B].x < 0 && partner.x > 0)
  assert.ok(Math.abs(partner.z - partnerZ) < 0.01)
  assert.ok(!d.game.flags.ladder)
  unlockLadder(d)
  assert.ok(d.game.flags.ladder)
})

test('a running jump from the cooler with late input cannot bypass the first floe', () => {
  for (const delay of [0, 2, 4]) {
    const d = new Driver(5)
    chill(d)
    const p = d.game.players[N]
    // The second floe lines up directly ahead. Take off at full speed, after
    // leaving the ledge, to cover the maximum forward distance.
    for (let i = 0; i < 45 && p.ground; ++i) d.single(N, { z: 1 })
    assert.ok(!p.ground && d.game.flags.ice)
    d.hold(delay, {}, { z: 1 })
    d.single(N, { z: 1, jump: true })
    assert.ok(p.vy > 0)
    for (let i = 0; i < 120 && !p.ground; ++i) d.single(N, { z: 1 })
    assert.equal(p.floor, 'cooler')
    assert.equal(d.game.sound, 'fall')
    assert.equal(d.game.cp, 5)
  }
})

test('neither branch can span the raised pressure bridges before the partner enables them', () => {
  for (const delay of [0, 2, 4]) {
    const d = new Driver(2)
    d.move(B, { x: -7, z: -25.5 })
    // Approach the north lip just outside the pan. Neither approach supplies
    // a pressure charge long enough to lift the crossing.
    d.move(B, { x: -8.72, z: -31.5 })
    d.move(N, { x: 7, z: -25.8 })
    leap(d, N, 'stove', 7, -28.7)
    d.move(N, { x: 7, z: -31.4 })
    for (const role of [B, N]) {
      const p = d.game.players[role]
      for (let i = 0; i < 50 && p.ground; ++i) d.single(role, { z: -1 })
      assert.ok(!p.ground && !d.game.flags.pressure)
      for (let i = 0; i < delay; ++i) d.single(role, { z: -1 })
      d.single(role, { z: -1, jump: true })
      assert.ok(p.vy > 0)
      for (let i = 0; i < 120 && !p.ground; ++i) d.single(role, { z: -1 })
      assert.equal(p.floor, 'press')
      assert.equal(d.game.sound, 'fall')
    }
    assert.equal(d.game.cp, 2)
  }
})
