// Geometry used by both the room server and offline play. Y is always at
// the feet. Rendering (including rig sway and squash) never drives contacts.
import { platforms, surfaces, spots, sweeps, boiler, binRadius, binObstacles, extraObstacles } from './level.js'
import { binFallY } from './bin-play.js'

const { abs, min, max, hypot, sin, cos } = Math
const clamp = (n, lo, hi) => min(hi, max(lo, n))
const EPS = 1e-6

export function contains(q, x, z, margin = 0) {
  const r = q.radius ?? q.r
  if (r != null) return hypot(x - q.x, z - q.z) <= r + margin
  return abs(x - q.x) <= q.w / 2 + margin && abs(z - q.z) <= q.d / 2 + margin
}

// The strand's toes define its contact patch when straight. Each boiled
// third loses vertical reach; the flexible upper body needs room to bend.
export function bodyShape(p, role) {
  if (role) {
    const mask = p.hard ? 0 : p.soft
    const front = mask & 1,
      middle = (mask >> 1) & 1,
      back = (mask >> 2) & 1
    return { r: mask ? 0.32 : 0.19, h: 2.63 - 0.18 * (middle + back) - 0.1 * front }
  }
  const wet = p.wet ? 0.88 : 1
  if (p.form === 'cut') return { r: 0.27, h: 1.47 }
  if (p.form === 'roll') return { r: 0.33, h: 0.31 + 0.55 * wet }
  if (p.form === 'fold') return { r: 0.35, h: 0.31 + 0.75 * wet }
  return { r: 0.47, h: 0.31 + 1.16 * wet }
}

// Local hull samples cover the crust, the curled back and the lateral
// excursion of the strand. These are body-space rest poses, not animations.
// They rotate with the replicated heading so a turn beside a wall is solid.
function volume(p, role) {
  const shape = bodyShape(p, role)
  const samples = []
  const c = cos(p.yaw),
    s = sin(p.yaw)
  function add(x, z, r, bottom, top = shape.h) {
    samples.push({ dx: c * x + s * z, dz: c * z - s * x, r, bottom, top })
  }
  if (role) {
    // The strand is built from the feet up. An elbow displaces every
    // straight section above it. Alternating elbows cancel their offsets.
    let offset = 0
    let y = 0.26
    for (const bit of [4, 2, 1]) {
      const curved = !p.hard && p.soft & bit
      const next = curved ? offset + (bit === 2 ? -0.44 : bit === 4 ? 0.44 : 0.34) : offset
      const top = bit === 1 ? shape.h : y + (curved ? 0.59 : 0.77)
      if (curved) add((offset + next) / 2, 0, 0.15, y, top)
      if (next) add(next, 0, 0.14, curved ? (y + top) / 2 : y, top)
      offset = next
      y = top
    }
  } else if (p.form === 'roll') {
    add(0, -0.29, 0.27, 0.29)
  } else if (p.form === 'fold') {
    for (const sign of [-1, 1]) add(0.26 * sign, -0.17, 0.206, 0.29)
  } else if (p.form === 'cut') {
    add(-0.16, 0, 0.17, 0.29)
  } else {
    for (const sign of [-1, 1]) add(0.39 * sign, 0, 0.17, 0.29)
  }
  return { ...shape, samples }
}

function equipment() {
  const solids = []
  // Local offsets follow each machine when a station moves.
  const box = (o, x, z, w, d, top, bottom = 0, extra) =>
    solids.push({ x: o.x + x, z: o.z + z, w, d, y: o.y + bottom, top: o.y + top, ...extra })
  const drum = (o, x, z, r, top, bottom = 0) =>
    solids.push({ x: o.x + x, z: o.z + z, r, y: o.y + bottom, top: o.y + top })
  const { tap, bowl, weight, pot, ballast, rollers, crank, spray, ovenL, ovenR, knife, handle } = spots
  drum(tap, 0, -0.58, 0.45, 1.1)
  box(tap, 0, 0.1, 1.41, 0.27, 1.58, 0.14)
  drum(bowl, -0.23, -1.52, 0.158, 1.65)
  box(bowl, -0.23, -1.08, 0.32, 1, 1.75, 1.2)
  drum(tap, 1.94, 0.5, 0.58, 1.1)
  drum(tap, 2.2, -0.5, 0.4, 0.77)
  box(weight, -1.84, 0, 1.35, 0.71, 1.96)
  drum(pot, 0, 0, 2, 0.32, -6)

  solids.push({ ...boiler, y: -6, top: 1.62 }, { ...boiler, radius: 3.51, y: 1.62, top: 7.2 })
  box(ballast, 0, -1.41, 1.24, 0.4, 1.6)
  box(crank, 0, -0.44, 1.9, 1.38, 0.45)
  box(crank, 0, 0.04, 1.74, 0.86, 1.82, 0.3)
  box(crank, -2.19, -0.08, 2.55, 0.95, 1.2)
  for (const sign of [-1, 1]) box(rollers, sign * 1.09, -0.28, 0.66, 1.83, 1.68)
  box(rollers, 0, -0.34, 1.82, 0.72, 0.48)
  box(rollers, 0, -0.34, 1.82, 0.72, 1.75, 1.03)

  // Solid post, raised spray head and two independently retracting guards.
  drum(spray, 0, -0.86, 0.155, 2.22)
  drum(spray, 0, 0, 0.344, 2.23, 1.79)
  box(spray, 0, -0.43, 0.19, 0.86, 2.3, 2.04)
  const oven = { ...ovenL, z: (ovenL.z + ovenR.z) / 2 }
  for (const side of [-1, 1]) box(oven, 0, side * 4.67, 4.94, 1.77, 2.1)
  box(oven, 0, 0, 4.61, 0.4, 0.94)
  for (const [lane, spot] of [ovenL, ovenR].entries()) {
    box(spot, -2.14, 0, 0.55, 3.76, 1.17, 0, { lane })
  }

  box(knife, -1.68, -0.35, 0.44, 0.7, 0.5)
  box(knife, -0.04, -0.35, 3.28, 0.15, 3.4)
  drum(surfaces.shelf, -0.02, 5.9, 2.33, 3.3, -11)
  box(handle, 0, 0.65, 1.85, 0.41, 0.65, 0, { unless: 'drawer' })
  box(handle, 1.18, 0.53, 0.52, 0.66, 0.75)
  for (const side of [-1, 1]) box(surfaces.cooler, 5.3 * side, 0.23, 1.13, 5.02, 1.95)
  // Screen edges and latches occupy space even while the progression
  // checks in sim.js prevent completely clearing a locked screen.
  const { eastBank, kiln, grill } = surfaces
  box(eastBank, eastBank.w / 2, kiln.z - eastBank.z, 0.32, 6.15, 1.63, 0, { unless: 'dry' })
  box(kiln, kiln.w / 2, 0, 0.32, 6.34, 1.63, 0, { unless: 'baked' })
  for (const side of [-1, 1]) box(grill, side * 5.791, grill.d / 2 + 0.35, 0.42, 0.5, 1.95)
  return solids
}

// Distribute immutable geometry once. The padded cells include neighbours
// within a full body width. Switches are read from the individual game.
const cells = new Map()
const cell = (x) => Math.floor(x / 6)
const key = (x, z) => x + z * 1024
const nearby = (p) => cells.get(key(cell(p.x), cell(p.z))) || []
// Open prep tables have a shallow slab on four posts. Raised piston
// bridges, ice shelves and the drawer have accessible undersides as well.
function platformBodies(q) {
  const open = ['carver', 'shelf', 'clamp', 'pull', 'westBank', 'eastBank', 'mill', 'stove', 'simmer'].includes(
    q.id
  )
  const legs = []
  function post(dx, dz, r) {
    legs.push({ x: q.x + dx, z: q.z + dz, y: -6, top: q.y - 0.2, r, flag: q.flag })
  }
  let thickness = 24
  if (open) {
    thickness = 0.8
    for (const a of [-1, 1]) for (const b of [-1, 1]) post(a * (q.w / 2 - 0.38), b * (q.d / 2 - 0.38), 0.21)
  } else if (q.type === 'bridge' && q.id !== 'spoon') {
    thickness = 0.54
    for (const side of [-1, 1]) post(0, side * (q.d / 2 - 0.59), 0.42)
  } else if (q.type === 'drawer' || q.id === 'spoon' || q.type === 'trolley' || q.type === 'float') {
    thickness = 0.58
  } else if (q.id.startsWith('ice') || q.id.startsWith('slide')) {
    thickness = 0.76
    if (q.id.startsWith('ice')) post(0, 0, 1.33)
  }
  return [{ ...q, top: q.y, y: q.y - (q.thickness ?? thickness), floor: q.id }, ...legs]
}
const blocks = platforms.flatMap(platformBodies)
for (const o of [...blocks, ...equipment(), ...binObstacles, ...extraObstacles]) {
  const w = (o.radius ?? o.r ?? o.w / 2) + 1
  const d = (o.radius ?? o.r ?? o.d / 2) + 1
  for (let x = cell(o.x - w); x <= cell(o.x + w); x++)
    for (let z = cell(o.z - d); z <= cell(o.z + d); z++) {
      const id = key(x, z)
      if (!cells.has(id)) cells.set(id, [])
      cells.get(id).push(o)
    }
}

function active(s, q) {
  if (q.flag && !s.flags[q.flag]) return false
  if (q.unless && s.flags[q.unless]) return false
  return q.lane == null || !(s.cp >= 3 && s.oven && s.feed[1 - q.lane] > 0)
}

// Preserve tangential velocity. In particular, holding a diagonal into a
// cabinet must still let a player slide along it and round the corner.
function push(p, nx, nz, depth) {
  p.x += nx * depth
  p.z += nz * depth
  const inward = min(0, nx * p.vx + nz * p.vz)
  p.vx -= nx * inward
  p.vz -= nz * inward
}

// Nearest point on a box gives rounded corners instead of oversized
// rectangular hit boxes. Handle a newly raised solid under a stationary
// player explicitly, as its nearest exterior point may not be unique.
function contact(p, q, r, resolve, x = 0, z = 0) {
  let dx = p.x + x - q.x,
    dz = p.z + z - q.z
  const radius = q.r ?? q.radius
  if (radius != null) r += radius
  else {
    const w = q.w / 2,
      d = q.d / 2
    if (abs(dx) >= w + r || abs(dz) >= d + r) return false
    if (abs(dx) <= w && abs(dz) <= d) {
      if (resolve) {
        if (w - abs(dx) < d - abs(dz)) push(p, dx < 0 ? -1 : 1, 0, r + w - abs(dx))
        else push(p, 0, dz < 0 ? -1 : 1, r + d - abs(dz))
      }
      return true
    }
    dx -= clamp(dx, -w, w)
    dz -= clamp(dz, -d, d)
  }
  const dist2 = dx * dx + dz * dz
  if (dist2 >= (r - EPS) ** 2) return false
  if (resolve) {
    const dist = Math.sqrt(dist2)
    if (dist > EPS) push(p, dx / dist, dz / dist, r - dist)
    else push(p, 1, 0, r)
  }
  return true
}

function slide(s, p, body) {
  // A face correction can bring another wall into contact at an inside
  // corner. Iterate only in the cells which actually produced a hit.
  for (let pass = 0; pass <= 4; pass++) {
    const check = pass === 4,
      slack = check ? 0.008 : 0
    let hit = false
    for (const q of nearby(p)) {
      if (p.y >= q.top - EPS || p.y + body.h <= q.y + EPS || !active(s, q)) continue
      // Resolve the narrow feet first. Leaving a ledge should not add a
      // torso-width horizontal teleport to the first airborne frame.
      const r = min(body.r, 0.08 + 1.35 * (q.top - p.y))
      if (contact(p, q, r - slack, !check)) hit = true
      for (const sample of body.samples) {
        if (p.y + sample.bottom >= q.top - EPS || p.y + sample.top <= q.y + EPS) continue
        if (contact(p, q, sample.r - slack, !check, sample.dx, sample.dz)) hit = true
      }
    }
    if (s.cp === 0 && p.y < 0 && p.z >= -8) {
      const inside = (dx, dz, r) => {
        const x = p.x + dx,
          z = p.z + dz,
          d = hypot(x, z),
          edge = binRadius - r
        if (d > edge + EPS + slack) {
          if (!check) push(p, -x / d, -z / d, d - edge)
          hit = true
        }
      }
      inside(0, 0, body.r)
      for (const t of body.samples) if (p.y + t.bottom < 0) inside(t.dx, t.dz, t.r)
    }
    if (!hit) return true
  }
  return false
}

// Test crossings along Y before resolving sides. A jump from underneath
// a shelf hits its underside even if the entire slab is thinner than a tick.
function vertical(s, p, body, dt) {
  const y = p.y
  p.y += p.vy * dt - 11 * dt * dt
  p.vy -= 22 * dt
  p.ground = false
  p.floor = ''
  for (const q of nearby(p)) {
    if (!active(s, q)) continue
    if (q.floor && y >= q.top - EPS && p.y <= q.top && contains(q, p.x, p.z, 0.08)) {
      p.y = q.top
      p.vy = 0
      p.ground = true
      p.floor = q.floor
    } else if (p.y > y && p.y + body.h > q.y) {
      if (y + body.h <= q.y + EPS && contact(p, q, body.r, false)) {
        p.y = q.y - body.h
        p.vy = 0
      }
      for (const t of body.samples) {
        if (y + t.top <= q.y + EPS && p.y + t.top > q.y && contact(p, q, t.r, false, t.dx, t.dz)) {
          p.y = q.y - t.top
          p.vy = 0
        }
      }
    }
  }
}

export function moveBody(s, role, i, dt, { cue, fall, machineryCollision, onFloor }) {
  const p = s.players[role]
  const ax = clamp(Number(i.x) || 0, -1, 1),
    az = clamp(Number(i.z) || 0, -1, 1)
  const len = hypot(ax, az)
  const speed = (p.wet ? 4 : p.form === 'roll' ? 6.25 : 5.5) / max(1, len)
  const response = p.ground && !(p.hard === 'frozen' && s.cp === 5) ? 17 : 9
  const blend = min(1, dt * response)
  p.vx += (ax * speed - p.vx) * blend
  p.vz += (az * speed - p.vz) * blend
  if (len > 0.01) {
    const angle = Math.atan2(ax, az) - p.yaw
    p.yaw += Math.atan2(sin(angle), cos(angle)) * min(1, dt * 18)
  }
  p.buffer = max(0, p.buffer - dt)
  p.coyote = p.ground ? 0.1 : max(0, p.coyote - dt)
  if (p.buffer > 0 && p.coyote > 0) {
    p.vy = p.wet ? 7.5 : 8.7
    p.buffer = p.coyote = 0
    p.jumped = true
    cue(s, 'jump', p)
  }
  const body = volume(p, role)
  // Keep each horizontal advance below the narrowest contact radius.
  // Server snapshots and local frames run exactly the same solver.
  const steps = max(1, Math.ceil((hypot(p.vx, p.vz) * dt) / 0.1))
  const sub = dt / steps
  for (let j = 0; j < steps; j++) {
    p.x += p.vx * sub
    p.z += p.vz * sub
    slide(s, p, body)
    vertical(s, p, body, sub)
    // A character dropping into a slit narrower than its body has missed
    // both lips. Resolve the fall once grace time runs out, instead of
    // alternating penetration between the two walls for the whole descent.
    if (!slide(s, p, body) && p.coyote < EPS && p.vy < -2.2) {
      fall(s, role, 'fall')
      return
    }
  }
  machineryCollision(s, p, role)
  if (p.ground) onFloor(s, p)
  if (
    s.cp >= surfaces.grill.cp - 1 &&
    p.y < 1.06 &&
    sweeps.some((z, k) => abs(z - p.z) < 0.75 && abs(p.x - s.chefs[k]) < 1.6)
  ) {
    fall(s, role, 'caught')
  } else if (p.y < (s.cp === 0 ? binFallY(s, p) : -2.5)) {
    fall(s, role, 'fall')
  }
}

function fixed(p) {
  return p.mount || p.brace || p.floor === 'pot' || p.action === 'crank' || p.action === 'handle'
}

function displacement(p, prev) {
  return fixed(p) ? 0 : hypot(p.x - prev.x, p.z - prev.z)
}

// Reject any correction that would knock a partner off their current
// landing or through a solid. Try the other shoulder on a crowded ledge.
function shifted(s, p, body, x, z) {
  if (x === p.x && z === p.z) return p
  const next = { ...p, x, z }
  if (!slide(s, next, body)) return null
  if (
    p.ground &&
    p.floor &&
    !nearby(next).some(
      (q) => q.floor === p.floor && active(s, q) && abs(q.top - p.y) < EPS && contains(q, next.x, next.z, 0.08)
    )
  )
    return null
  return next
}
// Account for the crust and bends that actually reach the partner's
// height. A raised tip can harmlessly pass over a rolled-up partner.
function reach(shape, nx, nz, bottom, top) {
  let extent = shape.r
  for (const t of shape.samples) {
    if (t.top > bottom && t.bottom < top) extent = max(extent, t.r + nx * t.dx + nz * t.dz)
  }
  return extent
}

export function separate(s, prior) {
  const [a, b] = s.players
  if (a.flight || b.flight) return
  if (abs(a.x - b.x) > 1.55 || abs(a.z - b.z) > 1.55) return
  const A = volume(a, 0),
    B = volume(b, 1)
  if (a.y >= b.y + B.h || b.y >= a.y + A.h) return
  let dx = a.x - b.x,
    dz = a.z - b.z,
    d = hypot(dx, dz)
  const distance = d
  const da = displacement(a, prior[0]),
    db = displacement(b, prior[1])
  if (fixed(a) && fixed(b)) return
  if (d < EPS) {
    dx = prior[0].x - prior[1].x
    dz = prior[0].z - prior[1].z
    d = hypot(dx, dz)
    if (d < EPS) {
      dx = -1
      dz = 0
      d = 1
    }
  }
  const nx = dx / d,
    nz = dz / d
  const dy = b.y - a.y
  const span = reach(A, -nx, -nz, dy, dy + B.h) + reach(B, nx, nz, -dy, A.h - dy) + 0.03
  if (distance >= span - EPS) return
  const weight = fixed(a) ? 0 : fixed(b) ? 1 : da + db > EPS ? da / (da + db) : 0.5
  // Bias the sidestep toward the side the players already chose. A
  // perfectly head-on approach uses a deterministic tie break so peers
  // and the server agree even for simultaneous opposing inputs.
  const tangent = nx * (a.z - prior[0].z - (b.z - prior[1].z)) - nz * (a.x - prior[0].x - (b.x - prior[1].x))
  const side = (tangent < -EPS ? -1 : 1) * min(0.12, (0.6 * (da + db)) / span)
  for (const angle of [side, -side, 0, 0.4, -0.4, 0.85, -0.85, 1.57, -1.57]) {
    const x = span * (nx * cos(angle) - nz * sin(angle)) - (a.x - b.x)
    const z = span * (nz * cos(angle) + nx * sin(angle)) - (a.z - b.z)
    const pa = shifted(s, a, A, a.x + x * weight, a.z + z * weight)
    if (!pa) continue
    const pb = shifted(s, b, B, b.x - x * (1 - weight), b.z - z * (1 - weight))
    if (!pb || hypot(pa.x - pb.x, pa.z - pb.z) < span - EPS) continue
    Object.assign(a, pa)
    Object.assign(b, pb)
    return
  }
}
