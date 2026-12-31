import test from 'node:test'
import assert from 'node:assert/strict'
import { Driver, BREAD, NOODLE } from './driver.js'
import { route } from './route.js'

test('the optional rinse slows bread, then an open oven dries and hardens it', () => {
  const d = new Driver(3)
  d.move(BREAD, 'spray')
  const bread = d.game.players[BREAD]
  assert.ok(bread.wet)
  assert.equal(bread.hard, '')
  d.hold(20, { x: 1 })
  assert.ok(bread.vx > 3.9 && bread.vx <= 4)
  route[3](d)
  assert.equal(bread.wet, false)
  assert.equal(bread.hard, 'baked')
  assert.equal(d.game.players[NOODLE].hard, 'baked')
})
