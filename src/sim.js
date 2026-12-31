// Deterministic simulation shared between offline split-screen and the room server.
// Only JSON-safe values enter the state, so a snapshot never depends on a renderer.
import { platforms, binRadius, surfaces, checkpoints, spots, boiler, sweeps, handles } from './level.js'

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
  if (s.cp === 0 && p.mid) {
    const tray = surfaces.tray
    stand(p, tray.x + shift(role) * 0.72, tray.y, tray.z)
  } else if (s.cp === 3 && p.hard === 'baked') {
    stand(p, 20, surfaces.kiln.y, role ? spots.ovenR.z : spots.ovenL.z)
  } else if (c.yaw === PI / 2) {
    stand(p, c.x, c.y, c.z + shift(role))
  } else {
    stand(p, c.x + shift(role), c.y, c.z)
  }
  p.floor = surfaceAt(s, p)?.id ?? ''
  p.yaw = c.yaw
}

function completed(cp) {
  return {
    slot: cp > 0,
    fork: cp > 0,
    open: cp > 0,
    socket: cp > 0,
    ladder: cp > 0,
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
    flipL: cp > 6,
    flipR: cp > 6,
    pass: cp > 6,
  }
}

export function createGame(cp = 0) {
  cp = Number.isInteger(cp) ? clamp(cp, 0, checkpoints.length - 1) : 0
  const s = {
    players: [],
    time: 0,
    cp,
    flags: completed(cp),
    chefs: [0, 0],
    pressure: cp > 2 ? 1 : 0,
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
      hard: cp > 5 ? 'frozen' : cp === 4 || (cp === 5 && bread) ? 'baked' : '',
      form: bread && cp === 5 ? 'cut' : 'normal',
      soft: bread ? 0 : [0, 0, 7, 2, 0, 1, 0, 0][cp],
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

function contains(q, x, z, margin = 0) {
  if (q.radius) return hypot(x - q.x, z - q.z) <= q.radius + margin
  return abs(x - q.x) <= q.w / 2 + margin && abs(z - q.z) <= q.d / 2 + margin
}

// Keep feet out of the riser until they clear it. Resolve only the entering
// axis so that a player can slide along an edge and line up for a jump.
function ledges(s, p, oldX, oldY, oldZ) {
  for (const q of platforms) {
    if (q.flag && !s.flags[q.flag]) continue
    if (q.y <= max(oldY, p.y) || (q.inBin && q.y > oldY + 1.75)) continue
    if (!contains(q, p.x, p.z, 0.16) || contains(q, oldX, oldZ, 0.159)) continue
    if (q.radius) {
      const factor = (q.radius + 0.16) / max(0.001, hypot(p.x - q.x, p.z - q.z))
      p.x = q.x + factor * (p.x - q.x)
      p.z = q.z + factor * (p.z - q.z)
    } else if (abs(oldZ - q.z) >= q.d / 2 + 0.159) {
      p.z = q.z + Math.sign(oldZ - q.z) * (q.d / 2 + 0.16)
    } else {
      p.x = q.x + Math.sign(oldX - q.x) * (q.w / 2 + 0.16)
    }
  }
}

function move(s, role, i, dt) {
  const p = s.players[role]
  const ax = clamp(Number(i.x) || 0, -1, 1),
    az = clamp(Number(i.z) || 0, -1, 1)
  const len = hypot(ax, az),
    norm = max(1, len)
  const speed = p.wet ? 4 : p.form === 'roll' ? 6.25 : 5.5
  const response = p.ground ? (p.hard === 'frozen' && s.cp === 5 ? 9 : 17) : 9
  const blend = min(1, dt * response)
  p.vx = mix(p.vx, (ax * speed) / norm, blend)
  p.vz = mix(p.vz, (az * speed) / norm, blend)
  if (len > 0.01) {
    const angle = Math.atan2(ax, az) - p.yaw
    p.yaw += Math.atan2(sin(angle), Math.cos(angle)) * min(1, dt * 18)
  }
  const wasGrounded = p.ground
  p.buffer = max(0, p.buffer - dt)
  p.coyote = wasGrounded ? 0.1 : max(0, p.coyote - dt)
  if (p.buffer > 0 && p.coyote > 0) {
    p.vy = p.wet ? 7.5 : 8.7
    p.buffer = p.coyote = 0
    p.jumped = true
    cue(s, 'jump', p)
  }
  const oldX = p.x,
    oldY = p.y,
    oldZ = p.z
  p.x += p.vx * dt
  p.z += p.vz * dt
  p.y += p.vy * dt - 11 * dt * dt
  p.vy -= 22 * dt
  if (s.cp === 0 && p.y < 0 && p.z > -8) {
    const radius = hypot(p.x, p.z)
    if (radius > binRadius - 0.4) {
      const ratio = (binRadius - 0.4) / radius
      p.x *= ratio
      p.z *= ratio
    }
    p.z = max(p.z, -7.84)
  }
  ledges(s, p, oldX, oldY, oldZ)
  machineryCollision(s, p, role)
  p.ground = false
  p.floor = ''
  if (p.vy <= 0) {
    // One-way landing surfaces, with a small allowance at toes and heels.
    let top = -Infinity
    for (const q of platforms) {
      if (q.flag && !s.flags[q.flag]) continue
      if (oldY < q.y - 1e-5 || p.y > q.y || q.y <= top) continue
      if (!contains(q, p.x, p.z, 0.08)) continue
      top = q.y
      p.floor = q.id
    }
    if (Number.isFinite(top)) {
      p.y = top
      p.vy = 0
      p.ground = true
      if (p.floor === 'tray') p.mid = true
    }
  }
  if (s.cp >= 5 && sweeps.some((z, k) => abs(z - p.z) < 0.75 && abs(p.x - s.chefs[k]) < 1.6 && p.y < 1.06)) {
    fall(s, role, 'caught')
  } else if (p.y < (s.cp === 0 ? (p.mid ? -6.42 : -12) : -2.5)) {
    fall(s, role, 'fall')
  }
}

// Contacts follow the actual equipment. Falling off the outside edges of
// the counters is allowed, and the open branches can be explored in either
// direction. Only the two steel shutters and the boiler block a path.
function machineryCollision(s, p, role) {
  if (s.cp >= 5 && !s.flags.pass && p.z > -0.31) {
    p.z = -0.31
    p.vz = min(0, p.vz)
  }
  const dx = p.x - boiler.x,
    dz = p.z - boiler.z
  const distance = hypot(dx, dz)
  if (distance < boiler.radius + 0.2) {
    const push = (boiler.radius + 0.2) / max(distance, 0.001)
    p.x = boiler.x + dx * push
    p.z = boiler.z + dz * push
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
      stand(p, 12.4, surfaces.kiln.y, lane.z)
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
  if (a.kind === 'flip') {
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

function bin(s, acts) {
  const [b, n] = s.players,
    f = s.flags
  if (acts[0] && !f.slot && near(b, 'slot') && b.form === 'fold') {
    f.slot = true
    cue(s, 'slot', b)
  } else if (acts[0] && !f.slot && near(b, 'slot')) cue(s, 'rattle', b)
  if (acts[1] && !f.fork && near(n, 'fork') && !n.soft) {
    f.fork = true
    cue(s, 'fork', n)
  }
  if (!f.open && f.fork && f.slot) {
    f.open = true
    cue(s, 'open')
  }
  if (f.open && !f.ladder) {
    const pressed = near(b, 'socket') && b.form === 'roll'
    if (!f.socket && pressed) cue(s, 'slot', b)
    f.socket = pressed
    if (acts[0] && !pressed && near(b, 'socket')) cue(s, 'rattle', b)
    if (acts[1] && !pressed && near(n, 'pin')) cue(s, 'rattle', n)
    if (pressed && near(n, 'pin') && !n.soft && acts[1]) {
      f.ladder = true
      cue(s, 'open', n)
    }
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
    if (active && !s.feed[role]) cue(s, 'slot')
    s.feed[role] = active ? 1 : max(0, s.feed[role] - dt / 4)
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
    if (p.brace) {
      if (!(pressed & 1)) continue
      p.brace = false
    }
    if (pressed & 4) skill(s, role)
    acts[role] = !!(pressed & 2)
    if (role && s.cp === 1 && s.flags.launched && !s.flags.drain) continue
    if (pressed & 1) p.buffer = 0.14
    move(s, role, i, dt)
  }
  const f = s.flags
  if (s.cp === 0) bin(s, acts)
  if (s.cp === 1) seesaw(s, acts)
  if (s.cp === 2) rollers(s, acts, dt)
  if (s.cp === 3) oven(s, dt)
  if (s.cp === 4) slice(s, acts)
  if (s.cp === 5) freeze(s, dt)
  if (s.cp === 6) skillets(s, acts)
  if (s.cp === 7) {
    s.served = near(s.players[0], 'plateL') && near(s.players[1], 'plateR') ? s.served + dt : 0
    if (s.served >= 0.5) {
      s.won = true
      cue(s, 'win')
    }
  }
  for (const p of s.players) if (p.ground) p.jumped = false
  const unlocked = [f.ladder, f.drain, f.dry, f.baked, f.drawer, f.ice, f.pass][s.cp]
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
