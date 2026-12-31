// Deterministic simulation shared between offline split-screen and the room server.
// Only JSON-safe values enter the state, so a snapshot never depends on a renderer.
import { contains, moveBody, separate } from './contacts.js'
import { binFlags, binRespawn, binFloor, binDone, playBin } from './bin-play.js'
import { annexFlags, annexSpawn, makeCart, playAnnex } from './annex.js'
import { platforms, surfaces, checkpoints, spots, sweeps, handles } from './level.js'

const { abs, min, max, hypot, PI, sin } = Math
const clamp = (x, lo, hi) => min(hi, max(lo, x))
const mix = (a, b, u) => a + (b - a) * u
const sections = [1, 2, 4, 7]
export const sectionNames = { 1: '前端', 2: '中段', 4: '后端', 7: '全身' }
const forms = ['normal', 'fold', 'roll']
const shift = (role) => (role ? 1.3 : -1.3)

function stand(p, x, y, z) {
  Object.assign(p, {
    x,
    y,
    z,
    vx: 0,
    vy: 0,
    vz: 0,
    ground: true,
    coyote: 0.1,
    buffer: 0,
    flight: null,
    brace: false,
    jumped: false,
  })
}
function surfaceAt(s, p) {
  return platforms.find((q) => (!q.flag || s.flags[q.flag]) && q.y === p.y && contains(q, p.x, p.z, 0.08))
}
function spawn(s, role) {
  const overBridge = role === 1 && s.cp === 1 && s.flags.drain
  const p = s.players[role],
    c = checkpoints[overBridge ? 2 : s.cp]
  const local = s.cp === 0 ? binRespawn(s, role) : annexSpawn(s, role)
  p.mount = ''
  if (local) {
    stand(p, local.x, local.y, local.z)
  } else if (s.cp === 3 && p.hard === 'baked') {
    stand(p, 20, surfaces.kiln.y, role ? spots.ovenR.z : spots.ovenL.z)
  } else if (abs(c.yaw) === PI / 2) {
    stand(p, c.x, c.y, c.z + shift(role))
  } else {
    stand(p, c.x + shift(role), c.y, c.z)
  }
  p.floor = surfaceAt(s, p)?.id ?? ''
  p.yaw = c.yaw
}

function completed(cp) {
  return {
    ...binFlags(cp > 0),
    ...annexFlags(cp),
    water: cp > 1,
    launched: cp > 1,
    drain: cp > 1,
    ballast: false,
    pressure: cp > 2,
    belt: cp > 2,
    dry: cp > 2,
    baked: cp > 3,
    cut: cp > 4,
    latch: cp > 4,
    drawer: cp > 4,
    chillL: cp > 5,
    chillR: cp > 5,
    ice: cp > 5,
    flipL: cp > 9,
    flipR: cp > 9,
    pass: cp > 9,
  }
}

export function createGame(cp = 0) {
  cp = Number.isInteger(cp) ? clamp(cp, 0, checkpoints.length - 1) : 0
  const s = {
    players: [],
    time: 0,
    cp,
    flags: completed(cp),
    cart: makeCart(cp),
    chefs: [0, 0],
    pressure: cp > 2 ? 1 : 0,
    bellows: [0, 0],
    feed: cp > 3 ? [1, 1] : [0, 0],
    chill: cp > 5 ? 1 : 0,
    oven: true,
    ovenLeft: 3,
    won: false,
    served: 0,
    sound: '',
    event: 0,
  }
  for (let role = 0; role < 2; role++) {
    const bread = role === 0
    const p = {
      mid: cp > 0,
      wet: bread && cp === 2,
      hard: cp === 6 || cp >= 9 ? 'frozen' : cp === 4 || (cp === 5 && bread) ? 'baked' : '',
      form: bread && cp === 5 ? 'cut' : 'normal',
      soft: bread ? 0 : [0, 0, 7, 2, 0, 1, 0, 5, 5, 0, 0][cp],
      section: 1,
      action: '',
      actionTime: 0,
      held: 0,
    }
    s.players.push(p)
    spawn(s, role)
  }
  clocks(s)
  return s
}

export function rewind(s, cp = s.cp) {
  const event = s.event + 1
  Object.assign(s, createGame(cp), { sound: 'rewind', event })
  return s
}

function clocks(s) {
  const cycle = s.time % 5
  s.oven = cycle < 3
  s.ovenLeft = (s.oven ? 3 : 5) - cycle
  s.chefs[0] = surfaces.grill.x + 4.4 * sin((s.time * PI) / 2.6)
  s.chefs[1] = surfaces.grill.x - 4.4 * sin((s.time * PI) / 2.2 + 0.7)
}
function cue(s, sound, p) {
  s.sound = sound
  s.event++
  if (p) {
    p.action = sound
    p.actionTime = 0.4
  }
}
function near(p, id) {
  const o = spots[id]
  return p.ground && abs(p.y - o.y) < 0.6 && hypot(p.x - o.x, p.z - o.z) <= o.r
}
function skill(s, role) {
  const p = s.players[role]
  if (role === 1) {
    p.section = sections[(sections.indexOf(p.section) + 1) % sections.length]
  } else {
    if (p.hard || p.form === 'cut') return
    p.form = forms[(forms.indexOf(p.form) + 1) % forms.length]
  }
  cue(s, 'skill', p)
}

function fall(s, role, why) {
  const p = s.players[role]
  spawn(s, role)
  cue(s, why, p)
}

// Scripted boundaries for the two shutters and the heated oven lanes.
function machineryCollision(s, p, role) {
  if (s.cp >= 9 && !s.flags.pass && p.z > 55.69) {
    p.z = 55.69
    p.vz = min(0, p.vz)
  }
  if (p.z > -36.8 || p.z < -47.2) return
  if (!s.flags.dry && p.x >= 8.82) {
    p.x = 8.82
    p.vx = min(p.vx, 0)
  } else if (s.cp < 3 && p.x > 13.8) {
    // The partner is still descending from the press to the furnace inlet.
    p.x = 13.8
    p.vx = min(p.vx, 0)
  } else if (s.cp === 3) {
    heat(s, p, role)
  }
}

function heat(s, p, role) {
  if (p.hard === 'baked') {
    p.x = max(p.x, 18)
    if (!s.flags.baked) p.x = min(p.x, 21.8)
    return
  }
  if (p.x < 14) return
  const lane = role ? spots.ovenR : spots.ovenL
  if (!s.oven || s.feed[1 - role] <= 0 || abs(p.z - lane.z) > lane.r) {
    if (p.x > 14.15) {
      stand(p, 10.84, surfaces.kiln.y, lane.z)
      p.floor = 'kiln'
      cue(s, 'hot', p)
    } else {
      p.x = 13.95
      p.vx = 0
    }
  } else if (p.x >= 18) {
    p.hard = 'baked'
    p.form = 'normal'
    p.wet = false
    p.soft = 0
    cue(s, 'bake', p)
  }
}

function arc(p, kind, x, z, duration, height, landing = '') {
  const y = landing ? surfaces[landing].y : kind === 'pipe' ? surfaces.press.y : spots.pot.y
  p.floor = ''
  p.flight = { kind, x, y, z, fromX: p.x, fromY: p.y, fromZ: p.z, duration, height, t: 0, landing }
  p.vx = p.vz = p.vy = 0
  p.ground = false
  p.yaw = Math.atan2(x - p.x, z - p.z)
}
function flight(s, p, dt) {
  const a = p.flight
  a.t += dt
  const u = min(1, a.t / a.duration)
  p.x = mix(a.fromX, a.x, u)
  p.z = mix(a.fromZ, a.z, u)
  p.y = mix(a.fromY, a.y, u) + 4 * a.height * u * (1 - u)
  p.vy = (a.y - a.fromY + 4 * a.height * (1 - 2 * u)) / a.duration
  if (u < 1) return
  stand(p, a.x, a.y, a.z)
  if (a.landing) {
    if (a.kind === 'sail') {
      s.flags.aloft = true
      s.flags.turning = false
      p.form = 'normal'
    }
    if (a.kind === 'lift') s.flags.raised = true
    p.floor = a.landing
    cue(s, 'slot', p)
    return
  }
  p.floor = a.kind === 'pipe' ? 'press' : 'pot'
  if (a.kind === 'launch') {
    p.soft = 7
    cue(s, 'splash', p)
  } else {
    s.flags.drain = true
    cue(s, 'drain', p)
  }
}

function seesaw(s, acts) {
  const [b, n] = s.players,
    f = s.flags
  if (!f.water && acts[1] && near(n, 'tap')) {
    f.water = true
    cue(s, 'open', n)
  }
  if (f.water && !b.wet && near(b, 'bowl')) {
    b.wet = true
    b.form = 'normal'
    cue(s, 'bowl', b)
  }
  if (!f.launched && b.jumped && near(b, 'weight')) {
    if (!b.wet) cue(s, 'light', b)
    else if (!near(n, 'launch')) cue(s, 'light', b)
    else {
      f.launched = true
      arc(n, 'launch', spots.pot.x, spots.pot.z, 1.08, 4.6)
      cue(s, 'launch', n)
    }
  }
  if (acts[1] && f.launched && !f.drain && !n.flight && near(n, 'pot')) {
    arc(n, 'pipe', 1.3, -25, 0.95, -1.65)
    cue(s, 'pipe', n)
  }
}

function rollers(s, acts, dt) {
  const [b, n] = s.players,
    f = s.flags
  // A check valve traps the charge only after the full revolution. Hysteresis
  // keeps the piston from chattering if the bread toes the edge of the pan.
  const loaded = near(b, 'ballast') && b.wet
  if (loaded && !f.ballast && !f.belt) cue(s, 'slot', b)
  f.ballast = loaded
  s.pressure = f.belt ? 1 : clamp(s.pressure + dt * (loaded ? 1.25 : -1), 0, 1)
  const pressure = s.pressure >= (f.pressure ? 0.58 : 0.88)
  if (pressure !== f.pressure) cue(s, pressure ? 'open' : 'rattle')
  f.pressure = pressure

  if (n.action === 'crank') {
    if (!pressure) {
      cue(s, 'rattle', n)
    } else if (n.actionTime <= 0) {
      f.belt = true
      s.pressure = 1
      cue(s, 'belt', n)
    }
  } else if (acts[1] && !f.belt) {
    if (near(n, 'fire')) {
      n.soft &= ~n.section
      cue(s, 'fire', n)
    } else if (near(n, 'steam')) {
      n.soft |= n.section
      cue(s, 'steam', n)
    } else if (near(n, 'crank') && n.soft === 2 && pressure) {
      stand(n, spots.crank.x, spots.crank.y, spots.crank.z + 1.15)
      n.floor = spots.crank.surface
      n.yaw = PI
      cue(s, 'crank', n)
      n.actionTime = 0.95
    } else if (near(n, 'crank')) cue(s, 'rattle', n)
  }
  if (f.belt && !f.dry && b.form === 'roll' && near(b, 'rollers')) {
    b.wet = false
    b.form = 'normal'
    f.dry = true
    cue(s, 'rollers', b)
  } else if (acts[0] && !f.dry && near(b, 'rollers')) cue(s, 'rattle', b)
}

function oven(s, dt) {
  const bread = s.players[0]
  if (!bread.wet && !bread.hard && near(bread, 'spray')) {
    bread.wet = true
    bread.form = 'normal'
    cue(s, 'bowl', bread)
  }
  // Cross-fed bellows: one player's weight cools the OTHER lane. Once a
  // player crosses, the exhaust on that side takes over driving the fan.
  for (const [role, p] of s.players.entries()) {
    const active = p.hard === 'baked' || near(p, role ? 'feedR' : 'feedL')
    // A complete stroke seats the valve. Crossing a pad at a run or
    // landing on it for an instant during a jump will not charge the lane.
    s.bellows[role] = active ? min(1, s.bellows[role] + dt / 0.26) : 0
    const charged = s.bellows[role] >= 1 || p.hard === 'baked'
    if (charged && !s.feed[role]) cue(s, 'slot')
    s.feed[role] = charged ? 1 : max(0, s.feed[role] - dt / 4)
  }
  s.flags.baked = s.players.every((p) => p.hard === 'baked')
}

function slice(s, acts) {
  const [b, n] = s.players,
    f = s.flags
  if (!f.cut && acts[0] && near(b, 'knife')) {
    b.form = 'cut'
    f.cut = true
    cue(s, 'knife', b)
  }
  // The offcut stays on the water switch. The moving half can now hold
  // the upper catch, which must stay depressed until the hook returns.
  const held = f.cut && b.form === 'cut' && near(b, 'latch')
  if (held && !f.latch) cue(s, 'slot', b)
  f.latch = f.drawer || held
  if (n.action === 'handle') {
    if (!f.latch) cue(s, 'rattle', n)
    else if (n.actionTime <= 0) {
      f.drawer = true
      cue(s, 'drawer', n)
    }
  } else if (acts[1] && !f.drawer) {
    if (near(n, 'boil') && f.cut) {
      n.soft |= n.section
      n.hard = ''
      cue(s, 'boil', n)
    } else if (near(n, 'dryer')) {
      n.soft &= ~n.section
      n.hard = n.soft ? '' : 'baked'
      cue(s, 'fire', n)
    } else if (near(n, 'handle') && f.latch && n.soft === 1) {
      stand(n, spots.handle.x, spots.handle.y, spots.handle.z - 0.95)
      n.floor = spots.handle.surface
      n.yaw = 0
      cue(s, 'handle', n)
      n.actionTime = 1.6
    } else if (near(n, 'handle') || near(n, 'boil')) cue(s, 'rattle', n)
  }
}

function freeze(s, dt) {
  const f = s.flags
  if (f.ice) return
  const left = near(s.players[0], 'freezeL')
  const right = near(s.players[1], 'freezeR')
  if ((left && !f.chillL) || (right && !f.chillR)) cue(s, 'freeze')
  f.chillL = left
  f.chillR = right
  s.chill = clamp(s.chill + dt * (left && right ? 1.25 : -1.5), 0, 1)
  if (s.chill >= 1) {
    for (const p of s.players) {
      p.hard = 'frozen'
      p.soft = 0
      p.form = 'normal'
    }
    f.ice = true
    cue(s, 'ice')
  }
}

// The frozen slice wedges the first pan's flat shoe; the rigid noodle fits
// the second one's narrow socket. Only the moving brush provides the kick.
function skillets(s, acts) {
  const f = s.flags
  for (const [role, player] of s.players.entries()) {
    if (player.flight) continue
    const pan = role ? spots.panR : spots.panL
    const done = role ? 'flipR' : 'flipL'
    if (acts[role] && player.ground && surfaces[player.floor]?.type === 'skillet') {
      if (!f[done] && player.hard === 'frozen' && near(player, pan.id)) {
        stand(player, pan.x, pan.y, pan.z)
        player.floor = pan.id
        player.yaw = Math.atan2(handles[role] - pan.x, sweeps[role] - pan.z)
        player.brace = true
        cue(s, 'slot', player)
      } else cue(s, 'rattle', player)
    }
    if (player.brace && abs(s.chefs[role] - handles[role]) <= 1.6) {
      const dish = role ? surfaces.dishR : surfaces.dishL
      player.brace = false
      f[done] = true
      arc(player, 'flip', dish.x, dish.z, role ? 0.87 : 1.04, role ? 2.72 : 3.46, dish.id)
      cue(s, 'launch', player)
    }
  }
  if (!f.pass && f.flipL && f.flipR && s.players.every((p) => !p.flight)) {
    f.pass = true
    cue(s, 'open')
  }
}

export function step(s, inputs = [], dt = 1 / 60) {
  if (s.won) return s
  s.time += dt
  clocks(s)
  const acts = []
  const prior = s.players.map(({ x, z }) => ({ x, z }))
  for (const [role, p] of s.players.entries()) {
    const i = inputs[role] || {}
    p.actionTime = max(0, p.actionTime - dt)
    // A sustained pull ends in the puzzle update after the partner has
    // moved, so stepping off on the last tick also releases the mechanism.
    const pulling = p.action === 'crank' || p.action === 'handle'
    if (!p.actionTime && !pulling) p.action = ''
    const held = (i.jump ? 1 : 0) | (i.act ? 2 : 0) | (i.skill ? 4 : 0)
    const pressed = held & ~p.held
    p.held = held
    if (pulling) continue
    if (p.flight) {
      flight(s, p, dt)
      continue
    }
    if (p.mount) {
      if (s.flags.riding || !(pressed & (1 | 2))) continue
      p.mount = ''
      p.buffer = 0
      cue(s, 'slot', p)
      continue
    }
    if (p.brace) {
      if (!(pressed & 1)) continue
      p.brace = false
    }
    if (pressed & 4) skill(s, role)
    acts[role] = !!(pressed & 2)
    if (role && s.cp === 1 && s.flags.launched && !s.flags.drain) continue
    if (pressed & 1) p.buffer = 0.14
    moveBody(s, role, i, dt, { cue, fall, machineryCollision, onFloor: binFloor })
  }
  const f = s.flags
  separate(s, prior)
  if (s.cp === 0) playBin(s, acts, dt, { cue, near, stand, arc, inputs })
  if (s.cp === 1) seesaw(s, acts)
  if (s.cp === 2) rollers(s, acts, dt)
  if (s.cp === 3) oven(s, dt)
  if (s.cp === 4) slice(s, acts)
  if (s.cp === 5) freeze(s, dt)
  if (s.cp >= 6 && s.cp <= 8) playAnnex(s, acts, dt, { cue, near, stand, arc, inputs })
  if (s.cp === 9) skillets(s, acts)
  if (s.cp === 10) {
    s.served = near(s.players[0], 'plateL') && near(s.players[1], 'plateR') ? s.served + dt : 0
    if (s.served >= 0.5) {
      s.won = true
      cue(s, 'win')
    }
  }
  for (const p of s.players) if (p.ground) p.jumped = false
  const unlocked = [binDone(s), f.drain, f.dry, f.baked, f.drawer, f.ice, f.flood, f.docked, f.gale, f.pass][
    s.cp
  ]
  if (unlocked && s.players.every((p) => beyond(s, p))) {
    s.cp++
    for (const p of s.players) {
      p.section = 1
      if (p.form !== 'cut') p.form = 'normal'
    }
    cue(s, 'checkpoint')
  }
  return s
}

function beyond(s, p) {
  // A change of floor, not a world-axis trigger: both partners have to
  // land on the far side, even if one has already gone around the bend.
  return p.ground && surfaces[p.floor]?.cp > s.cp
}
