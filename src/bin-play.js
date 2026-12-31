import { binClimb } from './bin-level.js'
const platforms = Object.fromEntries(binClimb.map((q) => [q.id, q]))
const { max, min, abs } = Math

// Pressure, travel and spring impulses live in the replicated simulation.
// A toothed pawl and the folded wedge both release if their partner steps out.
export function binFlags(done = false) {
  return {
    slot: done,
    fork: done,
    open: done,
    pry: +done,
    pin: done,
    wind: +done,
    wound: done,
    springL: 0,
    springR: 0,
    socket: done,
    compression: +done,
    ladder: done,
  }
}
export const binDone = (s) => s.flags.ladder
export function binFloor(s, p) {
  if (s.cp !== 0) return
  if (p.floor === 'tray') p.mid = true
  // A detour onto the other can mustn't trap either player there.
  const ownCan = p === s.players[0] ? 'tin' : 'tinR'
  if (p.floor === ownCan) p.binCan = p.floor
}
export function binRespawn(s, role) {
  const p = s.players[role]
  if (p.mid) return { x: (role ? 1 : -1) * 1.48, y: platforms.tray.y, z: platforms.tray.z }
  if (p.binCan && s.flags.open) {
    const { x, y, z } = platforms[p.binCan]
    return { x, y, z }
  }
  return null
}
export function binFallY(s, p) {
  return p.mid ? -6.4 : p.binCan ? -8.96 : -12
}

function wedge(s, acts, dt, { cue, near }) {
  const [b, n] = s.players,
    f = s.flags
  const slot = near(b, 'slot') && b.form === 'fold'
  if (slot && !f.slot) cue(s, 'slot', b)
  if (!slot && near(b, 'slot') && acts[0]) cue(s, 'rattle', b)
  f.slot = slot
  if (!near(n, 'fork') || n.soft) f.fork = false
  else if (acts[1] && !f.fork) {
    f.fork = true
    cue(s, 'fork', n)
  }
  f.pry = min(1, max(0, f.pry + dt * (f.fork && slot ? 1.45 : -2.24)))
  if (f.pry >= 1) {
    f.open = true
    cue(s, 'open')
  }
}

function ratchet(s, acts, dt, { cue, near }) {
  const [b, n] = s.players,
    f = s.flags
  if (!near(n, 'pin') || n.soft) f.pin = false
  else if (acts[1] && !f.pin) {
    f.pin = true
    cue(s, 'pin', n)
  }
  const inTrack = b.ground && b.floor === 'tin' && abs(b.z - platforms.tin.z) < 0.78
  if (acts[0] && inTrack && b.form !== 'roll') cue(s, 'rattle', b)
  if (f.pin) {
    // A freewheel retains travel on the return stroke. A short stroke
    // therefore never requires resetting the puzzle, just a second pass.
    if (inTrack && b.form === 'roll') f.wind = min(1, f.wind + (max(0, b.vx) * dt) / 1.44)
  } else {
    f.wind = max(0, f.wind - dt * 1.22)
  }
  if (f.wind >= 1) {
    f.wound = true
    cue(s, 'belt')
  }
}

function springs(s, acts, dt, { cue, near }) {
  const f = s.flags
  for (const [i, id] of ['socket', 'socketR'].entries()) {
    const key = i ? 'springR' : 'springL',
      p = s.players[i]
    f[key] = max(0, f[key] - dt)
    if (near(p, id) && p.jumped) {
      f[key] = 1.12
      cue(s, 'slot', p)
    } else if (near(p, id) && acts[i]) cue(s, 'rattle', p)
  }
  if (f.springL && f.springR) f.socket = true
  if (f.socket) {
    f.compression = min(1, f.compression + dt * 2.4)
    if (f.compression >= 1) {
      f.ladder = true
      cue(s, 'open')
    }
  }
}

export function playBin(s, acts, dt, api) {
  const f = s.flags
  if (!f.open) wedge(s, acts, dt, api)
  else if (!f.wound) ratchet(s, acts, dt, api)
  else if (!f.ladder) springs(s, acts, dt, api)
}
