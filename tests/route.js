// Reusable input-only playthrough. All destinations are approached by movement,
// including after a rewind. No part of the route sets positions or flags.
import assert from 'node:assert/strict'
import { BREAD as B, NOODLE as N } from './driver.js'
import { checkpoints, surfaces as floors } from '../src/level.js'

const both = [B, N]

export function leap(d, role, id, x = floors[id].x, z = floors[id].z) {
  const floor = floors[id]
  d.move(role, { x, z }, { jump: true })
  d.until((s) => s.players[role].ground, 90, 'Airborne above ' + id)
  const p = d.game.players[role]
  assert.equal(p.floor, floor.id, `Player ${role} missed ${id}. ${d.context()}`)
  assert.equal(p.y, floor.y)
}

export function select(d, section) {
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

export function loadSpatula(d) {
  d.use(N, 'tap')
  d.move(B, 'bowl')
  assert.ok(d.game.flags.water && d.game.players[B].wet)
  d.move(N, 'launch')
  d.move(B, 'weight', { jump: true })
}

function spatula(d) {
  loadSpatula(d)
  d.until((s) => s.players[N].floor === 'pot' && s.players[N].ground)
  assert.equal(d.game.players[N].soft, 7)
  d.tap(N)
  d.until((s) => s.flags.drain && s.players[N].ground)
  bridge(d)
}

export function charge(d) {
  d.move(B, { x: -7, z: -25.5 })
  d.move(B, 'ballast')
  d.until((s) => s.flags.pressure)
}

export function stove(d) {
  d.move(N, { x: 7, z: -25.8 })
  leap(d, N, 'stove', 7, -28.7)
}

export function shapeCrank(d) {
  select(d, 1)
  d.use(N, 'fire')
  assert.equal(d.game.players[N].soft, 6)
  select(d, 4)
  d.tap(N)
  assert.equal(d.game.players[N].soft, 2)
}

export function reachCrank(d) {
  d.move(N, { x: 7, z: -31.9 })
  leap(d, N, 'steamBridge', 7, -34.6)
  d.move(N, { x: 7, z: -41 })
  d.move(N, 'crank')
}

export function exitMill(d) {
  d.until((s) => s.flags.belt)
  d.move(B, { x: -7, z: -32.1 })
  leap(d, B, 'counterBridge', -7, -34.3)
  d.move(B, { x: -7, z: -37.1 })
  leap(d, B, 'westBank', -7, -39.4)
  d.move(B, { x: -5, z: -41 })
  leap(d, B, 'mill', -2.5)
  assert.ok(d.game.players[B].wet, 'Unrolled bread cannot be squeezed')
  d.tap(B, 'skill')
  d.tap(B, 'skill')
  d.until((s) => !s.players[B].wet && s.flags.dry)
  for (const i of both) d.move(i, { x: checkpoints[3].x, z: -42 })
  d.until((s) => s.cp === 3)
}

function rollers(d) {
  charge(d)
  stove(d)
  shapeCrank(d)
  reachCrank(d)
  d.tap(N)
  exitMill(d)
}

export function bellows(d) {
  d.move(B, 'feedL')
  d.move(N, 'feedR')
}

function oven(d) {
  bellows(d)
  for (const i of both) {
    const z = i ? -40 : -44
    d.until((s) => s.oven && s.ovenLeft > 2.7)
    d.move(i, { x: 21, z })
    assert.equal(d.game.players[i].hard, 'baked')
  }
  for (const i of both) leap(d, i, 'board', checkpoints[4].x, i ? -40.5 : -43.5)
}

export function carve(d) {
  d.move(B, { x: 24.5, z: -43.9 })
  leap(d, B, 'carver', 24.5, -46.8)
  d.use(B, 'knife')
  assert.equal(d.game.players[B].form, 'cut')
}

export function latch(d) {
  d.move(B, { x: 25.85, z: -48 })
  leap(d, B, 'shelf', 28.8, -48)
  d.move(B, { x: 30.9, z: -47 })
  leap(d, B, 'clamp', 33.7, -47)
  d.move(B, 'latch')
  d.until((s) => s.flags.latch)
}

export function pot(d) {
  d.move(N, { x: 24.5, z: -36 })
  d.move(N, { x: 25.9, z: -36 })
  leap(d, N, 'simmer', 28.6, -36)
  d.move(N, 'boil')
}

export function hook(d) {
  d.move(N, { x: 30.95, z: -36 })
  leap(d, N, 'pull', 33.5, -36)
  d.use(N, 'handle')
}

export function exitDrawer(d) {
  d.until((s) => s.flags.drawer)
  d.move(B, { x: 34.5, z: -44 })
  leap(d, B, 'pull', 34.5, -40)
  for (const i of both) {
    const x = i ? 33 : 32.5
    d.move(i, { x, z: -35 })
    leap(d, i, 'drawer', x, -32.2)
    d.move(i, { x, z: -30.1 })
    leap(d, i, 'cooler', x, checkpoints[5].z)
  }
}

function drawer(d) {
  carve(d)
  latch(d)
  pot(d)
  select(d, 1)
  d.tap(N)
  assert.equal(d.game.players[N].soft, 1)
  hook(d)
  exitDrawer(d)
}

export function chill(d) {
  d.move(B, 'freezeL')
  d.move(N, 'freezeR')
  d.until((s) => s.flags.ice)
}

function ice(d) {
  chill(d)
  for (const i of both) {
    assert.equal(d.game.players[i].hard, 'frozen')
    d.move(i, { x: 30, z: -23.65 })
    leap(d, i, 'ice1', 30)
    d.move(i, { x: 31.1, z: -19 })
    leap(d, i, 'ice2', 33.4, -16)
    d.move(i, { x: 33.4, z: -14.7 })
    leap(d, i, 'grill', 33.4, checkpoints[6].z)
  }
}

export function reachPan(d, role) {
  if (role === B) {
    d.move(B, { x: 27.15, z: -9.8 })
    leap(d, B, 'panL')
  } else {
    d.move(N, { x: 36.3, z: -9.8 })
    d.until((s) => s.chefs[0] < 30)
    d.move(N, { x: 37, z: -6.3 })
    leap(d, N, 'panR')
  }
}

export function flip(d, role) {
  const latch = role === B ? 'flipL' : 'flipR'
  const landing = role === B ? 'dishL' : 'dishR'
  d.tap(role)
  d.until((s) => s.flags[latch] && s.players[role].floor === landing && s.players[role].ground, 480)
}

function chefs(d) {
  for (const role of both) {
    reachPan(d, role)
    flip(d, role)
  }
  d.until((s) => s.flags.pass)
  for (const role of both) d.move(role, { x: role ? 35.9 : 28.1, z: checkpoints[7].z })
  d.until((s) => s.cp === 7)
}

function dinner(d) {
  for (const role of both) {
    const x = role ? 33.3 : 30.7
    d.move(role, { x, z: 1.25 })
    leap(d, role, 'plates', x, 4.4)
    d.move(role, role ? 'plateR' : 'plateL')
    if (role === B) assert.ok(!d.game.won, 'Both players must make it to the plate')
  }
  d.until((s) => s.won)
}

export const route = [bin, spatula, rollers, oven, drawer, ice, chefs, dinner]
