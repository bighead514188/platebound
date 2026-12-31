// Every setup here is reachable from a real save using buttons and directions.
// In particular, no test lifts a player onto a platform by mutating their pose.
import assert from 'node:assert/strict'
import test from 'node:test'
import { binClimb, binRadius, surfaces } from '../src/level.js'
import { BREAD as B, NOODLE as N, Driver } from './driver.js'
import { chill, climbToCounter, climbToTray, leap, openBin, route, unlockLadder } from './route.js'

test('both heroes land on every bin step in order and then on the counter', () => {
  const d = new Driver()
  route[0](d)
  const expected = [...binClimb.slice(1), surfaces.chop]
  for (const landings of d.landings) {
    assert.deepEqual(
      landings.map((p) => p.y),
      expected.map((q) => q.y)
    )
    for (const [i, p] of landings.entries()) {
      const q = expected[i]
      assert.ok(Math.abs(p.x - q.x) <= q.w / 2 + 0.2, 'Missed side of ' + q.id)
      assert.ok(Math.abs(p.z - q.z) <= q.d / 2 + 0.2, 'Missed edge of ' + q.id)
    }
  }
  assert.equal(d.game.cp, 1)
})

test('the upper ladder cannot be opened from below the tray or without a rolled partner', () => {
  const d = new Driver()
  openBin(d)
  d.tap(B, 'skill')
  d.move(B, 'socket')
  d.use(N, 'pin')
  assert.ok(!d.game.flags.ladder && !d.game.flags.socket)
  d.tap(B, 'skill')
  d.tap(B, 'skill')
  for (const role of [B, N]) climbToTray(d, role)
  d.use(N, 'pin')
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
        if (p.ground) assert.equal(p.y, surfaces.bin.y)
      }
    }
    assert.equal(d.game.cp, 0)
  }
})

test('a jump pressed a couple of frames after stepping off the lid can reach the tin', () => {
  const d = new Driver()
  openBin(d)
  d.move(B, { x: -3.6, z: 3.1 })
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
  d.move(B, { x: -3.6, z: 3.1 })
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
    const floors = [...paths[role], 'drawer', 'cooler', 'ice1', 'ice2', 'grill']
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
  const d = new Driver(7)
  d.hold(100, { z: 1 }, { z: 1 })
  assert.equal(d.game.won, false)
  assert.ok(d.game.players.every((p) => p.y === surfaces.service.y))
  route[7](d)
  assert.ok(d.game.won)
  assert.ok(d.game.players.every((p) => p.y === surfaces.plates.y))
})

test('falling beyond the tray restores only that character to the midpoint', () => {
  const d = new Driver()
  openBin(d)
  climbToTray(d, B)
  d.hold(24, { z: 1 })
  d.until((s) => s.sound === 'fall')
  assert.equal(d.game.players[B].floor, 'tray')
  assert.equal(d.game.players[N].floor, 'bin')
  assert.ok(!d.game.flags.ladder)
  climbToTray(d, N)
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
    d.move(B, { x: -8.75, z: -31.5 })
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
