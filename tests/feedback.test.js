import assert from 'node:assert/strict'
import test from 'node:test'
import { paddleLoad } from '../src/machinery.js'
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
