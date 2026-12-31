import test from 'node:test'
import assert from 'node:assert/strict'
import { createGame, step, rewind, hint, prompt, target } from '../src/sim.js'
import { checkpoints } from '../src/level.js'
import { Driver, BREAD as B, NOODLE as N } from './driver.js'
import { route } from './route.js'

test('fresh start → plate without a reset, and deterministic input replay', (t) => {
  const d = new Driver()
  assert.equal(route.length, checkpoints.length)
  for (const [i, play] of route.entries()) {
    assert.equal(d.game.cp, i, d.context())
    play(d)
  }
  assert.equal(d.game.won, true)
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
  d.move(N, 'launch')
  d.move(B, { x: 0, z: -14 })
  d.move(B, 'weight', { jump: true })
  d.hold(90)
  assert.ok(!d.game.players[B].wet)
  assert.equal(d.game.players[N].soft, 0)
  d.move(B, 'bowl')
  d.move(B, 'weight')
  d.hold(90)
  assert.ok(d.game.players[B].wet)
  assert.equal(d.game.players[N].soft, 0)
})

test('recover from an incorrect local toast using steam and still squeeze out water', () => {
  const d = new Driver(2)
  d.tap(N, 'skill')
  assert.equal(d.game.players[N].section, 2)
  d.use(N, 'fire')
  assert.equal(d.game.players[N].soft, 5)
  d.use(N, 'crank')
  d.move(B, 'rollers')
  assert.ok(d.game.players[B].wet)
  d.tap(N, 'skill')
  d.tap(N, 'skill')
  d.use(N, 'steam')
  assert.equal(d.game.players[N].soft, 7)
  route[2](d)
  assert.equal(d.game.cp, 3)
})

test('all four boil selections change only the selected sections', () => {
  for (const section of [1, 2, 4, 7]) {
    const d = new Driver(4)
    for (let i = 0; i < 3 && d.game.players[N].section !== section; i++) d.tap(N, 'skill')
    d.use(N, 'boil')
    assert.equal(d.game.players[N].soft, section)
  }
})

test('locked mechanisms cannot be bypassed by simply running and jumping forward', () => {
  for (const cp of [0, 1, 2, 4, 5]) {
    const d = new Driver(cp)
    for (let i = 0; i < 360; ++i) {
      const input = { z: -1, jump: i % 43 === 0 }
      d.frame(input, input)
    }
    assert.equal(d.game.cp, cp, d.context())
    assert.equal(d.game.won, false)
  }
})

test('random keyboard sequences stay finite, serializable and independent of HUD queries', () => {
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
    const mirror = createGame(cp)
    for (let i = 0; i < 60; ++i) {
      const a = key(),
        b = key()
      d.hold(12, a, b)
      for (let j = 0; j < 12; ++j) step(mirror, [a, b], 1 / 60)
      const remote = JSON.parse(JSON.stringify(d.game))
      for (const role of [B, N]) {
        for (const query of [hint, prompt, target]) {
          assert.deepEqual(query(d.game, role), query(remote, role))
        }
      }
    }
    assert.deepEqual(d.game, mirror)
  }
})

test('simultaneous latch presses work for both players on the same tick', () => {
  const d = new Driver()
  d.move(B, 'slot')
  d.move(N, 'fork')
  d.frame({ skill: true, act: true }, { act: true })
  assert.ok(d.game.flags.open)
})

test('rewinding during a launch cancels the pending flight and both actors can retry', () => {
  const d = new Driver(1)
  d.move(B, 'bowl')
  d.move(N, 'launch')
  d.move(B, 'weight', { jump: true })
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
  d.hold(135)
  d.hold(60, { z: -1 }, { z: -1 })
  assert.ok(!d.game.oven)
  for (const p of d.game.players) {
    assert.ok(!p.hard)
    assert.ok(p.z > -39.5)
  }
  route[3](d)
  assert.ok(d.game.flags.baked)
  assert.equal(d.game.players[N].soft, 0)
  d.tap(B, 'skill')
  assert.equal(d.game.players[B].form, 'normal')
})

test('falling before the second player is frozen keeps the first player frozen', () => {
  const d = new Driver(5)
  d.move(B, 'freezeL')
  assert.ok(!d.game.flags.ice)
  d.hold(72, { z: -1 })
  d.until((s) => s.sound === 'fall')
  assert.equal(d.game.players[B].hard, 'frozen')
  assert.equal(d.game.players[N].hard, '')
  route[5](d)
  assert.equal(d.game.cp, 6)
})

test('sweep returns only the caught actor and both can still finish', () => {
  const d = new Driver(6)
  d.hold(83, { z: -1 })
  assert.equal(d.game.sound, 'caught')
  assert.equal(d.game.players[B].z, checkpoints[6].z)
  assert.equal(d.game.players[N].action, '')
  route[6](d)
  route[7](d)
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
  d.move(B, 'bowl')
  d.move(N, 'launch')
  d.move(B, 'weight', { jump: true })
  d.until((s) => s.players[N].ground && s.players[N].z < -19)
  d.tap(N)
  d.until((s) => s.flags.drain)
  d.hold(28, {}, { z: 1 })
  d.until((s) => s.sound === 'fall')
  assert.equal(d.game.players[N].z, checkpoints[2].z)
  assert.ok(d.game.flags.drain)
  d.move(B, { x: -2.5, z: -25 })
  assert.equal(d.game.cp, 2)
})

test('holding forward between bin jumps does not slip under the final counter', () => {
  const d = new Driver()
  for (let i = 0; i <= 200; ++i) {
    const pair = { z: -1, act: i === 34, jump: [52, 104, 156].includes(i) }
    d.frame({ ...pair, skill: pair.act }, pair)
  }
  assert.equal(d.game.cp, 1)
  assert.ok(d.game.players.every((p) => p.ground && p.y === 0))
})
