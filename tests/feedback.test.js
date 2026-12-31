import assert from 'node:assert/strict'
import test from 'node:test'
import { checkpoints } from '../src/level.js'
import { valve } from './route.js'
import { paddleLoad } from '../src/machinery.js'
import { createGame, step } from '../src/sim.js'
import { replay } from '../src/replay.js'
import { assertNoPuzzleAnswers } from './hud.js'
import { BREAD, NOODLE, Driver } from './driver.js'

test('a rejected interaction rattles and allows a new attempt without revealing the solution', () => {
  const d = new Driver()
  d.use(BREAD, 'slot')
  assert.equal(d.game.flags.slot, false)
  assert.equal(d.game.players[BREAD].action, 'rattle')
  assert.equal(d.game.players[BREAD].notice, undefined)
  d.hold(25)
  assert.equal(d.game.players[BREAD].action, '')
  d.tap(BREAD, 'skill')
  d.tap(BREAD)
  assert.equal(d.game.flags.slot, true)
})

test('the dial responds to load but reaches its limit only on launch', () => {
  const d = new Driver(1)
  const load = () => paddleLoad(d.game, d.game.time)
  d.move(BREAD, { x: -0.5, z: -15.5 })
  d.move(BREAD, 'weight')
  assert.equal(d.game.players[BREAD].wet, false)
  const dry = load()
  assert.ok(dry.occupied && !dry.seated)
  valve(d)
  d.move(BREAD, 'bowl')
  d.move(BREAD, 'weight')
  assert.ok(load().target > dry.target)
  d.move(NOODLE, 'launch')
  assert.ok(load().seated && load().target < 1)
  d.tap(BREAD, 'jump')
  d.until((s) => s.flags.launched)
  assert.equal(load().target, 1)
  assert.ok(load().kick > 0.2)
})

test('a first journey contains no instructions, objective markers or solutions in shared snapshots', () => {
  const s = createGame()
  const visited = new Set([s.cp])
  for (const input of replay()) {
    step(s, input)
    visited.add(s.cp)
    // This is the same JSON-safe state the room broadcasts. Sound and
    // animation identifiers are allowed. Copy and task pointers belong off it.
    const snapshot = JSON.stringify(s)
    assert.doesNotMatch(snapshot, /"(hint|notice|objective|tip|tag|prompt|solution|waypoint|arrow)"\s*:/i)
    assertNoPuzzleAnswers(snapshot)
  }
  assert.equal(visited.size, checkpoints.length)
  assert.ok(s.won)
})
