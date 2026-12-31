// Deterministic simulation shared between offline split-screen and the room server.
// Only JSON-safe values enter the state, so a snapshot never depends on a renderer.
import { platforms, binRadius, surfaces, checkpoints, spots, boundaries, sweeps } from './level.js'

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
  } else {
    stand(p, c.x + shift(role), c.y, c.z)
  }
  p.floor = surfaceAt(s, p)?.id ?? ''
  p.yaw = Math.PI
}

function completed(cp) {
  return {
    slot: cp > 0,
    fork: cp > 0,
    open: cp > 0,
    socket: cp > 0,
    ladder: cp > 0,
    launched: cp > 1,
    drain: cp > 1,
    belt: cp > 2,
    dry: cp > 2,
    baked: cp > 3,
    cut: cp > 4,
    drawer: cp > 4,
    ice: cp > 5,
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
  s.chefs[0] = 4.4 * sin((s.time * PI) / 2.6)
  s.chefs[1] = -4.4 * sin((s.time * PI) / 2.2 + 0.7)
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
    if (q.y <= max(oldY, p.y) || q.y > oldY + 1.75) continue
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
  } else {
    p.x = clamp(p.x, -5.62, 5.62)
    p.z = min(7.8, p.z)
  }
  ledges(s, p, oldX, oldY, oldZ)
  // Keep the pair on the same task while the partner finishes their crossing.
  if (s.cp < boundaries.length) p.z = max(p.z, boundaries[s.cp] - 2.7)
  if (s.cp === 2 && !s.flags.dry) p.z = max(p.z, -35)
  if (s.cp === 3) heat(s, p, role)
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
  if (s.cp === 6 && sweeps.some((z, k) => abs(z - p.z) < 0.75 && abs(p.x - s.chefs[k]) < 1.6 && p.y < 1.06)) {
    fall(s, role, 'caught')
  } else if (p.y < (s.cp === 0 ? (p.mid ? -6.42 : -12) : -2.5)) {
    fall(s, role, 'fall')
  }
}

function heat(s, p, role) {
  if (p.hard === 'baked') {
    p.z = min(p.z, -43.5)
    if (!s.flags.baked) p.z = max(p.z, -47)
    return
  }
  if (p.z > -39.5) return
  if (!s.oven || abs(p.x - (role ? 2 : -2)) > 1.65) {
    if (p.z < -39.65) {
      stand(p, role ? 2 : -2, surfaces.kiln.y, -38.6)
      cue(s, 'hot', p)
    } else {
      p.z = -39.45
      p.vz = 0
    }
  } else if (p.z <= -43.5) {
    p.hard = 'baked'
    p.form = 'normal'
    p.wet = false
    p.soft = 0
    cue(s, 'bake', p)
  }
}

function arc(p, kind, x, z, duration, height) {
  const y = kind === 'pipe' ? surfaces.press.y : spots.pot.y
  p.floor = ''
  p.flight = { kind, x, y, z, fromX: p.x, fromY: p.y, fromZ: p.z, duration, height, t: 0 }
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
  if (!b.wet && near(b, 'bowl')) {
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

function rollers(s, acts) {
  const [b, n] = s.players,
    f = s.flags
  if (acts[1] && !f.belt) {
    if (near(n, 'fire')) {
      n.soft &= ~n.section
      cue(s, 'fire', n)
    } else if (near(n, 'steam')) {
      n.soft = 7
      cue(s, 'steam', n)
    } else if (near(n, 'crank') && n.soft === 2) {
      stand(n, 2.5, spots.crank.y, -30.85)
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
  }
}

function slice(s, acts) {
  const [b, n] = s.players,
    f = s.flags
  if (!f.cut && acts[0] && near(b, 'knife')) {
    b.form = 'cut'
    f.cut = true
    cue(s, 'knife', b)
  }
  if (acts[1] && !f.drawer) {
    if (near(n, 'boil')) {
      // The unimmersed sections rest against the hot rim and dry again.
      n.soft = n.section
      n.hard = ''
      cue(s, 'boil', n)
    } else if (near(n, 'handle') && f.cut && n.soft === 1) {
      stand(n, 1, spots.handle.y, -53.3)
      n.yaw = PI
      cue(s, 'handle', n)
      n.actionTime = 1.6
    } else if (near(n, 'handle')) cue(s, 'rattle', n)
  }
}

function freeze(s) {
  for (const [role, p] of s.players.entries()) {
    if (p.hard !== 'frozen' && near(p, role ? 'freezeR' : 'freezeL')) {
      p.hard = 'frozen'
      p.soft = 0
      p.form = 'normal'
      cue(s, 'freeze', p)
    }
  }
  if (!s.flags.ice && s.players.every((p) => p.hard === 'frozen')) {
    s.flags.ice = true
    cue(s, 'ice')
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
    if (!p.actionTime) {
      if (p.action === 'crank') {
        s.flags.belt = true
        cue(s, 'belt', p)
      } else if (p.action === 'handle') {
        s.flags.drawer = true
        cue(s, 'drawer', p)
      } else p.action = ''
    }
    const held = (i.jump ? 1 : 0) | (i.act ? 2 : 0) | (i.skill ? 4 : 0)
    const pressed = held & ~p.held
    p.held = held
    if (p.action === 'crank' || p.action === 'handle') continue
    if (p.flight) {
      flight(s, p, dt)
      continue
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
  if (s.cp === 2) rollers(s, acts)
  if (s.cp === 3) {
    const bread = s.players[0]
    if (!bread.wet && !bread.hard && near(bread, 'spray')) {
      bread.wet = true
      bread.form = 'normal'
      cue(s, 'bowl', bread)
    }
    f.baked = s.players.every((p) => p.hard === 'baked')
  }
  if (s.cp === 4) slice(s, acts)
  if (s.cp === 5) freeze(s)
  if (s.cp === 7) {
    s.served = near(s.players[0], 'plateL') && near(s.players[1], 'plateR') ? s.served + dt : 0
    if (s.served >= 0.5) {
      s.won = true
      cue(s, 'win')
    }
  }
  for (const p of s.players) if (p.ground) p.jumped = false
  const unlocked = [f.ladder, f.drain, f.dry, f.baked, f.drawer, f.ice, true][s.cp]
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
  return p.z <= boundaries[s.cp] && p.y === checkpoints[s.cp + 1]?.y && p.ground
}
