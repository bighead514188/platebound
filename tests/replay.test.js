import test from 'node:test'
import assert from 'node:assert/strict'
import { replay } from '../src/replay.js'
import { createGame, step } from '../src/sim.js'
import { checkpoints } from '../src/level.js'
import { Driver } from './driver.js'
import { route } from './route.js'

test('the recorded duet matches the current route, reaches all saves and serves the plate', () => {
  const reference = new Driver()
  for (const play of route) play(reference)
  const s = createGame()
  const visited = new Set([0])
  let frame = 0
  for (const pair of replay()) {
    assert.deepEqual(pair, reference.log[frame], `Replay diverged at frame ${frame}. Run npm run record.`)
    step(s, pair, 1 / 60)
    visited.add(s.cp)
    frame++
  }
  assert.equal(frame, reference.log.length)
  assert.equal(visited.size, checkpoints.length)
  assert.deepEqual(s, reference.game)
  assert.equal(s.won, true)
})

test('the route stays playable at the room snapshot rate with concurrent controls', () => {
  const d = new Driver(0, 3)
  for (const [cp, play] of route.entries()) {
    const first = d.log.length
    play(d)
    const simultaneous = d.log
      .slice(first)
      .filter((pair) => pair.every((key) => key.x || key.z || key.act || key.jump || key.skill))
    assert.ok(simultaneous.length >= 12, 'No shared input window in CP' + cp)
  }
  assert.deepEqual(
    d.visited,
    checkpoints.map((_, i) => i)
  )
  assert.deepEqual(d.failures, [])
  assert.ok(d.game.won)
})
