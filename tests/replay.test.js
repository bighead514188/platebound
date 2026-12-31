import test from 'node:test'
import assert from 'node:assert/strict'
import { replay } from '../src/replay.js'
import { createGame, step } from '../src/sim.js'
import { checkpoints } from '../src/level.js'

test('the in-game demonstration reaches every checkpoint and serves the plate', () => {
  const s = createGame()
  const visited = new Set([0])
  for (const pair of replay()) {
    step(s, pair, 1 / 60)
    visited.add(s.cp)
  }
  assert.equal(visited.size, checkpoints.length)
  assert.equal(s.won, true)
})
