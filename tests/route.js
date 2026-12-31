// Reusable input-only playthrough. All destinations are approached by movement,
// including after a rewind. No part of the route sets positions or flags.
import assert from 'node:assert/strict'
import { BREAD as B, NOODLE as N } from './driver.js'
import { checkpoints, surfaces as floors, sweeps } from '../src/level.js'

const both = [B, N]

export function leap(d, role, id, x = floors[id].x, z = floors[id].z) {
  const floor = floors[id]
  d.move(role, { x, z }, { jump: true })
  d.until((s) => s.players[role].ground, 90, 'Airborne above ' + id)
  const p = d.game.players[role]
  assert.equal(p.floor, floor.id, `Player ${role} missed ${id}. ${d.context()}`)
  assert.equal(p.y, floor.y)
}

function select(d, section) {
  for (let i = 0; i < 4; i++) {
    if (d.game.players[N].section === section) return
    d.tap(N, 'skill')
  }
  assert.fail('Cannot select noodle section ' + section)
}

export function openBin(d) {
  d.tap(B, 'skill')
  assert.equal(d.game.players[B].form, 'fold')
  d.use(B, 'slot')
  d.use(N, 'fork')
  assert.ok(d.game.flags.open)
}

export function climbToTray(d, i) {
  d.move(i, { x: -3.6, z: 3.1 })
  leap(d, i, 'lid')
  leap(d, i, 'tin')
  leap(d, i, 'carton')
  leap(d, i, 'tray', 1.5)
}

export function unlockLadder(d) {
  d.tap(B, 'skill')
  d.move(B, 'socket')
  d.until((s) => s.flags.socket)
  d.use(N, 'pin')
  d.until((s) => s.flags.ladder)
}

export function climbToCounter(d, i) {
  d.move(i, { x: 3.8, z: -2.45 })
  leap(d, i, 'foldout')
  leap(d, i, 'wrap')
  leap(d, i, 'crate')
  leap(d, i, 'chop', -1.6, -9.2)
}

function bin(d) {
  openBin(d)
  for (const i of both) climbToTray(d, i)
  unlockLadder(d)
  for (const i of both) climbToCounter(d, i)
}

export function bridge(d) {
  d.move(B, { x: -2.5, z: -16.8 })
  leap(d, B, 'spoon', -2.5, -18.9)
  d.move(B, { x: -2.5, z: -22.8 })
  leap(d, B, 'press', -2.5, -25)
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
  bridge(d)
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
  for (const i of both) d.move(i, { x: i ? 2 : -2, z: checkpoints[3].z })
  d.until((s) => s.cp === 3)
}

function oven(d) {
  for (const i of both) {
    const x = i ? 2 : -2
    d.move(i, { x, z: -38 })
    d.until((s) => s.time % 5 < 0.2)
    d.move(i, { x, z: -46.7 })
    assert.equal(d.game.players[i].hard, 'baked')
  }
  for (const i of both) leap(d, i, 'board', i ? 2 : -2, checkpoints[4].z)
}

function drawer(d) {
  d.use(B, 'knife')
  assert.equal(d.game.players[B].form, 'cut')
  select(d, 1)
  d.use(N, 'boil')
  assert.equal(d.game.players[N].soft, 1)
  d.use(N, 'handle')
  d.until((s) => s.flags.drawer)
  for (const i of both) {
    const x = i ? 3.35 : 1.75
    d.move(i, { x, z: -54.8 })
    leap(d, i, 'drawer', x, -57.1)
    d.move(i, { x, z: -60.3 })
    leap(d, i, 'cooler', x, checkpoints[5].z)
  }
}

function ice(d) {
  d.move(B, 'freezeL')
  d.move(N, 'freezeR')
  d.until((s) => s.flags.ice)
  for (const i of both) {
    assert.equal(d.game.players[i].hard, 'frozen')
    d.move(i, { x: -1.8, z: -67 })
    leap(d, i, 'ice1', -1.8)
    d.move(i, { x: -1.15, z: -71.4 })
    leap(d, i, 'ice2', 1.5, -74.8)
    d.move(i, { x: 1.5, z: -75.9 })
    leap(d, i, 'grill', 1.5, checkpoints[6].z)
  }
}

function chefs(d) {
  for (const role of both) {
    for (const [index, z] of sweeps.entries()) {
      d.move(role, { x: -4.8, z: z + 2 })
      d.until((s) => s.chefs[index] >= 1)
      d.move(role, { x: -4.8, z: z - 2 })
    }
    d.move(role, { x: -3, z: checkpoints[7].z })
  }
}

function dinner(d) {
  for (const role of both) {
    const x = role ? 1.3 : -1.3
    d.move(role, { x, z: -92.35 })
    leap(d, role, 'plates', x, -95.6)
    d.move(role, role ? 'plateR' : 'plateL')
    if (role === B) assert.ok(!d.game.won, 'Both players must make it to the plate')
  }
  d.until((s) => s.won)
}

export const route = [bin, spatula, rollers, oven, drawer, ice, chefs, dinner]
