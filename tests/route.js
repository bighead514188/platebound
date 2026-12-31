// Reusable input-only playthrough. All destinations are approached by movement,
// including after a rewind. No part of the route sets positions or flags.
import assert from 'node:assert/strict'
import { BREAD as B, NOODLE as N } from './driver.js'
import { checkpoints, spots, surfaces as floors } from '../src/level.js'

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

export function leapBoth(d, left, right, destL = floors[left], destR = floors[right]) {
  d.together(destL, destR, { jump: true })
  d.until((s) => s.players.every((p) => p.ground), 90, 'Paired landing')
  for (const [role, floor] of [left, right].entries()) {
    const p = d.game.players[role]
    assert.equal(p.floor, floor, `Player ${role} missed ${floor}. ${d.context()}`)
    assert.equal(p.y, floors[floor].y)
  }
}

export function openBin(d) {
  d.tap(B, 'skill')
  assert.equal(d.game.players[B].form, 'fold')
  d.together('slot', 'fork')
  d.tap(N)
  d.until((s) => s.flags.open, 60)
}

export function climbToTins(d) {
  d.together({ x: -4.6, z: 3.9 }, { x: 4.6, z: 3.9 })
  leapBoth(d, 'lid', 'lidR')
  d.together({ x: -4.9, z: 0.4 }, { x: 4.9, z: 0.4 })
  leapBoth(d, 'tin', 'tinR')
}

export function wind(d) {
  d.together('drumStart', 'pin')
  d.pair({ skill: true }, { act: true })
  assert.equal(d.game.players[B].form, 'roll')
  assert.equal(d.game.flags.pin, true)
  d.move(B, 'drumEnd')
  d.until((s) => s.flags.wound, 30)
  d.tap(B, 'skill')
  assert.equal(d.game.players[B].form, 'normal')
}

export function climbToTray(d) {
  d.together({ x: -3.45, z: -2.75 }, { x: 3.45, z: -2.75 })
  leapBoth(d, 'carton', 'carton', { x: -0.88, z: -2.75 }, { x: 0.88, z: -2.75 })
  d.together({ x: -0.62, z: -1.78 }, { x: 0.62, z: -1.78 })
  leapBoth(d, 'tray', 'tray', { x: -0.62, z: 0.53 }, { x: 0.62, z: 0.53 })
  d.together('socket', 'socketR')
}

export function unlockLadder(d) {
  d.pair({ jump: true }, { jump: true })
  d.until((s) => s.flags.ladder, 100)
}

export function climbToCounter(d, role) {
  const side = role ? 1 : -1
  const suffix = role ? 'R' : ''
  d.move(role, { x: 2 * side, z: 1.35 })
  leap(d, role, 'foldout' + suffix)
  d.move(role, { x: 5.24 * side, z: 0.8 })
  leap(d, role, 'wrap' + suffix)
  d.move(role, { x: 4.25 * side, z: -3.3 })
  leap(d, role, 'crate' + suffix)
  leap(d, role, 'chop', 2.55 * side, -9.4)
}

function bin(d) {
  openBin(d)
  climbToTins(d)
  wind(d)
  climbToTray(d)
  unlockLadder(d)
  d.together({ x: -2, z: 1.35 }, { x: 2, z: 1.35 })
  leapBoth(d, 'foldout', 'foldoutR')
  d.together({ x: -5.24, z: 0.8 }, { x: 5.24, z: 0.8 })
  leapBoth(d, 'wrap', 'wrapR')
  d.together({ x: -4.25, z: -3.3 }, { x: 4.25, z: -3.3 })
  leapBoth(d, 'crate', 'crateR')
  leapBoth(d, 'chop', 'chop', { x: -2.55, z: -9.4 }, { x: 2.55, z: -9.4 })
}

export function offset(id, dz = 0, dx = 0) {
  return { x: spots[id].x + dx, z: spots[id].z + dz }
}

export function valve(d) {
  d.use(N, offset('tap', 0.82))
  d.move(N, offset('tap', 0, 1.15))
}

export function bridge(d) {
  d.move(B, { x: -2.5, z: -16.8 })
  leap(d, B, 'spoon', -2.5, -18.9)
  d.move(B, { x: -2.5, z: -21.74 })
  leap(d, B, 'press', -2.5, -25)
}

export function loadSpatula(d) {
  d.together(offset('bowl', 0, 0.75), offset('tap', 0.82))
  d.tap(N)
  d.move(N, offset('tap', 0, 1.15))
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
  d.move(N, { x: 7, z: -36.3 })
  leap(d, N, 'eastBank', 7, -39.7)
  d.move(N, offset('crank', 1.1))
}

export function exitMill(d) {
  d.until((s) => s.flags.belt)
  d.move(B, { x: -8.12, z: -30 })
  d.move(B, { x: -8.12, z: -31.94 })
  leap(d, B, 'counterBridge', -8.12, -34.65)
  d.move(B, { x: -7, z: -36.46 })
  leap(d, B, 'westBank', -7, -39.1)
  d.move(B, { x: -5, z: -39.8 })
  leap(d, B, 'mill', -2.5, -40)
  assert.ok(d.game.players[B].wet, 'Unrolled bread cannot be squeezed')
  d.tap(B, 'skill')
  d.tap(B, 'skill')
  d.until((s) => !s.players[B].wet && s.flags.dry)
  d.together({ x: 4.5, z: -39.4 }, { x: 6.5, z: -39.4 })
  d.together({ x: checkpoints[3].x, z: -43.4 }, { x: checkpoints[3].x, z: -40.6 })
  d.until((s) => s.cp === 3)
}

function rollers(d) {
  d.together({ x: -7, z: -25.5 }, { x: 7, z: -25.8 })
  d.together('ballast', { x: 7, z: -28.7, jump: true })
  d.until((s) => s.players[N].floor === 'stove')
  shapeCrank(d)
  d.until((s) => s.flags.pressure)
  reachCrank(d)
  d.tap(N)
  exitMill(d)
}

export function bellows(d) {
  d.together('feedL', 'feedR')
  d.until((s) => s.feed.every((v) => v === 1), 45)
}

function oven(d) {
  bellows(d)
  d.until((s) => s.oven && s.ovenLeft > 2.7)
  d.together({ x: 21, z: -44 }, { x: 21, z: -40 })
  assert.ok(d.game.players.every((p) => p.hard === 'baked'))
  leapBoth(d, 'board', 'board', { x: checkpoints[4].x, z: -43.5 }, { x: checkpoints[4].x, z: -40.5 })
}

export function carve(d) {
  d.move(B, { x: 24.5, z: -43.9 })
  leap(d, B, 'carver', 24.5, -46.8)
  d.use(B, offset('knife', 0.5))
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
  d.use(N, offset('handle', -0.9))
}

export function exitDrawer(d) {
  d.until((s) => s.flags.drawer)
  d.move(B, { x: 34.5, z: -44 })
  leap(d, B, 'pull', 34.5, -40)
  d.together({ x: 33.05, z: -35.22 }, { x: 34.32, z: -35.22 })
  leapBoth(d, 'drawer', 'drawer', { x: 31.25, z: -32.2 }, { x: 33.65, z: -32.2 })
  d.together({ x: 31.25, z: -30.42 }, { x: 33.35, z: -30.42 })
  leapBoth(d, 'cooler', 'cooler', { x: 30, z: checkpoints[5].z }, { x: 34, z: checkpoints[5].z })
}

function drawer(d) {
  d.together({ x: 24.5, z: -43.9 }, { x: 24.5, z: -36 })
  d.together({ x: 24.5, z: -46.8, jump: true }, { x: 25.9, z: -36 })
  d.until((s) => s.players[B].floor === 'carver')
  d.together(offset('knife', 0.5), { x: 28.6, z: -36, jump: true })
  d.until((s) => s.players[N].floor === 'simmer')
  d.tap(B)
  assert.equal(d.game.players[B].form, 'cut')
  d.together({ x: 25.85, z: -48 }, 'boil')
  d.tap(N)
  assert.equal(d.game.players[N].soft, 1)
  d.together({ x: 28.8, z: -48, jump: true }, { x: 30.95, z: -36 })
  d.until((s) => s.players[B].floor === 'shelf')
  d.move(B, { x: 30.9, z: -47 })
  leapBoth(d, 'clamp', 'pull', { x: 33.7, z: -47 }, { x: 33.5, z: -36 })
  d.together('latch', offset('handle', -0.9))
  d.until((s) => s.flags.latch)
  d.tap(N)
  exitDrawer(d)
}

export function chill(d) {
  d.together('freezeL', 'freezeR')
  d.until((s) => s.flags.ice)
}

function ice(d) {
  chill(d)
  assert.ok(d.game.players.every((p) => p.hard === 'frozen'))
  d.together({ x: 29.1, z: -23.65 }, { x: 30.72, z: -23.65 })
  leapBoth(d, 'ice1', 'ice1', { x: 29.1, z: floors.ice1.z }, { x: 30.72, z: floors.ice1.z })
  d.together({ x: 29.92, z: -19.54 }, { x: 31.16, z: -19.54 })
  leapBoth(d, 'ice2', 'ice2', { x: 32.94, z: -16 }, { x: 34.35, z: -16 })
  d.together({ x: 33.2, z: -14.7 }, { x: 34.75, z: -14.7 })
  leapBoth(d, 'cistern', 'cistern', { x: 32.5, z: -10.25 }, { x: 34.3, z: -10.25 })
}

export function preparePump(d) {
  d.together('soak', 'mist')
  assert.ok(d.game.players[B].wet)
  d.pair({ skill: true }, { act: true })
  d.pair({ skill: true }, { skill: true })
  select(d, 4)
  d.tap(N)
  assert.equal(d.game.players[N].soft, 5)
  assert.equal(d.game.players[B].form, 'roll')
}

export function reachPump(d) {
  d.together({ x: 25, z: -6.36 }, { x: 39, z: -6.36 })
  leapBoth(d, 'sluiceL', 'sluiceR', 'ram', 'union')
}

export function discharge(d) {
  d.tap(N)
  assert.equal(d.game.players[N].mount, 'union')
  d.move(B, { x: 25, z: 2.45 })
  d.until((s) => s.flags.flood, 90)
  assert.equal(d.game.players[B].wet, false)
  assert.equal(d.game.players[N].mount, '')
}

export function crossPump(d) {
  d.move(N, { x: 37.5, z: -1.8 })
  d.move(N, { x: 37.5, z: 2.55 })
  d.together({ x: 25, z: 2.8 }, { x: 39, z: 2.8 })
  leapBoth(d, 'corkL', 'corkR')
  d.together({ x: 25, z: 7.05 }, { x: 39, z: 7.05 })
  leapBoth(d, 'pier', 'pier', { x: 25, z: 10.8 }, { x: 39, z: 10.8 })
}

function flood(d) {
  preparePump(d)
  reachPump(d)
  discharge(d)
  crossPump(d)
}

export function reachCart(d) {
  d.together({ x: 24.12, z: 11.7 }, { x: 24.12, z: 14.3 })
  leapBoth(d, 'carriage', 'carriage', 'drive', 'reins')
}

export function mountCart(d) {
  d.tap(B, 'skill')
  d.pair({ skill: true, act: true }, { act: true })
  assert.ok(d.game.flags.riding)
}

export function rideCart(d) {
  // The two players read the approaching jets. The driver propels the car,
  // the pilot crosses the track only after the first jet has passed.
  d.follow(
    (s) => {
      if (s.flags.docked) return null
      const { x, z } = s.cart
      const target = x >= 14.3 ? 15.45 : 10.55
      return [{ x: -1 }, { z: x < 8 || Math.abs(target - z) < 0.2 ? 0 : Math.sign(target - z) }]
    },
    360,
    'Car failed to dock'
  )
  assert.equal(d.game.cart.x, 6)
  assert.equal(d.game.cart.z, 13)
  assert.ok(d.game.players.every((p) => p.floor === 'carriageEnd' && !p.mount))
}

export function leaveCart(d) {
  d.together({ x: 4.9, z: 15.2 }, { x: 7.1, z: 15.2 })
  leapBoth(d, 'dock', 'dock', { x: 4.9, z: 18.45 }, { x: 7.1, z: 18.45 })
}

function trolley(d) {
  reachCart(d)
  mountCart(d)
  rideCart(d)
  leaveCart(d)
}

export function sail(d) {
  d.together('fan', 'kettle')
  d.pair({ skill: true }, { act: true })
  assert.equal(d.game.players[N].soft, 7)
  d.move(N, 'clutch')
  d.pair({ act: true }, { act: true })
  assert.equal(d.game.players[B].flight?.kind, 'sail')
  d.use(N, 'cage')
  d.until((s) => s.flags.aloft && s.players[B].ground)
}

export function lift(d) {
  d.move(B, 'jug')
  assert.ok(d.game.players[B].wet)
  d.move(B, { x: 7.42, z: 35 })
  leap(d, B, 'scale')
  d.until((s) => s.flags.raised && s.players[N].ground)
}

export function refreeze(d) {
  d.together({ x: 11.98, z: 35 }, offset('frost', 0.85))
  leap(d, B, 'condenser', 15.6, 35)
  d.move(B, offset('frost', -0.85))
  d.until((s) => s.flags.gale)
  assert.ok(d.game.players.every((p) => p.hard === 'frozen' && !p.soft && !p.wet))
}

export function descend(d) {
  d.together({ x: 21.21, z: 35.3 }, { x: 21.21, z: 37 })
  leapBoth(d, 'slideA', 'slideA', { x: 25.55, z: 35.3 }, { x: 25.55, z: 37 })
  d.together({ x: 27.1, z: 36.7 }, { x: 27.1, z: 37.96 })
  leapBoth(d, 'slideB', 'slideB', { x: 30.85, z: 39 }, { x: 30.85, z: 40.7 })
  d.together({ x: 30.15, z: 41.42 }, { x: 32.3, z: 41.42 })
  leapBoth(d, 'grill', 'grill', { x: 30.15, z: 45.15 }, { x: 32.3, z: 45.15 })
}

function tower(d) {
  sail(d)
  lift(d)
  refreeze(d)
  descend(d)
}

export const kitchenZ = (z) => floors.grill.z + 6 + z

export function reachPan(d, role) {
  if (role === B) {
    d.move(B, { x: 27.15, z: kitchenZ(-9.8) })
    leap(d, B, 'panL')
  } else {
    d.move(N, { x: 36.3, z: kitchenZ(-9.8) })
    d.until((s) => s.chefs[0] < 30)
    d.move(N, { x: 37, z: kitchenZ(-6.3) })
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
  d.together({ x: 27.15, z: kitchenZ(-9.8) }, { x: 36.3, z: kitchenZ(-9.8) })
  leap(d, B, 'panL')
  d.tap(B)
  d.until((s) => s.chefs[0] < 30)
  d.move(N, { x: 37, z: kitchenZ(-6.3) })
  leap(d, N, 'panR')
  d.tap(N)
  d.until((s) => s.flags.pass, 480)
  assert.equal(d.game.players[B].floor, 'dishL')
  assert.equal(d.game.players[N].floor, 'dishR')
  d.together({ x: 28.1, z: checkpoints[10].z }, { x: 35.9, z: checkpoints[10].z })
  d.until((s) => s.cp === 10)
}

function dinner(d) {
  d.together({ x: 30.7, z: kitchenZ(1.25) }, { x: 33.3, z: kitchenZ(1.25) })
  leapBoth(d, 'plates', 'plates', { x: 30.7, z: kitchenZ(4.4) }, { x: 33.3, z: kitchenZ(4.4) })
  d.together('plateL', 'plateR')
  d.until((s) => s.won)
}

export const route = [bin, spatula, rollers, oven, drawer, ice, flood, trolley, tower, chefs, dinner]
