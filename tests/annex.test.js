// All failure and recovery paths start from the actual saved material states.
// A driver supplies only ordinary movement, jumps, skill and interaction taps.
import assert from 'node:assert/strict'
import test from 'node:test'
import { rewind, createGame } from '../src/sim.js'
import { surfaces } from '../src/level.js'
import { BREAD as B, NOODLE as N, Driver } from './driver.js'
import {
  crossPump,
  descend,
  discharge,
  leap,
  leaveCart,
  lift,
  mountCart,
  offset,
  preparePump,
  reachCart,
  reachPump,
  refreeze,
  rideCart,
  route,
  sail,
  select,
} from './route.js'

test('the coupling rejects a fully soft shank, and drying only its middle repairs the seal', () => {
  const d = new Driver(6)
  preparePump(d)
  select(d, 2)
  d.tap(N)
  assert.equal(d.game.players[N].soft, 7)
  reachPump(d)
  d.tap(N)
  assert.equal(d.game.players[N].action, 'rattle')
  assert.ok(!d.game.players[N].mount)
  d.move(B, { x: 25, z: 2.45 })
  assert.equal(d.game.flags.waterline, 0)
  assert.ok(d.game.players[B].wet && !d.game.flags.flood)
  d.move(N, { x: 39, z: -3.85 })
  leap(d, N, 'cistern', 39, -7.4)
  d.tap(N)
  assert.equal(d.game.players[N].soft, 5)
  d.move(N, { x: 39, z: -6.36 })
  leap(d, N, 'sluiceR', 39, -1.8)
  d.move(B, 'ram')
  discharge(d)
  crossPump(d)
  assert.equal(d.game.cp, 7)
  assert.deepEqual(d.failures, [])
})

test('wet bread must roll from the piston, and releasing the coupling leaks partial pressure', () => {
  const d = new Driver(6)
  preparePump(d)
  d.tap(B, 'skill')
  reachPump(d)
  d.tap(N)
  assert.equal(d.game.players[N].mount, 'union')
  d.move(B, { x: 25, z: 2.4 })
  assert.ok(!d.game.flags.primed && !d.game.flags.waterline)
  d.tap(B, 'skill')
  d.tap(B, 'skill')
  d.move(B, { x: 25, z: 0.1 })
  d.move(B, { x: 25, z: 2.4 })
  assert.equal(d.game.flags.waterline, 0, 'Starting halfway down the track must not engage the piston')
  d.move(B, 'ram')
  d.move(B, { x: 25, z: 0.1 })
  const pressure = d.game.flags.waterline
  assert.ok(pressure > 0.2 && pressure < 0.85)
  d.move(B, 'ram')
  assert.ok(d.game.flags.waterline >= pressure, 'The check valve keeps water on the return stroke')
  d.tap(N, 'jump')
  assert.ok(!d.game.players[N].mount)
  d.until((s) => !s.flags.waterline)
  assert.ok(!d.game.flags.flood)
  discharge(d)
  assert.equal(d.game.flags.rise, 1)
})

test('neither bank allows a running jump to the pier before the cistern fills', () => {
  const d = new Driver(6)
  preparePump(d)
  reachPump(d)
  d.move(N, { x: 37.5, z: -1.8 })
  d.move(N, { x: 37.5, z: 2.6 })
  d.together({ x: 25, z: 3 }, { x: 39, z: 3 })
  d.pair({ z: 1, jump: true }, { z: 1, jump: true })
  d.hold(60, { z: 1 }, { z: 1 })
  d.until((s) => s.players.every((p) => p.ground))
  assert.ok(!d.game.flags.flood)
  assert.ok(d.game.players.every((p) => p.floor === 'cistern'))
  assert.equal(d.game.cp, 6)
})

test('the carriage rejects an unrolled driver, can be unhooked while moored and needs both players', () => {
  const d = new Driver(7)
  reachCart(d)
  d.pair({ act: true }, { act: true })
  assert.equal(d.game.players[B].action, 'rattle')
  assert.equal(d.game.players[N].mount, 'reins')
  d.hold(45, {}, { z: 1 })
  assert.equal(d.game.cart.z, 13)
  assert.ok(!d.game.flags.riding && d.game.flags.moored)
  d.tap(N, 'jump')
  assert.ok(!d.game.players[N].mount)
  d.tap(B, 'skill')
  d.tap(B, 'skill')
  d.tap(B)
  d.hold(45, { x: -1 })
  assert.equal(d.game.cart.x, 20)
  assert.equal(d.game.players[B].mount, 'drive')
  d.tap(N)
  assert.ok(d.game.flags.riding && !d.game.flags.moored)
  rideCart(d)
  leaveCart(d)
  assert.equal(d.game.cp, 8)
})

test('both steam gates push back an unsteered cart and allow a mid-track recovery', () => {
  const d = new Driver(7)
  reachCart(d)
  mountCart(d)
  const c = d.game.cart
  const drive = { x: -1 }
  const waitForJet = (x) => {
    d.follow((s) => (s.cart.recoil > 0 ? null : [drive, {}]), 180, 'Missed steam jet')
    assert.ok(Math.abs(c.x - x) < 1)
    const contactX = c.x
    d.until((s) => !s.cart.recoil, 45)
    assert.ok(c.x > contactX + 1.5)
    assert.ok(d.game.flags.riding && !d.game.flags.docked)
    assert.equal(d.game.players[B].mount, 'drive')
    assert.equal(d.game.players[N].mount, 'reins')
  }
  waitForJet(16)
  const x = c.x
  d.hold(32, { z: -1 }, { x: -1, z: 1 })
  assert.equal(c.x, x, 'The steering player must not supply forward drive')
  assert.ok(c.z > 14.5)
  waitForJet(10)
  d.hold(65, {}, { z: -1 })
  assert.ok(c.z < 11.5)
  rideCart(d)
  assert.deepEqual(
    d.failures.map((f) => f.event),
    ['hot', 'hot']
  )
  leaveCart(d)
  assert.equal(d.game.cp, 8)
})

test('the carriage carries both bodies up the rail on every tick, then releases them on the landing', () => {
  const d = new Driver(7)
  reachCart(d)
  mountCart(d)
  let driven = 0
  const inputs = d.frame.bind(d)
  d.frame = (a, b) => {
    inputs(a, b)
    const { cart, players, flags } = d.game
    if (!flags.riding) return
    if (a?.x && b?.z) driven++
    assert.ok(cart.z >= 10 && cart.z <= 16)
    assert.ok(cart.x >= 6 && cart.x <= 20)
    assert.equal(cart.y, 2 + (20 - cart.x) / 7)
    for (const [i, p] of players.entries()) {
      assert.equal(p.x, cart.x)
      assert.equal(p.y, cart.y)
      assert.equal(p.z, cart.z + (i ? 1.3 : -1.3))
      assert.ok(p.ground && p.mount)
    }
  }
  rideCart(d)
  assert.ok(driven > 60, 'Both players must drive and steer together through the bends')
  assert.deepEqual(d.failures, [])
  d.hold(30)
  assert.ok(d.game.players.every((p) => p.floor === 'carriageEnd' && p.y === surfaces.carriageEnd.y))
})

test('neither the hard-centred belt nor unfolded bread can use the fan alone', () => {
  const d = new Driver(8)
  d.together('fan', 'clutch')
  d.pair({ act: true }, { act: true })
  assert.ok(d.game.players.every((p) => p.action === 'rattle' && !p.mount))
  d.tap(B, 'skill')
  d.tap(B)
  d.hold(90)
  assert.equal(d.game.players[B].mount, 'fan')
  assert.ok(!d.game.players[B].flight)
  d.tap(B)
  assert.ok(!d.game.players[B].mount)
  d.use(N, 'kettle')
  d.use(N, 'clutch')
  assert.ok(d.game.flags.turning)
  d.tap(N, 'jump')
  assert.ok(!d.game.flags.turning)
  d.tap(B)
  d.tap(N)
  assert.equal(d.game.players[B].flight?.kind, 'sail')
  d.until((s) => s.flags.aloft)
  assert.equal(d.game.players[B].floor, 'loft')
  assert.ok(!d.game.flags.turning && !d.game.flags.raised)
})

test('a light slice cannot lift the cage, and the passenger can leave before loading', () => {
  const d = new Driver(8)
  sail(d)
  assert.equal(d.game.players[N].mount, 'cage')
  d.move(B, { x: 7.35, z: 33.2 })
  leap(d, B, 'scale', 10.4, 34.7)
  d.tap(B)
  assert.ok(!d.game.players[B].wet)
  assert.equal(d.game.players[B].action, 'light')
  assert.ok(!d.game.flags.raised && !d.game.players[N].flight)
  d.tap(N, 'jump')
  assert.ok(!d.game.players[N].mount)
  leap(d, B, 'loft', 7, 35)
  d.move(B, 'jug')
  d.move(B, { x: 7.45, z: 35 })
  leap(d, B, 'scale')
  d.hold(45)
  assert.ok(d.game.players[B].wet && !d.game.flags.raised)
  d.tap(N)
  assert.equal(d.game.players[N].flight?.kind, 'lift')
  d.until((s) => s.flags.raised)
  assert.equal(d.game.players[N].floor, 'condenser')
  refreeze(d)
  descend(d)
  assert.equal(d.game.cp, 9)
})

test('a tower fall preserves the upper landing while refreezing requires both heroes', () => {
  const d = new Driver(8)
  sail(d)
  d.hold(51, { x: -1 })
  d.until((s) => s.sound === 'fall')
  assert.equal(d.game.players[B].floor, 'loft')
  assert.equal(d.game.players[N].mount, 'cage')
  assert.ok(d.game.flags.aloft)
  lift(d)
  d.move(N, offset('frost', 0.85))
  d.hold(80)
  assert.equal(d.game.flags.refrost, 0)
  d.move(B, { x: 11.98, z: 35 })
  leap(d, B, 'condenser', 15.6, 35)
  d.move(B, offset('frost', -0.85))
  d.until((s) => s.flags.refrost > 0.52)
  d.tap(N, 'jump')
  d.until((s) => !s.flags.refrost)
  assert.ok(!d.game.flags.gale && d.game.players[B].wet)
  d.until((s) => s.flags.gale)
  descend(d)
  assert.deepEqual(
    d.launches[B].map((a) => a.kind),
    ['sail']
  )
  assert.deepEqual(
    d.launches[N].map((a) => a.kind),
    ['lift']
  )
  for (const path of d.landings) {
    assert.deepEqual(
      path.slice(-3).map((p) => [p.floor, p.y]),
      ['slideA', 'slideB', 'grill'].map((id) => [id, surfaces[id].y])
    )
  }
})

test('a rewind clears pressure, moving platforms and tower flights, with a fresh attempt at each', () => {
  const pump = new Driver(6)
  preparePump(pump)
  reachPump(pump)
  pump.tap(N)
  pump.move(B, { x: 25, z: 0 })
  assert.ok(pump.game.flags.waterline > 0)
  const cart = new Driver(7)
  reachCart(cart)
  mountCart(cart)
  cart.hold(50, { x: -1 }, { z: 1 })
  assert.ok(cart.game.flags.riding && cart.game.cart.x < 20)
  const fan = new Driver(8)
  fan.together('fan', 'kettle')
  fan.pair({ skill: true }, { act: true })
  fan.move(N, 'clutch')
  fan.pair({ act: true }, { act: true })
  assert.equal(fan.game.players[B].flight?.kind, 'sail')
  const cage = new Driver(8)
  sail(cage)
  cage.move(B, 'jug')
  cage.move(B, { x: 7.42, z: 35 })
  leap(cage, B, 'scale')
  assert.equal(cage.game.players[N].flight?.kind, 'lift')
  for (const d of [pump, cart, fan, cage]) {
    const cp = d.game.cp
    rewind(d.game)
    const { sound, event, ...restored } = d.game
    assert.equal(sound, 'rewind')
    assert.ok(event > 0)
    assert.deepEqual({ ...restored, sound: '', event: 0 }, createGame(cp))
    route[cp](d)
    assert.equal(d.game.cp, cp + 1)
    assert.deepEqual(d.failures, [])
  }
})
