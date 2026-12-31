import assert from 'node:assert/strict'
import test from 'node:test'
import { bodyShape, contains, moveBody, separate } from '../src/contacts.js'
import { binRadius, boiler, spots, surfaces } from '../src/level.js'
import { createGame } from '../src/sim.js'
import { Driver } from './driver.js'
import { chill, leap, lift, openBin, refreeze, route, sail } from './route.js'

// Isolate the contact solver from progression and scripted flights. The
// traversal regressions below instead play the live simulation from a save.
function fixture(id, role, x, z, pose = {}) {
  const q = surfaces[id],
    s = createGame(q.cp)
  const p = s.players[role]
  Object.assign(p, { floor: id, x, y: q.y, z, yaw: 0, ...pose })
  if (q.flag) s.flags[q.flag] = true
  const hooks = {
    cue() {},
    fall() {
      assert.fail('Unexpected fall from ' + id)
    },
    machineryCollision() {},
    onFloor() {},
  }
  function hold(i, frames = 1, dt = 1 / 60) {
    for (let j = 0; j < frames; j++) moveBody(s, role, i, dt, hooks)
  }
  return { s, p, hold }
}

test('the folded slice can walk under a pipe and unfolding restores its clearance', () => {
  const { x, z } = spots.bowl
  const run = (form) => {
    const f = fixture('chop', 0, x - 0.23, z, { form })
    f.hold({ z: -1 }, 36)
    return f
  }
  const normal = run('normal'),
    fold = run('fold')
  assert.ok(normal.p.z > z - 0.2)
  assert.ok(fold.p.z < z - 0.8)
  fold.p.form = 'normal'
  fold.hold({})
  // The nearest escape can be around either side of the nozzle.
  const dx = Math.max(0, Math.abs(fold.p.x - (x - 0.23)) - 0.16)
  const dz = Math.max(0, Math.abs(fold.p.z - (z - 1.08)) - 0.5)
  assert.ok(Math.hypot(dx, dz) >= bodyShape(fold.p, 0).r - 1e-5)
  assert.ok(bodyShape({ form: 'roll' }, 0).h < bodyShape({ form: 'fold' }, 0).h)
  assert.ok(bodyShape({ form: 'cut' }, 0).r < bodyShape({}, 0).r)
})

test('local bends carry the noodle tip sideways and heat straightens it', () => {
  const { x, z } = spots.knife
  function edge(soft, hard = '') {
    const { p, hold } = fixture('carver', 1, x, z + 0.36, { soft, hard, yaw: Math.PI / 2 })
    hold({})
    return p.z
  }
  const straight = edge(0)
  assert.ok(edge(5) > straight + 0.16)
  assert.equal(edge(2), straight)
  assert.equal(edge(5, 'frozen'), straight)
  assert.equal(edge(5, 'baked'), straight)
  assert.ok(bodyShape({ soft: 7 }, 1).h < bodyShape({ soft: 2 }, 1).h)
})

test('both faces of thin suspended trays stop a player crossing an entire slab in one frame', () => {
  const tray = surfaces.tray
  for (const role of [0, 1]) {
    const { p, s, hold } = fixture('bin', role, tray.x, tray.z, { ground: false })
    s.flags.wound = true
    const h = bodyShape(p, role).h
    p.y = tray.y - tray.thickness - h - 0.12
    p.vy = 18
    hold({}, 1, 1 / 20)
    assert.ok(Math.abs(p.y + h - (tray.y - tray.thickness)) < 1e-6)
    assert.equal(p.vy, 0)
    assert.equal(p.ground, false)
    p.y = tray.y + 0.12
    p.vy = -18
    hold({}, 1, 1 / 20)
    assert.equal(p.floor, 'tray')
    assert.equal(p.y, tray.y)
    assert.equal(p.vy, 0)
  }
})

test('a raised lid blocks horizontal movement but still permits sliding along its side', () => {
  const d = new Driver()
  openBin(d)
  d.together({ x: -4.9, z: 3.9 }, { x: 4.9, z: 3.9 })
  d.hold(40, { z: -1 }, { z: -1 })
  const [a, b] = d.game.players
  for (const [role, p] of [a, b].entries()) {
    const q = role ? surfaces.lidR : surfaces.lid
    assert.ok(p.z >= q.z + q.d / 2 + bodyShape(p, role).r - 1e-5)
    assert.equal(p.floor, 'bin')
    assert.equal(p.vz, 0)
  }
  const x = a.x
  d.hold(10, { z: -1, x: 1 })
  assert.ok(a.x > x + 0.28)
})

test('the drum wall, scrap and curved boiler exclude each entire collision radius', () => {
  const d = new Driver()
  d.hold(110, { z: 1 }, { z: 1 })
  for (const [role, p] of d.game.players.entries()) {
    assert.ok(Math.hypot(p.x, p.z) <= binRadius - bodyShape(p, role).r + 1e-5)
  }
  const scrap = fixture('bin', 0, -4.35, -6.98)
  scrap.hold({ z: 1 }, 26)
  assert.ok(Math.hypot(scrap.p.x + 4.35, scrap.p.z + 5.54) >= 0.94 + bodyShape(scrap.p, 0).r - 1e-5)
  const side = fixture('press', 1, boiler.x, boiler.z + boiler.radius + 0.02, { y: 1.1 })
  side.hold({ z: -1 })
  assert.ok(
    Math.hypot(side.p.x - boiler.x, side.p.z - boiler.z) >= boiler.radius + bodyShape(side.p, 1).r - 1e-5
  )
})

test('valve, transmission, rollers, knife, mixer and cold cabinet block their visible footprints', () => {
  for (const [id, role, station, limit] of [
    ['chop', 1, 'tap', 0.23],
    ['mill', 0, 'rollers', 0],
    ['mill', 1, 'crank', 0.46],
    ['carver', 0, 'knife', -0.28],
  ]) {
    const q = spots[station]
    const f = fixture(id, role, q.x, q.z + 1.51)
    f.hold({ z: -1 }, 42)
    assert.ok(f.p.z >= q.z + limit + bodyShape(f.p, role).r - 1e-5, station)
    assert.equal(f.p.floor, id)
  }
  const gear = fixture('mill', 1, 0.6, -39.5)
  gear.hold({ z: -1 }, 40)
  assert.ok(gear.p.z > -40.4)
  const mixer = fixture('simmer', 1, 29.48, -39.62)
  mixer.hold({ z: -1 }, 1)
  assert.ok(mixer.p.z >= -42.1 + 2.33 + bodyShape(mixer.p, 1).r - 1e-5)
  const ice = fixture('cooler', 0, 35.1, -26)
  ice.hold({ x: 1 }, 42)
  assert.ok(ice.p.x < 36.6 && ice.p.x > 36)
})

test('a lane shutter follows the opposite bellows and the shared timer', () => {
  const { x, z } = spots.ovenL
  const { p, s, hold } = fixture('kiln', 0, x - 3.6, z)
  s.oven = true
  s.feed = [1, 0]
  hold({ x: 1 }, 38)
  assert.ok(p.x < x - 2.5)
  s.oven = false
  s.feed = [1, 1]
  hold({ x: 1 }, 38)
  assert.ok(p.x < x - 2.5)
  s.oven = true
  hold({ x: 1 }, 38)
  assert.ok(p.x > x - 0.45)
})

test('passing head-on never stacks two grounded players or pushes the resting player', () => {
  for (const active of [0, 1, 2]) {
    const d = new Driver(1)
    const [a, b] = d.game.players
    const before = [a.x, a.z, b.x, b.z]
    for (let i = 0; i < 50; i++) {
      d.frame(active === 1 ? {} : { x: 1 }, active === 0 ? {} : { x: -1 })
      assert.ok(Math.hypot(a.x - b.x, a.z - b.z) >= bodyShape(a, 0).r + bodyShape(b, 1).r)
      assert.ok(a.ground && b.ground)
    }
    assert.ok(a.x > b.x)
    if (active === 0) assert.deepEqual([b.x, b.z], before.slice(2))
    if (active === 1) assert.deepEqual([a.x, a.z], before.slice(0, 2))
  }
})

test('an anchored partner on a lip stays on the support when the other lands nearby', () => {
  const s = createGame(0)
  s.flags.wound = true
  const [a, b] = s.players
  const q = surfaces.carton
  for (const p of s.players) Object.assign(p, { x: 0, z: q.z + q.d / 2 - 0.01, y: q.y, floor: q.id })
  b.mount = 'test'
  const prior = [
    { x: 0, z: a.z - 0.7 },
    { x: 0, z: b.z },
  ]
  separate(s, prior)
  assert.equal(b.z, prior[1].z)
  assert.ok(contains(q, a.x, a.z) && contains(q, b.x, b.z))
  assert.ok(b.z - a.z > 0.6)
  const pos = a.z
  b.y = a.y + 3
  b.z = a.z
  separate(s, prior)
  assert.equal(a.z, pos)
})

test('the handle retracts after the joint pull so both can walk over the rail before takeoff', () => {
  const d = new Driver(4)
  const walked = [false, false]
  const frame = d.frame.bind(d)
  d.frame = (...pair) => {
    frame(...pair)
    d.game.players.forEach((p, i) => {
      if (
        d.game.flags.drawer &&
        p.floor === 'pull' &&
        p.z > spots.handle.z + 0.12 &&
        Math.abs(p.x - spots.handle.x) < 0.92
      )
        walked[i] = true
    })
  }
  route[4](d)
  assert.deepEqual(walked, [true, true])
  assert.deepEqual(d.failures, [])
})

test('even a late running jump cannot reach the cistern directly from the first floe', () => {
  for (const delay of [0, 4, 5]) {
    const d = new Driver(5)
    chill(d)
    d.move(0, { x: 30, z: -23.65 })
    leap(d, 0, 'ice1', 30)
    const p = d.game.players[0]
    for (let i = 0; i < 60 && p.ground; i++) d.single(0, { z: 1 })
    d.hold(delay, { z: 1 })
    d.single(0, { z: 1, jump: true })
    assert.ok(p.vy > 0)
    for (let i = 0; i < 140 && !p.ground; i++) d.single(0, { z: 1 })
    assert.equal(p.floor, 'cooler')
    assert.equal(d.game.sound, 'fall')
  }
})

test('the descending route rails intercept the two previous direct paths to the grill', () => {
  for (const first of [true, false]) {
    const d = new Driver(8)
    sail(d)
    lift(d)
    refreeze(d)
    if (first) d.move(0, { x: 20.9, z: 36.25 })
    else {
      d.move(0, { x: 21.25, z: 36.5 })
      leap(d, 0, 'slideA', 27)
    }
    const p = d.game.players[0],
      input = first ? { x: 0.66, z: 1 } : { z: 1 }
    for (let i = 0; i < 75 && p.ground; i++) d.single(0, input)
    d.single(0, { ...input, jump: true })
    for (let i = 0; i < 140 && !p.ground; i++) d.single(0, input)
    assert.ok(p.ground)
    assert.notEqual(p.floor, 'grill')
  }
})
