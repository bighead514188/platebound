// Reusable input-only playthrough. Each leg also works from its own save.
// Named destinations refer to the same physical locations as the meshes.
import assert from 'node:assert/strict'
import { BREAD as B, NOODLE as N } from './driver.js'
import { sweeps } from '../src/level.js'

const both = [B, N]

function jumpTo(d, role, z) {
  const x = d.game.players[role].x
  d.move(role, { x, z }, { jump: true })
  d.until((s) => s.players[role].ground)
}

function select(d, section) {
  for (let i = 0; i < 4; i++) {
    if (d.game.players[N].section === section) return
    d.tap(N, 'skill')
  }
  assert.fail('Cannot select noodle section ' + section)
}

function bin(d) {
  d.tap(B, 'skill')
  assert.equal(d.game.players[B].form, 'fold')
  d.use(B, 'slot')
  d.use(N, 'fork')
  assert.ok(d.game.flags.open)
  for (const i of both) {
    d.move(i, { x: i ? 2 : -2, z: -2.5 })
    jumpTo(d, i, -4.9)
    jumpTo(d, i, -7.4)
    jumpTo(d, i, -9.5)
  }
}

function spatula(d) {
  d.move(B, 'bowl')
  assert.ok(d.game.players[B].wet)
  d.move(N, 'launch')
  d.move(B, 'weight', { jump: true })
  d.until((s) => s.players[N].ground && s.players[N].z < -19)
  assert.equal(d.game.players[N].soft, 7)
  d.tap(N)
  d.until((s) => s.flags.drain && s.players[N].ground && s.players[N].z < -23.5)
  d.move(B, { x: -2.5, z: -25 })
}

function rollers(d) {
  select(d, 1)
  d.use(N, 'fire')
  assert.equal(d.game.players[N].soft, 6)
  select(d, 4)
  d.tap(N)
  assert.equal(d.game.players[N].soft, 2)
  d.use(N, 'crank')
  d.tap(B, 'skill')
  d.tap(B, 'skill')
  d.move(B, 'rollers')
  d.until((s) => !s.players[B].wet)
  for (const i of both) d.move(i, { x: i ? 2 : -2, z: -37 })
}

function oven(d) {
  for (const i of both) {
    const x = i ? 2 : -2
    d.move(i, { x, z: -38 })
    d.until((s) => s.time % 5 < 0.2)
    d.move(i, { x, z: -45 })
    assert.equal(d.game.players[i].hard, 'baked')
  }
  for (const i of both) d.move(i, { x: i ? 2 : -2, z: -49 })
}

function drawer(d) {
  d.use(B, 'knife')
  assert.equal(d.game.players[B].form, 'cut')
  select(d, 1)
  d.use(N, 'boil')
  assert.equal(d.game.players[N].soft, 1)
  d.use(N, 'handle')
  d.until((s) => s.flags.drawer)
  for (const i of both) d.move(i, { x: i ? 1 : -1, z: -62.5 })
}

function ice(d) {
  d.move(B, 'freezeL')
  d.move(N, 'freezeR')
  d.until((s) => s.flags.ice)
  for (const i of both) {
    assert.equal(d.game.players[i].hard, 'frozen')
    d.move(i, { x: -1, z: -67 })
    jumpTo(d, i, -70.8)
    d.move(i, { x: 1, z: -71.4 })
    jumpTo(d, i, -75)
    d.move(i, { x: 1, z: -75.9 })
    jumpTo(d, i, -79.5)
  }
}

function chefs(d) {
  for (const role of both) {
    for (const [index, z] of sweeps.entries()) {
      d.move(role, { x: -4.8, z: z + 2 })
      d.until((s) => s.chefs[index] >= 1)
      d.move(role, { x: -4.8, z: z - 2 })
    }
    d.move(role, { x: -3, z: -92.5 })
  }
}

function dinner(d) {
  d.move(B, 'plateL')
  assert.ok(!d.game.won, 'Both players must make it to the plate')
  d.move(N, 'plateR')
  d.until((s) => s.won)
}

export const route = [bin, spatula, rollers, oven, drawer, ice, chefs, dinner]
