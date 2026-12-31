// Negative paths and recovery on the two branches. Use the same input driver
// as the verified full run; no unlocked flags or synthetic player poses.
import assert from 'node:assert/strict'
import test from 'node:test'
import { rewind, createGame } from '../src/sim.js'
import { handles } from '../src/level.js'
import { Driver, BREAD as B, NOODLE as N } from './driver.js'
import {
  bellows,
  carve,
  charge,
  exitDrawer,
  exitMill,
  flip,
  hook,
  latch,
  leap,
  pot,
  reachCrank,
  reachPan,
  route,
  select,
  shapeCrank,
  stove,
  offset,
  valve,
  kitchenZ,
} from './route.js'

test('the water valve needs the noodle, and a wet solo landing still cannot fire the paddle', () => {
  const d = new Driver(1)
  d.use(B, offset('tap', 0.82))
  d.move(B, 'bowl')
  assert.ok(!d.game.flags.water && !d.game.players[B].wet)
  valve(d)
  assert.ok(d.game.flags.water && d.game.players[B].wet)
  d.move(B, 'weight', { jump: true })
  d.hold(45)
  assert.ok(!d.game.flags.launched)
  d.move(N, 'launch')
  d.tap(B, 'jump')
  d.until((s) => s.flags.launched)
})

test('each steam selection adds to previous bends, each flame removes only the selected bends', () => {
  const d = new Driver(2)
  stove(d)
  for (const order of [
    [1, 2, 4],
    [4, 1, 2],
    [2, 4, 1],
  ]) {
    select(d, 7)
    d.use(N, 'fire')
    const p = d.game.players[N]
    assert.equal(p.soft, 0)
    let mask = 0
    for (const part of order) {
      select(d, part)
      d.use(N, 'steam')
      mask |= part
      assert.equal(p.soft, mask)
      d.tap(N)
      assert.equal(p.soft, mask, 'Repeated steam must not toggle the region')
    }
    for (const part of order) {
      select(d, part)
      d.use(N, 'fire')
      mask &= ~part
      assert.equal(p.soft, mask)
    }
  }
})

function readyMill() {
  const d = new Driver(2)
  charge(d)
  stove(d)
  shapeCrank(d)
  reachCrank(d)
  return d
}

test('leaving the pressure pan drops the bridge and interrupts the crank, but both can retry', () => {
  const d = readyMill()
  assert.equal(d.game.pressure, 1)
  d.tap(N)
  assert.equal(d.game.players[N].action, 'crank')
  d.tap(B, 'jump')
  d.until((s) => !s.flags.pressure, 40)
  assert.ok(!d.game.flags.belt)
  assert.equal(d.game.players[N].action, 'rattle')
  d.until((s) => s.flags.pressure)
  d.hold(60)
  assert.ok(!d.game.flags.belt, 'Recharging alone must not complete the crank')
  d.tap(N)
  exitMill(d)
  assert.ok(d.game.flags.pressure && d.game.flags.belt && d.game.flags.dry)
  assert.equal(d.game.cp, 3)
})

test('a bridge that retracts under the noodle resets only that player, keeping the bend', () => {
  const d = new Driver(2)
  charge(d)
  stove(d)
  shapeCrank(d)
  leap(d, N, 'steamBridge', 7, -34.8)
  d.move(B, { x: -7, z: -28 })
  d.until((s) => s.sound === 'fall')
  assert.equal(d.game.players[B].floor, 'sump')
  assert.equal(d.game.players[N].floor, 'press')
  assert.equal(d.game.players[N].soft, 2)
  assert.ok(!d.game.flags.belt && !d.game.flags.pressure)
  d.move(B, 'ballast')
  stove(d)
  reachCrank(d)
  d.tap(N)
  exitMill(d)
  assert.equal(d.game.cp, 3)
})

test('the locked mill shutter cannot be jumped from the east bank', () => {
  const d = readyMill()
  d.move(N, { x: 7, z: -41 })
  for (let i = 0; i < 130; ++i) {
    d.single(N, { x: 1, jump: i % 50 === 0 })
    assert.ok(d.game.players[N].x < 9)
  }
  assert.equal(d.game.cp, 2)
  assert.ok(!d.game.flags.belt && !d.game.flags.dry)
})

test('the bellows need a full stroke and a brief tap cannot prime a lane', () => {
  const d = new Driver(3)
  d.together('feedL', 'feedR')
  assert.ok(d.game.bellows.every((x) => x > 0 && x < 1))
  d.pair({ jump: true }, { jump: true })
  d.hold(26)
  assert.deepEqual(d.game.feed, [0, 0])
  assert.deepEqual(d.game.bellows, [0, 0])
  d.until((s) => s.players.every((p) => p.ground))
  assert.deepEqual(d.game.feed, [0, 0])
  d.until((s) => s.feed.every((v) => v === 1), 24)
  assert.deepEqual(d.game.bellows, [1, 1])
})

test('unpowered oven lanes reject solo players even during the open window', () => {
  for (const role of [B, N]) {
    const d = new Driver(3)
    d.move(role, role ? 'feedR' : 'feedL')
    for (let i = 0; i < 100; ++i) d.single(role, { x: 1, jump: i === 17 })
    assert.ok(d.game.oven)
    assert.equal(d.game.feed[1 - role], 0)
    assert.ok(d.game.players[role].x < 14)
    assert.equal(d.game.players[role].hard, '')
    route[3](d)
    assert.equal(d.game.cp, 4)
  }
})

test('the other bellows can expire, and a partner who already crossed keeps their lane powered', () => {
  const d = new Driver(3)
  bellows(d)
  assert.deepEqual(d.game.feed, [1, 1])
  d.move(N, { x: 10.2, z: -40 })
  d.hold(250)
  assert.deepEqual(d.game.feed, [1, 0])
  bellows(d)
  d.until((s) => s.oven && s.ovenLeft > 2)
  d.move(B, { x: 20, z: -44 })
  assert.ok(!d.game.flags.baked)
  d.hold(250)
  assert.equal(d.game.feed[B], 1)
  assert.equal(d.game.players[B].hard, 'baked')
  d.until((s) => s.oven && s.ovenLeft > 2)
  d.move(N, { x: 20, z: -40 })
  assert.ok(d.game.flags.baked)
})

test('the simmering pot needs the cut, then keeps bends until the dryer removes them', () => {
  const d = new Driver(4)
  pot(d)
  d.tap(N)
  assert.equal(d.game.players[N].soft, 0)
  assert.equal(d.game.players[N].action, 'rattle')
  carve(d)
  latch(d)
  for (const [part, expected] of [
    [1, 1],
    [4, 5],
    [2, 7],
  ]) {
    select(d, part)
    d.tap(N)
    assert.equal(d.game.players[N].soft, expected)
  }
  hook(d)
  assert.equal(d.game.players[N].action, 'rattle')
  d.hold(110)
  assert.ok(!d.game.flags.drawer)
  d.move(N, 'boil')
  d.move(N, 'dryer')
  for (const [part, expected] of [
    [4, 3],
    [2, 1],
  ]) {
    select(d, part)
    d.tap(N)
    assert.equal(d.game.players[N].soft, expected)
  }
  pot(d)
  hook(d)
  exitDrawer(d)
  assert.equal(d.game.cp, 5)
})

function readyHandle() {
  const d = new Driver(4)
  carve(d)
  pot(d)
  d.tap(N)
  hook(d)
  assert.equal(d.game.players[N].action, 'rattle', 'A cut alone cannot hold the upper latch')
  latch(d)
  d.tap(N)
  assert.equal(d.game.players[N].action, 'handle')
  return d
}

test('releasing the upper safety catch before the hook returns cancels the drawer', () => {
  const d = readyHandle()
  d.hold(80)
  assert.ok(!d.game.flags.drawer)
  d.tap(B, 'jump')
  assert.ok(!d.game.flags.latch)
  assert.equal(d.game.players[N].action, 'rattle')
  d.until((s) => s.flags.latch)
  assert.ok(!d.game.flags.drawer)
  d.tap(N)
  exitDrawer(d)
  assert.equal(d.game.cp, 5)
})

test('the freezer requires both vents together and loses progress when either partner jumps', () => {
  const d = new Driver(5)
  d.move(B, 'freezeL')
  d.hold(90)
  assert.equal(d.game.chill, 0)
  assert.ok(!d.game.flags.ice)
  d.move(N, 'freezeR')
  d.until((s) => s.chill > 0.5)
  d.tap(N, 'jump')
  d.until((s) => s.chill === 0)
  assert.ok(!d.game.flags.ice)
  assert.equal(d.game.players[B].hard, 'baked')
  assert.equal(d.game.players[N].soft, 1)
  route[5](d)
  assert.equal(d.game.cp, 6)
})

test('a rewind clears partial pressure, crank, fan, pull, and freezer progress for both players', () => {
  const mill = readyMill()
  mill.tap(N)
  const oven = new Driver(3)
  bellows(oven)
  const cold = new Driver(5)
  cold.move(B, 'freezeL')
  cold.move(N, 'freezeR')
  cold.until((s) => s.chill > 0.5)
  for (const d of [mill, oven, readyHandle(), cold]) {
    const cp = d.game.cp
    rewind(d.game)
    const { sound, event, ...restored } = d.game
    assert.equal(sound, 'rewind')
    assert.ok(event > 0)
    assert.deepEqual({ ...restored, sound: '', event: 0 }, createGame(cp))
    route[cp](d)
    assert.equal(d.game.cp, cp + 1, d.context())
  }
})

test('a chef catches only a pan prepared by its owner, and a waiting player can jump out', () => {
  const d = new Driver(9)
  d.move(N, { x: 27.15, z: kitchenZ(-9.8) })
  leap(d, N, 'panL')
  d.tap(N)
  d.hold(330)
  assert.ok(!d.game.players[N].brace && !d.game.flags.flipL)
  leap(d, N, 'grill', 28, kitchenZ(-9.6))
  d.move(N, { x: 29, z: kitchenZ(-9.7) })
  reachPan(d, B)
  d.until((s) => s.chefs[0] > 34.5)
  d.tap(B)
  assert.ok(d.game.players[B].brace)
  d.tap(B, 'jump')
  assert.ok(!d.game.players[B].brace && !d.game.players[B].flight)
  d.hold(330)
  assert.ok(!d.game.flags.flipL && !d.game.flags.pass)
  assert.equal(d.game.players[B].floor, 'panL')
  flip(d, B)
  assert.ok(d.game.flags.flipL && !d.game.flags.flipR && !d.game.flags.pass)
})

test('rewinding a chef flip cancels the flight and both pans can still complete', () => {
  const d = new Driver(9)
  reachPan(d, B)
  d.tap(B)
  d.until((s) => s.players[B].flight?.kind === 'flip')
  rewind(d.game)
  d.hold(330)
  assert.ok(!d.game.players[B].flight && !d.game.players[B].brace)
  assert.ok(!d.game.flags.flipL && !d.game.flags.flipR && !d.game.flags.pass)
  route[9](d)
  assert.equal(d.game.cp, 10)
  assert.ok(d.game.flags.flipL && d.game.flags.flipR && d.game.flags.pass)
  assert.deepEqual(d.failures, [])
})

test('both chefs can launch their pans from different starting phases without a missed landing', () => {
  // Vary the entry time across a sweep cycle. Reaching the dishes should
  // depend on a moving broom contacting each handle, never on the frame of
  // the initial jump or an accidental walk through the service gate.
  for (const offset of [0, 27, 61, 95, 129, 162, 193, 217, 240, 291]) {
    const d = new Driver(9)
    d.hold(offset)
    route[9](d)
    assert.equal(d.game.cp, 10, d.context())
    assert.deepEqual(d.failures, [])
    for (const role of [B, N]) {
      const launches = d.launches[role]
      assert.equal(launches.length, 1)
      assert.equal(launches[0].kind, 'flip')
      assert.ok(Math.abs(launches[0].broomX - handles[role]) <= 1.6)
      const path = d.landings[role].map((p) => p.floor)
      assert.deepEqual(path, role === B ? ['panL', 'dishL', 'service'] : ['panR', 'dishR', 'service'])
    }
  }
})
