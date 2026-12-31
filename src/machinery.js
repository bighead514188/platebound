import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { spots, surfaces } from './level.js'

const { PI, cos, sin, hypot, exp } = Math
const { clamp, smoothstep } = T.MathUtils
const half = PI / 2,
  tau = 2 * PI
const iron = 0x2e3030,
  enamel = 0x174441,
  brass = 0xc79655,
  bronze = 0x805132
const silver = 0xc3c6c0,
  ivory = 0xf1dfb6,
  red = 0x912f21,
  green = 0x267f63
const metal = new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.55, roughness: 0.365 })
const matte = new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.08, roughness: 0.65 })

function group(parent, x = 0, y = 0, z = 0) {
  const result = new T.Group()
  result.position.set(x, y, z)
  parent.add(result)
  return result
}

// Keep every mechanically independent part to a single draw.
function casting(parent, material = metal) {
  const pieces = []
  function add(geo, color, x, y, z, rx = 0, ry = 0, rz = 0) {
    const part = geo.index ? geo.toNonIndexed() : geo
    part.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z)
    const rgb = new T.Color(color)
    const normals = part.attributes.normal
    const tint = new Float32Array(normals.count * 3)
    for (let i = 0; i < normals.count; ++i) {
      const light = 0.89 + normals.getY(i) * 0.11
      tint[i * 3] = rgb.r * light
      tint[i * 3 + 1] = rgb.g * light
      tint[i * 3 + 2] = rgb.b * light
    }
    part.setAttribute('color', new T.BufferAttribute(tint, 3))
    part.deleteAttribute('uv')
    pieces.push(part)
  }
  return {
    box(c, x, y, z, w, h, d, r = 0, ...angles) {
      add(r ? new RoundedBoxGeometry(w, h, d, 1, r) : new T.BoxGeometry(w, h, d), c, x, y, z, ...angles)
    },
    post(c, x, y, z, r, length, rx = 0, rz = 0, sides = 14) {
      add(new T.CylinderGeometry(r, r, length, sides), c, x, y, z, rx, 0, rz)
    },
    rim(c, x, y, z, radius, thickness, rx = 0, arc = tau, rz = 0) {
      add(new T.TorusGeometry(radius, thickness, 7, 36, arc), c, x, y, z, rx, 0, rz)
    },
    pipe(c, radius, points, segments = 20) {
      const line = new T.CatmullRomCurve3(points.map((v) => new T.Vector3(...v)))
      add(new T.TubeGeometry(line, segments, radius, 7), c, 0, 0, 0)
    },
    finish() {
      const result = new T.Mesh(mergeGeometries(pieces), material)
      result.castShadow = result.receiveShadow = material === metal || material === matte
      parent.add(result)
      return result
    },
  }
}

function lamp(parent, x, y, z, r = 0.067) {
  const material = new T.MeshStandardMaterial({ color: 0x332c24, roughness: 0.181 })
  const lens = new T.Mesh(new T.SphereGeometry(r, 12, 8), material)
  lens.position.set(x, y, z)
  parent.add(lens)
  return (ok, amount = 1) => {
    material.emissive.set(ok ? 0x4cdbad : 0xff6524)
    material.emissiveIntensity = amount
  }
}

function onSpot(player, spot) {
  return (
    player.ground && Math.abs(player.y - spot.y) < 0.6 && hypot(player.x - spot.x, player.z - spot.z) <= spot.r
  )
}

// Shared by the fulcrum and its scale. Static weight compresses the spring
// only part way. A jump supplies the remaining impulse, even on an empty arm.
export function paddleLoad(s, t) {
  const [bread, noodle] = s.players
  const occupied = !s.flags.launched && onSpot(bread, spots.weight)
  const seated = !s.flags.launched && onSpot(noodle, spots.launch)
  const loaded = occupied && bread.wet && seated
  const launch = noodle.flight?.kind === 'launch'
  const age = launch ? noodle.flight.t : bread.action === 'light' ? 0.4 - bread.actionTime : 0
  const bounce = loaded ? Math.max(0, sin(t * 5.7)) ** 4 : 0
  const strike = sin(age * 26) * exp(-8.2 * age)
  const load = occupied ? (bread.wet ? 0.704 : 0.325) : 0
  // Leave the dial short of green until both contacts trip under impact.
  const target = launch ? 1 : load - 0.126 * bounce
  const tilt = (occupied ? (bread.wet ? 0.029 : 0.012) : 0) - (seated ? 0.037 : 0) - bounce * 0.022
  const kick = launch ? 0.287 * (1 - smoothstep(age, 0.034, 0.41)) : strike * (bread.wet ? 0.217 : 0.067)
  return { occupied, seated, launch, target, tilt, kick, strike }
}

// The scale lives beside the handle so a player on the paddle cannot hide it.
// Its spring, dial and second contact follow the weight and fulcrum separately.
function balance(scene) {
  const root = group(scene, -4.34, surfaces.chop.y, spots.weight.z)
  const frame = casting(root)
  frame.box(enamel, 0, 0.093, 0, 1.27, 0.18, 0.914, 0.078)
  frame.box(iron, 0, 0.202, 0, 1.15, 0.081, 0.777, 0.032)
  frame.post(silver, 0, 0.532, 0, 0.078, 0.719)
  frame.box(bronze, 0.621, 0.127, 0, 1.013, 0.082, 0.23, 0.036)
  frame.box(brass, 1.63, 0.07, 0, 1.281, 0.121, 0.898, 0.045)
  for (const x of [-0.49, 0.49]) {
    frame.post(silver, x, 0.396, 0, 0.044, 0.381)
    frame.post(brass, x, 0.24, 0, 0.103, 0.107, 0, 0, 6)
  }
  frame.pipe(bronze, 0.036, [
    [0.45, 0.107, -0.27],
    [0.902, 0.089, -0.74],
    [3.9, 0.055, -0.726],
    [4.33, 0.149, -0.33],
  ])
  frame.finish()

  const spring = casting(group(root, 0, 0.248, 0))
  const helix = Array.from({ length: 66 }, (_, i) => {
    const a = (i * tau) / 13
    return [0.225 * cos(a), i * 0.008, 0.225 * sin(a)]
  })
  spring.pipe(brass, 0.029, helix, 100)
  const coil = spring.finish()
  const dial = group(root, 0, 1.306, 0)
  dial.rotation.x = -0.25
  const casework = casting(dial)
  casework.post(enamel, 0, 0, 0, 0.678, 0.384, half, 0, 42)
  casework.rim(brass, 0, 0, 0.203, 0.639, 0.044)
  casework.rim(silver, 0, 0, 0.212, 0.588, 0.019)
  casework.post(iron, 0, -0.565, 0, 0.146, 0.174)
  casework.finish()
  const face = casting(dial, matte)
  face.post(ivory, 0, 0, 0.208, 0.59, 0.021, half, 0, 48)
  face.rim(green, 0, 0, 0.224, 0.494, 0.037, 0, 0.815, -0.053)
  face.rim(red, 0, 0, 0.224, 0.494, 0.022, 0, 1.498, 1.73)
  for (let j = -10; j <= 10; ++j) {
    const a = 0.157 * j
    face.box(
      iron,
      0.408 * sin(a),
      0.408 * cos(a),
      0.235,
      j % 5 ? 0.015 : 0.027,
      j % 5 ? 0.048 : 0.092,
      0.014,
      0,
      0,
      0,
      -a
    )
  }
  face.post(iron, 0, -0.303, 0.223, 0.114, 0.029, half)
  face.finish()
  const ready = lamp(dial, 0, -0.3, 0.244, 0.083)
  const needle = group(dial, 0, 0, 0.261)
  const shaft = casting(needle, matte)
  shaft.box(red, 0, 0.168, 0, 0.038, 0.591, 0.027, 0.011)
  shaft.post(iron, 0, 0, 0.021, 0.072, 0.062, half)
  shaft.post(brass, 0, 0, 0.056, 0.037, 0.021, half)
  shaft.finish()
  // The second contact is mounted on the rim, outside the standing area.
  const seat = group(scene, spots.launch.x, spots.launch.y, spots.launch.z + 1.125)
  const socket = casting(seat)
  socket.box(enamel, 0, 0.109, 0, 0.733, 0.182, 0.341, 0.069)
  socket.post(brass, 0, 0.212, 0, 0.159, 0.078)
  for (const d of [-1, 1]) socket.post(silver, d * 0.266, 0.202, 0, 0.044, 0.039, 0, 0, 6)
  socket.finish()
  const contact = lamp(seat, 0, 0.252, 0, 0.111)
  let load = 0,
    previous = 0
  return (s, t) => {
    const { occupied, seated, target, launch, strike } = paddleLoad(s, t)
    load += (target - load) * (1 - exp(-19 * clamp(t - previous, 0, 0.18)))
    previous = t
    const travel = clamp(load + strike * 0.31, 0, launch ? 1.08 : 0.766)
    needle.rotation.z = 1.512 - travel * 2.734
    coil.scale.y = 1 - 0.48 * travel
    dial.position.y = 1.304 - 0.25 * travel
    dial.rotation.z = strike * 0.083
    ready(launch, launch || occupied ? 1.22 : 0.16)
    contact(seated || launch, seated || launch ? 1.29 : occupied ? 0.93 + 0.43 * sin(9 * t) : 0.21)
  }
}

// A brass strainer rises through the broth, its two leaves slide apart,
// and the water traces tightening spirals into the hidden pipe.
function whirlpool(scene) {
  const root = group(scene, spots.pot.x, spots.pot.y + 0.322, spots.pot.z)
  const collar = casting(root)
  collar.post(iron, 0, 0.001, 0, 0.695, 0.018, 0, 0, 46)
  collar.post(0x101415, 0, 0.017, 0, 0.563, 0.02, 0, 0, 46)
  collar.rim(silver, 0, 0.052, 0, 0.57, 0.026, half)
  collar.rim(brass, 0, 0.034, 0, 0.668, 0.044, half)
  for (let j = 0; j < 8; ++j) {
    const a = (tau * j) / 8
    collar.post(silver, 0.635 * sin(a), 0.077, 0.635 * cos(a), 0.031, 0.028, 0, 0, 6)
  }
  collar.finish()
  const grates = [-1, 1].map((d) => {
    const halfGrate = casting(root)
    for (let i = -3; i <= 3; i++) {
      const length = Math.sqrt(0.54 ** 2 - (0.14 * i) ** 2)
      halfGrate.box(silver, d * length * 0.5, 0.049, 0.14 * i, length, 0.034, 0.051, 0.012)
    }
    halfGrate.box(bronze, 0.054 * d, 0.045, 0, 0.069, 0.033, 1.081, 0.012)
    return halfGrate.finish()
  })
  const foam = group(root)
  const streams = casting(
    foam,
    new T.MeshBasicMaterial({
      color: 0xf9f4db,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      opacity: 0.66,
    })
  )
  for (let i = 0; i < 9; ++i) {
    const points = Array.from({ length: 19 }, (_, j) => {
      const u = j / 18
      const a = i * 2.4 + u * (1.26 + 0.402 * sin(i))
      const r = 0.622 + u * (1.04 + 0.152 * cos(i))
      return [r * sin(a), 0.048 + 0.018 * cos(7 * u + i), r * cos(a)]
    })
    streams.pipe(i % 2 ? 0x92c6c5 : ivory, i % 3 ? 0.011 : 0.022, points, 23)
  }
  streams.finish()
  const droplets = new T.InstancedMesh(
    new T.SphereGeometry(1, 7, 4),
    new T.MeshStandardMaterial({ color: 0xdff5e7, roughness: 0.15 }),
    64
  )
  root.add(droplets)
  const drop = new T.Object3D()
  let start = null
  return (s, t) => {
    const p = s.players[1]
    root.visible = s.flags.launched && p.flight?.kind !== 'launch'
    if (!root.visible) {
      start = null
      return
    }
    start ??= s.flags.drain ? t - 2 : t
    const u = smoothstep(t - start, 0, 0.64)
    root.scale.setScalar(Math.max(0.003, u))
    const out = s.flags.drain ? 1 : p.flight?.kind === 'pipe' ? p.flight.t / p.flight.duration : 0
    const swirl = Math.max(0.19, 1 - out)
    grates[0].position.x = -0.618 * u
    grates[1].position.x = 0.618 * u
    foam.rotation.y = -t * (s.flags.drain ? 0.52 : 1.93)
    foam.scale.setScalar(0.723 + 0.277 * swirl)
    for (let i = 0; i < droplets.count; ++i) {
      const f = (i * 0.2331 + t * (0.7 + (i % 4) * 0.089)) % 1
      const a = i * 2.39996 - 4.416 * f
      const r = 0.407 + 1.296 * (1 - f)
      const amp = (0.024 + (i % 7) * 0.004) * sin(PI * f) * swirl
      drop.position.set(sin(a) * r, 0.07 + amp * 0.81, cos(a) * r)
      drop.scale.set(amp * 1.56, amp, amp)
      drop.rotation.y = a
      drop.updateMatrix()
      droplets.setMatrixAt(i, drop.matrix)
    }
    droplets.instanceMatrix.needsUpdate = true
  }
}

function wheel(parent, x, y, z, radius, count) {
  const rotor = group(parent, x, y, z)
  const cog = casting(rotor)
  cog.post(iron, 0, 0, 0, radius, 0.117, half, 0, 24)
  cog.rim(brass, 0, 0, 0.057, 0.79 * radius, radius * 0.088)
  for (let j = 0; j < count; j++) {
    const a = (j * tau) / count
    cog.box(brass, sin(a) * radius, cos(a) * radius, 0, (radius * 2.61) / count, 0.081, 0.122, 0, 0, 0, -a)
  }
  for (let j = 0; j < 5; ++j) {
    const a = (j * tau) / 5
    cog.box(
      bronze,
      sin(a) * radius * 0.48,
      cos(a) * radius * 0.48,
      0.075,
      0.046,
      radius * 0.59,
      0.03,
      0,
      0,
      0,
      -a
    )
  }
  cog.post(silver, 0, 0, 0.081, 0.073, 0.047, half, 0, 6)
  cog.finish()
  return rotor
}

// Attached to the same sightline group as the rollers so that lowering the
// camera behind the press never leaves a set of gears suspended in mid-air.
export function createTransmission(scene) {
  const root = group(scene, 0, 0, spots.crank.z)
  const body = casting(root)
  // The side coupling presents two rigid sockets with a curved gap in between.
  body.box(enamel, 0.886, 0.59, -0.404, 1.26, 1.18, 0.324, 0.056)
  body.box(iron, 0.886, 0.69, -0.229, 1.09, 0.894, 0.08, 0.03)
  body.box(bronze, 0.901, 0.083, -0.266, 1.52, 0.165, 0.953, 0.047)
  for (const d of [-1, 1]) {
    const x = 0.886 + 0.338 * d
    body.post(brass, x, 0.52, -0.116, 0.086, 0.489)
    body.post(silver, x, 0.746, -0.116, 0.133, 0.072)
    body.post(iron, x, 0.788, -0.116, 0.088, 0.015)
    body.post(iron, x, 0.341, -0.116, 0.113, 0.132, 0, 0, 6)
  }
  body.rim(bronze, 0.886, 0.741, -0.216, 0.338, 0.067, 0, PI)
  const arc = casting(root, new T.MeshBasicMaterial({ vertexColors: true }))
  arc.rim(0xefd59c, 0.886, 0.741, -0.116, 0.338, 0.053, 0, PI)
  const bridge = arc.finish()
  const lenses = []
  for (let j = -1; j <= 1; j++) {
    const x = 0.886 + j * 0.256
    body.post(brass, x, 0.209, 0.142, 0.103, 0.135, half)
    lenses.push(lamp(root, x, 0.216, 0.218))
  }
  body.box(iron, -0.656, 0.374, -0.433, 1.608, 0.757, 0.234, 0.047)
  body.post(bronze, -0.672, 0.212, -0.282, 0.09, 2.21, 0, half)
  const gears = [wheel(root, -0.236, 0.426, -0.181, 0.336, 18), wheel(root, -0.841, 0.426, -0.181, 0.233, 12)]
  const belt = group(root, -1.224, 0.626, 0.32)
  const shaft = casting(belt)
  shaft.post(brass, 0, 0, 0, 0.125, 0.391, 0, half)
  for (const d of [-1, 1]) shaft.post(iron, 0.157 * d, 0, 0, 0.153, 0.037, 0, half)
  shaft.box(silver, 0, 0.122, 0, 0.271, 0.012, 0.043)
  shaft.finish()
  body.pipe(bronze, 0.086, [
    [-0.839, 0.42, -0.38],
    [-0.915, 0.48, 0.231],
    [-1.053, 0.624, 0.32],
  ])
  const rollerLight = lamp(root, -1.424, 0.871, 0.673, 0.09)
  body.post(brass, -1.424, 0.87, 0.629, 0.142, 0.092, half)
  body.finish()
  return (s, t) => {
    root.visible = s.players.some((p) => hypot(p.x - spots.crank.x, p.z - spots.crank.z) < 29)
    if (!root.visible) return
    const n = s.players[1]
    const engaged = n.action === 'crank'
    const spin = s.flags.belt ? t * 3.4 : engaged ? (0.95 - n.actionTime) * 6.6 : 0
    gears[0].rotation.z = spin
    gears[1].rotation.z = 0.24 - spin * 1.5
    belt.rotation.x = spin * 1.5
    const ready = n.soft === 2 || engaged || s.flags.belt
    bridge.visible = ready
    const pulse = 0.93 + 0.16 * sin(t * 5.1)
    for (let j = 0; j < 3; j++) {
      const match = s.flags.belt || !!(n.soft & (1 << j)) === (j === 1)
      lenses[j](match, match ? 1.23 : 0.38)
    }
    rollerLight(s.flags.belt, s.flags.belt ? pulse : 0.15)
  }
}

// Keep the blade, falling slice and release bolt on one clock. A rewind or
// joining a room after the cut should go straight to the latched position.
export function cutTiming(s) {
  const bread = s.players[0]
  const age = !s.flags.cut ? -1 : bread.action === 'knife' ? 0.4 - bread.actionTime : 0.4
  const contact = 0.15
  const fall = smoothstep(age, contact, 0.227)
  const press = smoothstep(age, 0.227, 0.266)
  const release = smoothstep(age, 0.266, 0.327)
  const lift = smoothstep(age, 0.313, 0.364)
  return { age, contact, fall, press, release, lift }
}

function slides(scene) {
  const q = surfaces.drawer
  const root = group(scene, q.x, q.y, q.z + q.d / 2)
  root.rotation.y = Math.PI
  const base = casting(root)
  const stages = [group(root), group(root), group(root)]
  const pieces = stages.map((stage) => casting(stage))
  // The nested channels stow inside the refrigerator fascia. Their stops
  // overlap slightly when extended, as on a real full-extension drawer.
  for (const direction of [-1, 1]) {
    const x = direction * (q.w * 0.5 + 0.016)
    base.box(iron, x, -0.38, 0.093, 0.512, 0.964, 0.219, 0.048)
    for (let i = 0; i < 3; ++i) {
      const part = pieces[i]
      const offset = x + direction * (0.217 - i * 0.091)
      part.box(i % 2 ? silver : bronze, offset, -0.34, -0.65, 0.104, 0.371 - 0.054 * i, 1.55, 0.025)
      for (const d of [-1, 1]) {
        part.box(brass, offset, -0.34 + d * (0.175 - 0.026 * i), -0.65, 0.143, 0.053, 1.552, 0.016)
      }
      for (const d of [-0.154, -0.61, -1.21]) {
        part.post(iron, offset + 0.047 * direction, -0.338, d, 0.042, 0.064, 0, half, 6)
      }
      part.box(brass, offset, -0.332, 0.145, 0.159, 0.372, 0.063, 0.027)
    }
  }
  const tip = pieces[2]
  tip.box(iron, 0, -0.305, 0.094, q.w, 0.27, 0.168, 0.051)
  tip.box(brass, 0, -0.305, 0.184, q.w - 0.26, 0.032, 0.032)
  for (const d of [-1, 1]) tip.post(silver, d * 1.95, -0.298, 0.181, 0.071, 0.086, half, 0, 6)
  for (const part of pieces) part.finish()
  base.finish()

  const lock = group(scene, spots.handle.x, spots.handle.y, spots.handle.z + 0.65)
  lock.rotation.y = PI
  const links = casting(lock)
  links.box(enamel, -1.176, 0.218, 0.113, 0.516, 0.42, 0.651, 0.051)
  links.post(brass, -1.172, 0.223, 0.443, 0.137, 0.073, half)
  for (const d of [-1, 1]) {
    links.box(iron, d * 0.79, 0.021, 0.205, 0.132, 0.063, 1.361, 0.021)
    links.box(brass, d * 0.79, 0.055, 0.206, 0.071, 0.028, 1.284)
  }
  links.finish()
  // The jaw has two straight guides and a curved tip. Three inspection
  // windows respond to the actual shape presented to the lock.
  const profile = group(lock, -1.23, 0.47, 0.07)
  profile.rotation.x = -0.71
  const jaw = casting(profile)
  jaw.box(enamel, 0, 0.29, 0, 1.046, 0.71, 0.18, 0.08)
  jaw.box(iron, 0, 0.3, 0.095, 0.967, 0.616, 0.058, 0.024)
  jaw.pipe(brass, 0.038, [
    [-0.33, 0.339, 0.148],
    [-0.33, 0.475, 0.149],
    [-0.225, 0.538, 0.149],
    [0.28, 0.538, 0.149],
    [0.369, 0.476, 0.149],
    [0.369, 0.351, 0.149],
    [0.29, 0.311, 0.149],
  ])
  const windows = [-0.289, 0, 0.289].map((x) => {
    jaw.post(brass, x, 0.158, 0.137, 0.104, 0.054, half)
    return lamp(profile, x, 0.158, 0.17, 0.07)
  })
  jaw.finish()
  const safety = lamp(lock, -1.172, 0.223, 0.48, 0.092)
  const bolt = casting(lock)
  bolt.post(silver, -0.96, 0.209, 0.154, 0.083, 0.75, 0, half)
  const catchPin = bolt.finish()
  return (s) => {
    const n = s.players[1]
    const progress = s.flags.drawer
      ? 1
      : n.action === 'handle'
        ? smoothstep(1.6 - n.actionTime, 0.412, 1.592)
        : 0
    for (let i = 0; i < stages.length; i++) {
      stages[i].position.z = Math.max(0, progress * (q.d - 0.158) - (2 - i) * ((q.d - 0.158) / 2.5))
    }
    const release = Number(s.flags.latch)
    for (const [j, light] of windows.entries()) {
      const seated = s.flags.drawer || !!(n.soft & (4 >> j)) === (j === 2)
      light(seated, release ? 1.05 : 0.19)
    }
    safety(release > 0.86, s.flags.drawer ? 0.28 : 0.97)
    catchPin.position.x = -0.362 * release
  }
}

export function createMachinery(scene) {
  const systems = [balance, whirlpool, slides].map((build, i) => {
    const node = group(scene)
    const { x, z } = [spots.weight, spots.pot, spots.handle][i]
    return { node, x, z, update: build(node) }
  })
  return (s, t) => {
    for (const { node, x, z, update } of systems) {
      node.visible = s.players.some((p) => hypot(p.x - x, p.z - z) < 30)
      if (node.visible) update(s, t)
    }
  }
}
