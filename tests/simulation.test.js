import test from 'node:test'
import assert from 'node:assert/strict'
import { createGame, step, rewind } from '../src/sim.js'
import { checkpoints } from '../src/level.js'
import { Driver, BREAD as B, NOODLE as N } from './driver.js'
import {
  bellows,
  bridge,
  carve,
  charge,
  chill,
  exitMill,
  leap,
  loadSpatula,
  pot,
  reachCrank,
  route,
  select,
  shapeCrank,
  stove,
  valve,
  kitchenZ,
} from './route.js'

test('fresh start → plate without a reset, and deterministic input replay', (t) => {
  const d = new Driver()
  assert.equal(route.length, checkpoints.length)
  for (const [i, play] of route.entries()) {
    assert.equal(d.game.cp, i, d.context())
    play(d)
  }
  assert.equal(d.game.won, true)
  assert.deepEqual(d.failures, [])
  assert.deepEqual(
    d.visited,
    checkpoints.map((_, i) => i)
  )
  const replay = createGame()
  for (const inputs of d.log) step(replay, inputs, 1 / 60)
  assert.deepEqual(replay, d.game)
  t.diagnostic(
    `Reached plate in ${d.log.length} ticks (${(d.log.length / 60).toFixed(2)} s of simulated inputs)`
  )
})

for (const [cp, play] of route.entries()) {
  test(`rewind and complete checkpoint ${cp} • ${checkpoints[cp].title}`, () => {
    const d = new Driver(cp)
    const start = structuredClone(d.game)
    d.hold(20, { x: 1, jump: true, skill: true }, { z: -1, skill: true })
    rewind(d.game)
    assert.equal(d.game.cp, cp)
    assert.deepEqual(d.game.flags, start.flags)
    assert.deepEqual(d.game.players, start.players)
    play(d)
    if (cp === route.length - 1) assert.equal(d.game.won, true)
    else assert.equal(d.game.cp, cp + 1, d.context())
  })
}

test('character skills are edge-triggered and held keys do not cycle them', () => {
  const d = new Driver()
  assert.equal(d.game.players[B].form, 'normal')
  assert.equal(d.game.players[N].soft, 0)
  d.hold(120, { skill: true }, { skill: true })
  assert.equal(d.game.players[B].form, 'fold')
  assert.equal(d.game.players[N].section, 2)
  d.frame()
  d.tap(B, 'skill')
  assert.equal(d.game.players[B].form, 'roll')
  d.tap(B, 'skill')
  assert.equal(d.game.players[B].form, 'normal')
})

test('one character alone cannot open the trash lid or trigger a save', () => {
  const d = new Driver()
  d.use(B, 'slot')
  d.use(N, 'fork')
  assert.ok(!d.game.flags.open)
  d.hold(300, { z: -1 }, { z: -1 })
  assert.equal(d.game.cp, 0)
  assert.ok(!d.game.flags.open)
})

test('a dry slice cannot launch a noodle, and water alone does not trigger it', () => {
  const d = new Driver(1)
  d.move(N, { x: 1.24, z: -13.6 })
  d.move(N, 'launch')
  d.move(B, { x: 0, z: -14 })
  d.move(B, 'weight', { jump: true })
  d.hold(90)
  assert.ok(!d.game.players[B].wet)
  assert.equal(d.game.players[N].soft, 0)
  d.move(B, 'bowl')
  assert.ok(!d.game.flags.water && !d.game.players[B].wet)
  d.move(N, { x: 4.1, z: -13.6 })
  d.move(N, { x: 4.1, z: -11.15 })
  valve(d)
  d.move(N, 'launch')
  d.move(B, 'weight')
  d.hold(90)
  assert.ok(d.game.players[B].wet)
  assert.equal(d.game.players[N].soft, 0)
})

test('recover from an incorrect local toast using steam and still squeeze out water', () => {
  const d = new Driver(2)
  d.tap(N, 'skill')
  assert.equal(d.game.players[N].section, 2)
  charge(d)
  stove(d)
  d.use(N, 'fire')
  assert.equal(d.game.players[N].soft, 5)
  reachCrank(d)
  d.tap(N)
  d.hold(72)
  assert.ok(!d.game.flags.belt && d.game.players[B].wet)
  d.move(N, { x: 7, z: -41 })
  d.move(N, { x: 7, z: -39 })
  leap(d, N, 'steamBridge', 7, -36)
  d.move(N, { x: 7, z: -31.5 })
  select(d, 7)
  d.use(N, 'steam')
  assert.equal(d.game.players[N].soft, 7)
  shapeCrank(d)
  reachCrank(d)
  d.tap(N)
  exitMill(d)
  assert.equal(d.game.cp, 3)
})

test('all four boil selections change only the selected sections', () => {
  for (const section of [1, 2, 4, 7]) {
    const d = new Driver(4)
    carve(d)
    pot(d)
    select(d, section)
    d.tap(N)
    assert.equal(d.game.players[N].soft, section)
  }
})

test('locked mechanisms cannot be bypassed by simply running and jumping forward', () => {
  for (const cp of checkpoints.slice(0, -1).keys()) {
    for (const [x, z] of [
      [0, -1],
      [1, 0],
      [0, 1],
      [-1, 0],
      [1, 1],
      [1, -1],
      [-1, -1],
      [-1, 1],
    ]) {
      const d = new Driver(cp)
      for (let i = 0; i < 360; ++i) {
        const input = { x, z, jump: i % 43 === 0 }
        d.frame(input, input)
      }
      assert.equal(d.game.cp, cp, d.context())
      assert.equal(d.game.won, false)
    }
  }
})

test('random keyboard sequences stay deterministic through JSON snapshot round trips', () => {
  let seed = 420
  const random = (n) => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed % n
  }
  const key = () => ({
    x: random(3) - 1,
    z: random(3) - 1,
    jump: random(5) === 0,
    act: random(4) === 0,
    skill: random(7) === 0,
  })
  for (const cp of checkpoints.keys()) {
    const d = new Driver(cp)
    let mirror = createGame(cp)
    for (let i = 0; i < 60; ++i) {
      const a = key(),
        b = key()
      d.hold(12, a, b)
      for (let j = 0; j < 12; ++j) step(mirror, [a, b], 1 / 60)
      mirror = JSON.parse(JSON.stringify(mirror))
      assert.deepEqual(JSON.parse(JSON.stringify(d.game)), mirror)
    }
    assert.deepEqual(JSON.parse(JSON.stringify(d.game)), mirror)
  }
})

test('simultaneous latch presses work for both players on the same tick', () => {
  const d = new Driver()
  d.move(B, 'slot')
  d.move(N, 'fork')
  d.frame({ skill: true, act: true }, { act: true })
  assert.ok(d.game.flags.slot && d.game.flags.fork)
  assert.ok(!d.game.flags.open)
  d.until((s) => s.flags.open, 60)
})

test('rewinding during a launch cancels the pending flight and both actors can retry', () => {
  const d = new Driver(1)
  loadSpatula(d)
  d.until((s) => s.players[N].flight)
  rewind(d.game)
  d.hold(90)
  assert.ok(!d.game.flags.launched)
  assert.ok(!d.game.players[N].flight)
  assert.ok(!d.game.players[B].wet)
  route[1](d)
  assert.equal(d.game.cp, 2)
})

test('oven closes mid-crossing, rejects the attempt and allows both to retry', () => {
  const d = new Driver(3)
  bellows(d)
  d.until((s) => s.oven && s.ovenLeft < 0.6)
  d.hold(60, { x: 1 }, { x: 1 })
  assert.ok(!d.game.oven)
  for (const p of d.game.players) {
    assert.ok(!p.hard)
    assert.ok(p.x < 14)
  }
  route[3](d)
  assert.ok(d.game.flags.baked)
  assert.equal(d.game.players[N].soft, 0)
  d.tap(B, 'skill')
  assert.equal(d.game.players[B].form, 'normal')
})

test('falling after a joint freeze preserves the frozen material and the ice path', () => {
  const d = new Driver(5)
  chill(d)
  d.move(B, { x: 32.6, z: -24 })
  d.hold(43, { z: 1 })
  d.until((s) => s.sound === 'fall')
  assert.ok(d.game.flags.ice)
  assert.equal(d.game.players[B].hard, 'frozen')
  assert.equal(d.game.players[N].hard, 'frozen')
  route[5](d)
  assert.equal(d.game.cp, 6)
})

test('sweep returns only the caught actor and both can still finish', () => {
  const d = new Driver(9)
  d.move(B, { x: 28.5, z: kitchenZ(-10.7) })
  d.until((s) => s.chefs[0] < 29 && s.time % 5.2 < 3.9)
  for (let i = 0; i < 45 && d.game.sound !== 'caught'; ++i) d.single(B, { z: 1 })
  d.until((s) => s.sound === 'caught')
  assert.equal(d.game.sound, 'caught')
  assert.equal(d.game.players[B].z, checkpoints[9].z)
  assert.equal(d.game.players[N].action, '')
  route[9](d)
  route[10](d)
  assert.ok(d.game.won)
  const won = structuredClone(d.game)
  d.hold(60, { z: 1 }, { x: 1 })
  assert.deepEqual(d.game, won)
  rewind(d.game, 0)
  assert.equal(d.game.cp, 0)
  assert.ok(!d.game.won)
  assert.ok(!d.game.flags.open)
})

test('a noodle that falls after draining returns at the pipe exit, preserving the bridge', () => {
  const d = new Driver(1)
  loadSpatula(d)
  d.until((s) => s.players[N].ground && s.players[N].z < -19)
  d.tap(N)
  d.until((s) => s.flags.drain)
  d.hold(28, {}, { z: 1 })
  d.until((s) => s.sound === 'fall')
  assert.equal(d.game.players[N].z, checkpoints[2].z)
  assert.ok(d.game.flags.drain)
  bridge(d)
  assert.equal(d.game.cp, 2)
})

test('holding forward and repeating the old jump timing cannot bypass the bin climb', () => {
  const d = new Driver()
  for (let i = 0; i <= 200; ++i) {
    const pair = { z: -1, act: i === 34, jump: [52, 104, 156].includes(i) }
    d.frame({ ...pair, skill: pair.act }, pair)
  }
  assert.equal(d.game.cp, 0)
  assert.ok(!d.game.flags.ladder)
  assert.ok(d.game.players.every((p) => p.y < 0))
})
