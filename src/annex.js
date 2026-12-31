import { spots } from './level.js'
import { steamGates } from './annex-level.js'

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))
export function annexFlags(cp) {
  return {
    primed: false,
    waterline: +(cp > 6),
    rise: +(cp > 6),
    flood: cp > 6,
    moored: cp <= 7,
    riding: false,
    docked: cp > 7,
    turning: false,
    aloft: cp > 8,
    raised: cp > 8,
    refrost: +(cp > 8),
    gale: cp > 8,
  }
}
export function makeCart(cp) {
  return { x: cp > 7 ? 6 : 20, z: 13, y: cp > 7 ? 4 : 2, recoil: 0, steer: 0, spin: 0 }
}
export function annexSpawn(s, role) {
  if (s.cp === 7 && s.flags.docked) return { x: 6, y: 4, z: role ? 14.3 : 11.7 }
  if (s.cp === 8) {
    if (s.flags.raised && role) return { x: 16, y: 8, z: 35 }
    if (s.flags.aloft && !role) return { x: 3, y: 8, z: 34 }
  }
  return null
}

function attach(s, p, id, { cue, stand }) {
  const o = spots[id]
  stand(p, o.x, o.y, o.z)
  p.floor = o.surface
  p.mount = id
  p.yaw = s.cp === 7 ? -Math.PI / 2 : 0
  cue(s, 'slot', p)
}

// A wet slice is a moving piston. Only the forward stroke displaces water.
// The check valve holds the gain when returning for another pass. The noodle
// needs two flexible seals and a stiff shank to keep the channel open.
function pump(s, acts, dt, api) {
  const [b, n] = s.players,
    f = s.flags,
    { cue, near } = api
  if (f.flood) return
  if (f.waterline >= 1) {
    f.rise = Math.min(1, f.rise + dt / 0.72)
    if (f.rise === 1) {
      f.flood = true
      cue(s, 'open')
    }
    return
  }
  if (near(b, 'soak') && !b.wet) {
    b.hard = ''
    b.wet = true
    b.form = 'normal'
    cue(s, 'bowl', b)
  }
  if (acts[1]) {
    if (near(n, 'mist')) {
      n.soft |= n.section
      n.hard = ''
      cue(s, 'steam', n)
    } else if (near(n, 'dryPad')) {
      n.soft &= ~n.section
      n.hard = n.soft ? '' : 'baked'
      cue(s, 'fire', n)
    } else if (near(n, 'union')) {
      if (n.soft === 5) attach(s, n, 'union', api)
      else cue(s, 'rattle', n)
    }
  }
  const sealed = n.mount === 'union'
  if (near(b, 'ram') && b.wet && b.form === 'roll' && !f.primed) {
    f.primed = true
    cue(s, 'slot', b)
  }
  if (!b.ground || b.floor !== 'sluiceL' || Math.abs(b.x - 25) > 1.33 || b.form !== 'roll') f.primed = false
  if (!sealed) f.waterline = Math.max(0, f.waterline - dt * 0.66)
  else if (f.primed && b.z > -1.85 && b.z <= 3.3) {
    f.waterline = Math.min(1, f.waterline + (Math.max(0, b.vz) * dt) / 3.65)
    if (f.waterline >= 1) {
      b.wet = false
      b.form = 'normal'
      n.mount = ''
      f.primed = false
      cue(s, 'rollers', b)
    }
  }
  if (acts[0] && near(b, 'ram') && !f.primed) cue(s, 'rattle', b)
}

function trolley(s, acts, dt, api) {
  const [b, n] = s.players,
    f = s.flags,
    c = s.cart,
    { near, cue, inputs, stand } = api
  if (f.docked) return
  if (!f.riding) {
    for (const [role, id] of ['drive', 'reins'].entries()) {
      const p = s.players[role]
      if (acts[role] && near(p, id)) {
        if (role ? n.soft === 5 : b.form === 'roll') attach(s, p, id, api)
        else cue(s, 'rattle', p)
      }
    }
    if (b.mount === 'drive' && n.mount === 'reins') {
      f.moored = false
      f.riding = true
      cue(s, 'belt')
    }
    return
  }
  // Separate inputs permit steering at rest and braking between the two jets.
  // A missed gate knocks the car back a short distance, never off the rails.
  const dx = clamp(Number(inputs[0]?.x) || 0, -1, 1),
    dz = clamp(Number(inputs[1]?.z) || 0, -1, 1)
  c.steer = dz
  c.z = clamp(c.z + dz * dt * 4.9, 10, 16)
  const oldX = c.x
  c.x = clamp(c.x + (c.recoil > 0 ? 5 : dx * 3.05) * dt, 6, 20)
  c.recoil = Math.max(0, c.recoil - dt)
  for (const g of steamGates) {
    if (!c.recoil && Math.abs(c.x - g.x) < 1 && (c.z - 13) * g.dir < 1.5) {
      c.recoil = 0.47
      cue(s, 'hot')
    }
  }
  if (c.x < 8) c.z = 13 + (c.z - 13) * Math.min(1, (c.x - 6) / (oldX - 6 || 1))
  c.y = 2 + (20 - c.x) / 7
  c.spin += (c.x - oldX) * 2.4
  for (const [i, p] of s.players.entries()) {
    stand(p, c.x, c.y, c.z + (i ? 1.3 : -1.3))
    p.floor = ''
    p.travel = c.spin
    p.steer = c.steer
  }
  if (c.x === 6) {
    f.docked = true
    f.riding = false
    for (const p of s.players) {
      p.mount = ''
      p.floor = 'carriageEnd'
      p.travel = p.steer = 0
    }
    cue(s, 'drawer')
  }
}

function wind(s, acts, dt, api) {
  const [b, n] = s.players,
    f = s.flags,
    { cue, near, arc } = api
  if (f.gale) return
  if (!f.aloft) {
    if (acts[1] && near(n, 'kettle')) {
      n.soft = 7
      n.hard = ''
      cue(s, 'boil', n)
    } else if (acts[1] && near(n, 'clutch')) {
      if (n.soft === 7) attach(s, n, 'clutch', api)
      else cue(s, 'rattle', n)
    }
    if (acts[0] && near(b, 'fan')) {
      if (b.form === 'fold') attach(s, b, 'fan', api)
      else cue(s, 'rattle', b)
    }
    f.turning = n.mount === 'clutch'
    if (f.turning && b.mount === 'fan') {
      b.mount = ''
      n.mount = ''
      arc(b, 'sail', 3, 34, 2.1, 4.3, 'loft')
      cue(s, 'launch', b)
    }
    if (b.flight?.kind === 'sail') f.turning = true
  }
  if (acts[1] && near(n, 'cage') && !f.raised && n.soft === 7) attach(s, n, 'cage', api)
  if (!f.raised) {
    if (!b.wet && near(b, 'jug')) {
      b.wet = true
      b.form = 'normal'
      cue(s, 'bowl', b)
    }
    if (b.wet && near(b, 'basket') && n.mount === 'cage') {
      n.mount = ''
      arc(n, 'lift', 16, 35, 2.35, 1.65, 'condenser')
      cue(s, 'belt', n)
    } else if (acts[0] && near(b, 'basket') && !b.wet) cue(s, 'light', b)
    return
  }
  const cooling = near(b, 'frost') && near(n, 'frost')
  if (cooling && !f.refrost) cue(s, 'freeze')
  f.refrost = clamp(f.refrost + dt * (cooling ? 1.25 : -1), 0, 1)
  if (f.refrost >= 1) {
    for (const p of s.players) {
      p.hard = 'frozen'
      p.form = 'normal'
      p.soft = 0
      p.wet = false
    }
    f.gale = true
    cue(s, 'ice')
  }
}
export function playAnnex(s, acts, dt, api) {
  if (s.cp === 6) pump(s, acts, dt, api)
  if (s.cp === 7) trolley(s, acts, dt, api)
  if (s.cp === 8) wind(s, acts, dt, api)
}
