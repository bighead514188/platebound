import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { createActor, createChef } from './actors.js'
import { cutTiming } from './machinery.js'
import { spots, sweeps, surfaces, handles } from './level.js'

const { PI, sin, cos } = Math
const right = PI / 2,
  tau = PI * 2
const V = (x, y, z) => new T.Vector3(x, y, z)
const teal = 0x255054,
  jade = 0x2f836f,
  ink = 0x292d2f,
  steel = 0x929da2
const silver = 0xd8dfdf,
  gold = 0xc7a269,
  copper = 0xb77b58,
  white = 0xe6ddc6
const crimson = 0x953829,
  wood = 0x693e29,
  lemon = 0xd0ac74
const skin = 0xbb321e,
  herb = 0x457032,
  vein = 0x899554,
  moss = 0x39562a
const porcelain = 0xf1eee5,
  frost = 0xc1d9db,
  water = 0x577a70

// A shared atlas retains a single draw per subassembly. The green and blue
// channels of the surface map hold microsurface roughness and metallic response.
function atelierFinish() {
  const size = 256,
    w = size * 4,
    h = size * 2
  const color = new Uint8ClampedArray(w * h * 4)
  const surface = new Uint8ClampedArray(color.length)
  let seed = 153
  const rand = () => (seed = (seed * 48271) % 2147483647) / 2147483647
  for (let j = 0; j < size; ++j) {
    const line = rand() - 0.5
    for (let i = 0; i < size; ++i) {
      const grain = rand() - 0.5
      const scratch = line * 0.7 + grain * 0.3 + sin(i * 0.05 + j * 7.12) * 0.15
      const patina = cos(i * 0.09 + sin(j * 0.07)) * sin(j * 0.046 + cos(i * 0.014))
      const woodline = j * 0.44 + 3.2 * sin(0.027 * j + i * 0.018) + 0.53 * sin(i * 0.027)
      const write = (slot, value, rough, metal) => {
        const offset = 4 * ((j + (slot >> 2) * size) * w + (slot % 4) * size + i)
        color[offset] = color[offset + 1] = color[offset + 2] = value
        color[offset + 3] = 255
        surface[offset + 1] = rough
        surface[offset + 2] = metal
        surface[offset + 3] = 255
      }
      write(0, 212 + grain * 62 + patina * 12, 150 - grain * 65, 87)
      write(1, 223 + scratch * 69 + patina * 7, 77 - scratch * 80, 202)
      write(2, 215 + scratch * 44 + patina * 20, 94 - scratch * 55 + patina * 27, 187)
      write(3, 197 + 32 * sin(woodline) + 19 * sin(3.62 * woodline) + scratch * 80, 108 + grain * 36, 6)
      write(4, 218 + grain * 35 + patina * 17, 78 + 29 * patina + grain * 49, 0)
      write(5, 249 + grain * 11, 51 + grain * 7, 0)
      write(6, 217 + grain * 55 + patina * 24, 150 + grain * 90, 12)
      write(7, 222 + 28 * sin(patina * 9) + grain * 11, 32 + patina * 21, 51)
    }
  }
  const atlas = (bytes) => {
    const tex = new T.DataTexture(new Uint8Array(bytes.buffer), w, h)
    tex.magFilter = T.LinearFilter
    tex.minFilter = T.LinearMipMapLinearFilter
    tex.generateMipmaps = true
    tex.needsUpdate = true
    return tex
  }
  const channels = atlas(surface)
  return new T.MeshStandardMaterial({
    vertexColors: true,
    map: atlas(color),
    roughness: 1,
    roughnessMap: channels,
    metalness: 1,
    metalnessMap: channels,
  })
}
function finishSlot(c) {
  if (c === steel || c === silver) return 1
  if (c === gold || c === copper) return 2
  if (c === wood || c === lemon) return 3
  if (c === skin || c === herb || c === vein || c === moss) return 4
  if (c === porcelain || c === white) return 5
  if (c === frost) return 6
  if (c === water) return 7
  return 0
}
const paint = atelierFinish()
const lit = new T.MeshBasicMaterial({ vertexColors: true })
const ballGeo = new T.SphereGeometry(1, 10, 7)

// Feathered contact shadows stay readable when dynamic shadows are disabled.
// The same falloff texture gives the plume of hot steam a soft edge.
function softFalloff() {
  const rgba = new Uint8Array(64 * 64 * 4)
  for (let j = 0; j < 64; j++)
    for (let i = 0; i < 64; i++) {
      const r = Math.hypot(i - 31.5, j - 31.5) / 31.5
      const a = (1 - T.MathUtils.smoothstep(r, 0, 1)) ** 1.45
      rgba.set([255, 255, 255, Math.round(255 * a)], 4 * (j * 64 + i))
    }
  const texture = new T.DataTexture(rgba, 64, 64)
  texture.minFilter = texture.magFilter = T.LinearFilter
  texture.needsUpdate = true
  return texture
}
const falloff = softFalloff()
const shade = new T.MeshBasicMaterial({
  map: falloff,
  color: 0x1a110c,
  vertexColors: true,
  depthWrite: false,
  transparent: true,
})
function contacts(parent, footprints) {
  const planes = footprints.map(([x, y, z, w, d, opacity]) => {
    const plane = new T.PlaneGeometry(w, d).rotateX(-right).translate(x, y, z)
    const tint = new Float32Array(16).fill(1)
    for (let i = 0; i < 4; ++i) tint[i * 4 + 3] = opacity
    plane.setAttribute('color', new T.BufferAttribute(tint, 4))
    return plane
  })
  mesh(parent, mergeGeometries(planes), shade)
}

function group(parent, x = 0, y = 0, z = 0) {
  const item = new T.Group()
  item.position.set(x, y, z)
  parent.add(item)
  return item
}
function mesh(parent, geo, material, x = 0, y = 0, z = 0) {
  const shape = new T.Mesh(geo, material)
  shape.position.set(x, y, z)
  shape.receiveShadow = shape.castShadow = !material.isMeshBasicMaterial
  parent.add(shape)
  return shape
}

// Bake each rigid subassembly into one draw call, including its bevels and trim.
function batch(parent, material = paint) {
  const parts = []
  function add(geometry, c, x, y, z, rx = 0, ry = 0, rz = 0) {
    const geo = geometry.index ? geometry.toNonIndexed() : geometry
    geo.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z)
    const { uv, normal, color } = geo.attributes
    const slot = finishSlot(c)
    const colors = new Float32Array(geo.attributes.position.count * 3)
    const tint = new T.Color(c)
    for (let j = 0; j < uv.count; ++j) {
      const u = T.MathUtils.clamp(uv.getX(j), 0, 1)
      const v = T.MathUtils.clamp(uv.getY(j), 0, 1)
      uv.setXY(j, ((slot % 4) + 0.032 + 0.936 * u) / 4, ((slot >> 2) + 0.032 + 0.936 * v) / 2)
      const ao = material === paint ? 0.9 + 0.1 * normal.getY(j) : 1
      colors[j * 3] = tint.r * ao * (color ? color.getX(j) : 1)
      colors[j * 3 + 1] = tint.g * ao * (color ? color.getY(j) : 1)
      colors[j * 3 + 2] = tint.b * ao * (color ? color.getZ(j) : 1)
    }
    geo.setAttribute('color', new T.BufferAttribute(colors, 3))
    parts.push(geo)
  }
  return {
    add,
    box(c, x, y, z, w, h, d, r = 0, ...rot) {
      const geo = r ? new RoundedBoxGeometry(w, h, d, 1, r) : new T.BoxGeometry(w, h, d)
      add(geo, c, x, y, z, ...rot)
    },
    egg(c, x, y, z, a, b = a, d = a, ...rot) {
      add(ballGeo.clone().scale(a, b, d), c, x, y, z, ...rot)
    },
    drum(c, x, y, z, r, h, ...rot) {
      add(new T.CylinderGeometry(r, r, h, r > 1 ? 44 : 16), c, x, y, z, ...rot)
    },
    ring(c, x, y, z, r, thickness, rx = right) {
      add(new T.TorusGeometry(r, thickness, 7, r > 1 ? 52 : 24), c, x, y, z, rx)
    },
    path(c, r, points) {
      const curve = new T.CatmullRomCurve3(points.map((p) => V(...p)))
      add(new T.TubeGeometry(curve, points.length * 3, r, 8), c, 0, 0, 0)
    },
    finish() {
      return mesh(parent, mergeGeometries(parts), material)
    },
  }
}

// Small local instanced particle systems. No texture downloads or per-frame objects.
function spray(parent, geometry, colors, count, opacity, sample) {
  const material = new T.MeshBasicMaterial({
    transparent: opacity < 1,
    opacity,
    depthWrite: opacity === 1,
  })
  if (geometry.type === 'PlaneGeometry') material.map = falloff
  const cloud = new T.InstancedMesh(geometry, material, count)
  const particle = new T.Object3D()
  cloud.frustumCulled = false
  for (let i = 0; i < count; ++i) cloud.setColorAt(i, new T.Color(colors[i % colors.length]))
  parent.add(cloud)
  cloud.instanceMatrix.setUsage(T.DynamicDrawUsage)
  return (t) => {
    for (let i = 0; i < count; ++i) {
      sample(particle, t, i, i * 2.39996)
      particle.updateMatrix()
      cloud.setMatrixAt(i, particle.matrix)
    }
    cloud.instanceMatrix.needsUpdate = true
  }
}

function oven(parent) {
  const centerZ = (spots.ovenL.z + spots.ovenR.z) / 2
  const root = group(parent, spots.ovenL.x, surfaces.kiln.y, centerZ)
  root.rotation.y = -right
  const base = batch(root),
    floorHeat = batch(root, lit)
  const lanes = []
  const tapX = spots.spray.z - centerZ,
    tapZ = spots.ovenL.x - spots.spray.x
  contacts(root, [
    [-4.07, 0.01, 0, 1.83, 7.2, 0.79],
    [4.07, 0.01, 0, 1.83, 7.2, 0.79],
    [tapX, 0.013, tapZ, 2.1, 2.74, 0.81],
  ])
  // The optional rinse sprayer is offset from the north lane.
  base.drum(steel, tapX, 0.042, tapZ, 0.961, 0.079)
  base.drum(water, tapX, 0.086, tapZ, 0.859, 0.027)
  base.ring(silver, tapX, 0.105, tapZ, 0.715, 0.017)
  base.path(copper, 0.094, [
    [-4.86, 0, tapZ],
    [-4.86, 1.73, tapZ],
    [-4.81, 2.09, tapZ],
    [-4.64, 2.22, tapZ],
    [tapX, 2.14, tapZ],
    [tapX, 1.928, tapZ],
  ])
  base.drum(gold, -4.86, 0.72, tapZ, 0.161, 0.28)
  base.drum(ink, tapX, 1.888, tapZ, 0.328, 0.147)
  base.drum(jade, tapX, 1.83, tapZ, 0.341, 0.058)
  const drops = spray(root, new T.SphereGeometry(1, 6, 4), [0xa1bdc8, 0xd5e9e8], 22, 0.8, (p, t, i, a) => {
    const h = (t * 1.84 + i * 0.283) % 1
    const radius = 0.147 + 0.396 * h
    p.position.set(tapX + radius * sin(a), 1.763 - 1.64 * h * h, tapZ + radius * cos(a))
    p.scale.set(0.031, 0.046 + 0.073 * h, 0.031)
  })
  base.box(ink, 0, 0.009, 0, 9.2, 0.065, 4.55, 0.03)
  for (const side of [-1, 1]) {
    const x = side * 4.67
    const panel = group(root)
    panel.userData.obstacle = { x: spots.ovenL.x, y: surfaces.kiln.y + 2.08, z: centerZ + x, r: 1.7 }
    const b = batch(panel),
      gate = batch(root),
      bulbs = batch(panel, lit)
    const signal = new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false })
    const lamps = batch(panel, signal)
    b.box(ink, x, 0.92, 0, 1.58, 1.92, 4.9, 0.22)
    b.box(teal, x, 1.09, 0, 1.63, 1.84, 4.8, 0.2)
    b.box(steel, x, 1.9, 0, 1.64, 0.19, 4.85, 0.087)
    b.box(ink, x, 2.01, 0, 1.48, 0.12, 4.72, 0.056)
    b.box(ink, x, 1.04, 2.414, 1.19, 1.59, 0.09, 0.045)
    b.drum(steel, x, 1.294, 2.47, 0.495, 0.09, right)
    b.drum(white, x, 1.294, 2.53, 0.431, 0.048, right)
    b.ring(silver, x, 1.294, 2.554, 0.444, 0.027, 0)
    for (let i = 0; i < 4; i++) {
      b.drum(silver, x + (i % 2 ? 0.542 : -0.542), i < 2 ? 1.786 : 0.306, 2.461, 0.03, 0.019, right)
    }
    for (let j = -16; j <= 16; j++) {
      const a = j * 0.122
      b.box(ink, x + 0.377 * sin(a), 1.294 + 0.377 * cos(a), 2.559, 0.009, 0.034, 0.01, 0, 0, 0, -a)
    }
    for (let j = -4; j <= 4; j++) {
      const a = j * 0.485
      b.box(
        j < 3 ? ink : crimson,
        x + 0.337 * sin(a),
        1.294 + 0.337 * cos(a),
        2.56,
        0.03,
        0.083,
        0.02,
        0,
        0,
        0,
        -a
      )
    }
    const needle = group(panel, x, 1.294, 2.583)
    const n = batch(needle)
    n.box(crimson, 0, 0.138, 0, 0.055, 0.32, 0.04, 0.018)
    n.drum(ink, 0, 0, 0, 0.073, 0.071, right)
    n.finish()
    // An independent glass reservoir shows residual pressure from the
    // opposite bellows after that player leaves the treadle.
    b.box(ink, x, 0.82, 2.51, 0.95, 0.126, 0.099, 0.034)
    const fluid = group(panel, x - 0.433, 0.82, 2.574)
    mesh(
      fluid,
      new T.BoxGeometry(0.864, 0.077, 0.031),
      new T.MeshBasicMaterial({
        color: 0x68c5c5,
        toneMapped: false,
      }),
      0.432
    )

    for (let i = -1; i <= 1; ++i) lamps.egg(white, x + 0.26 * i, 0.54, 2.5, 0.09, 0.09, 0.05)
    for (let j = -4; j <= 4; j++) b.box(ink, x, 2.075, j * 0.43, 0.82, 0.02, 0.17)
    b.box(ink, side * 3.9, 0.84, 0, 0.18, 1.6, 4.48, 0.07)
    for (let j = 0; j < 4; j++) {
      const y = 0.28 + 0.38 * j
      bulbs.drum(j % 2 ? 0xff6728 : gold, side * 3.78, y, 0, 0.067, 4.25, right)
    }
    for (const offset of [-1.67, 1.67]) {
      base.box(steel, side * 2 + offset, 0.085, 0, 0.128, 0.084, 4.29, 0.04)
    }
    for (let j = -5; j <= 5; j++) {
      base.drum(steel, side * 2, 0.046, j * 0.38, 0.063, 3.31, 0, 0, right)
      if (j < 5) floorHeat.box(0xcd4d1f, side * 2, 0.055, (j + 0.5) * 0.38, 3.18, 0.012, 0.093)
    }
    // A split lifting guard leaves an unobstructed follow camera above it.
    gate.box(steel, side * 2, 0.564, 2, 3.76, 1.12, 0.21, 0.036)
    gate.box(ink, side * 2, 0.545, 2.105, 3.37, 0.76, 0.07, 0.028)
    for (let j = -2; j <= 2; j++) {
      gate.box(0xb94117, side * 2, 0.556 + 0.129 * j, 2.153, 3.184, 0.034, 0.027)
    }
    for (let j = -8; j <= 8; j++) {
      gate.box(ink, side * 2 + 0.18 * j, 0.552, 2.166, 0.031, 0.716, 0.039)
    }
    for (const s of [-1, 1]) {
      gate.box(steel, side * 2 + s * 1.29, 0.967, 2.201, 0.139, 0.138, 0.368, 0.035)
    }
    gate.drum(silver, side * 2, 0.967, 2.366, 0.068, 2.746, 0, 0, right)
    gate.box(silver, side * 2, 1.093, 2.047, 3.76, 0.11, 0.28, 0.053)
    lamps.box(white, side * 2, 0.045, 2.37, 3.27, 0.08, 0.112, 0.04)
    b.finish()
    bulbs.finish()
    lamps.finish()
    lanes.push({ signal, fluid, needle, hatch: gate.finish(), open: 0 })
  }
  base.box(ink, 0, 0.43, 0, 0.4, 0.85, 4.59, 0.1)
  base.box(steel, 0, 0.87, 0, 0.39, 0.119, 4.61, 0.053)
  base.finish()
  floorHeat.finish()
  const sparks = spray(root, new T.OctahedronGeometry(), [0xff7f38, 0xffdd7a], 42, 0.83, (p, t, i, a) => {
    const h = (t * 1.12 + i * 0.233) % 1
    p.position.set((i % 2 ? -1 : 1) * (3.5 + 0.18 * sin(t * 5 + a)), h * 2.15 + 0.13, sin(a) * 1.78)
    p.scale.set(0.04, 0.135, 0.043).multiplyScalar(1 - h)
  })
  return (s, t) => {
    for (const [role, lane] of lanes.entries()) {
      const reserve = s.feed[1 - role]
      const open = s.oven && reserve > 0 && s.cp >= 3
      const intensity = 0.7 + 0.26 * sin(7.6 * t)
      lane.signal.color.set(open ? 0x54d8af : reserve ? 0xf35331 : 0xf3a443)
      if (!reserve || (open && Math.min(s.ovenLeft, reserve * 4) < 0.7)) {
        lane.signal.color.multiplyScalar(intensity)
      }
      lane.fluid.scale.x = Math.max(0.005, reserve)
      lane.needle.rotation.z = 1.82 - (s.time % 5) * 0.728
      lane.open += ((open ? 1 : 0) - lane.open) * 0.32
      lane.hatch.position.y = -1.23 * lane.open
    }
    sparks(t)
    drops(t)
  }
}

function cleaver(k) {
  const blade = new T.Shape()
  blade.moveTo(-0.11, 0.87)
  blade.lineTo(0.21, 0.92)
  blade.bezierCurveTo(0.54, 1.25, 2.27, 1.16, 3.29, 1.08)
  blade.lineTo(3.24, 0.219)
  blade.quadraticCurveTo(2.01, -0.036, 0.22, 0.048)
  blade.lineTo(0.19, 0.492)
  blade.quadraticCurveTo(0.158, 0.64, -0.11, 0.62)
  blade.closePath()
  const hole = new T.Path()
  hole.absarc(3.05, 0.862, 0.104, 0, tau, true)
  blade.holes.push(hole)
  const geo = new T.ExtrudeGeometry(blade, {
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.013,
    bevelSegments: 2,
    curveSegments: 8,
    depth: 0.048,
  })
  const { position, uv } = geo.attributes
  const shades = new Float32Array(position.count * 3)
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      y = position.getY(i)
    uv.setXY(i, (x + 0.2) / 3.57, (y + 0.08) / 1.38)
    const v = 1.24 - 0.62 * T.MathUtils.smoothstep(y, 0.11, 1.25)
    shades.set([v * 0.92, v, v * 1.024], i * 3)
  }
  geo.setAttribute('color', new T.BufferAttribute(shades, 3))
  k.add(geo, silver, 0, 0, -0.025)
  // Hone the curved edge along the bottom of the blade.
  for (const sign of [-1, 1]) {
    const bevel = new T.PlaneGeometry(3.012, 0.108, 26, 1)
    const vertices = bevel.attributes.position
    for (let j = 0; j < vertices.count; j++) {
      const q = vertices.getX(j) / 3.012 + 0.5
      const up = vertices.getY(j) > 0 ? 1 : 0
      const y = 0.048 * (1 - q) ** 2 - 0.072 * q * (1 - q) + 0.219 * q * q
      vertices.setXYZ(j, 0.223 + 3.012 * q, y - 0.024 + up * 0.099, sign * (0.024 + up * 0.021))
    }
    bevel.computeVertexNormals()
    k.add(bevel, white, 0, 0, 0)
  }
  k.ring(steel, 0.57, 0.822, 0.045, 0.114, 0.012, 0)
  for (let i = -1; i <= 1; i++) k.box(steel, 0.57 + 0.043 * i, 0.822, 0.047, 0.019, 0.12, 0.012, 0, 0, 0, 0.2)
  k.box(wood, -0.898, 0.761, 0, 1.864, 0.416, 0.314, 0.112)
  k.box(gold, -0.033, 0.762, 0, 0.083, 0.416, 0.32, 0.036)
  for (let i = 0; i < 3; i++) {
    k.drum(gold, -0.394 - 0.54 * i, 0.764, 0.148, 0.049, 0.042, right)
    k.drum(steel, -0.394 - 0.54 * i, 0.764, 0.173, 0.025, 0.013, right)
  }
}

function prep(scene) {
  const knife = spots.knife
  const parent = group(scene, 0, knife.y, 0)
  parent.userData.deck = surfaces.carver
  const b = batch(parent)
  const blade = group(parent, knife.x - 1.68, 0.27, knife.z - 0.35)
  blade.userData.obstacle = { x: knife.x - 1.36, y: knife.y + 3.44, z: knife.z - 0.35, r: 0.67 }
  const k = batch(blade)
  // A swing cutter with a sharpened bevel, brass rivets and a hardwood grip.
  cleaver(k)
  k.finish()
  b.box(wood, knife.x - 1.68, 0.21, knife.z - 0.35, 0.44, 0.44, 0.7, 0.1)
  b.drum(gold, knife.x - 1.68, 0.25, knife.z + 0.016, 0.155, 0.079, right)
  b.drum(ink, knife.x, 0.045, knife.z, 1.17, 0.08)
  b.ring(gold, knife.x, 0.122, knife.z, 1.08, 0.043)
  for (let j = 0; j < 12; j++) {
    const a = (j * tau) / 12
    b.drum(silver, knife.x + 1.08 * sin(a), 0.164, knife.z + 1.08 * cos(a), 0.024, 0.014)
  }
  const button = mesh(
    parent,
    new T.CylinderGeometry(0.98, 1, 0.16, 36),
    new T.MeshStandardMaterial({ roughness: 0.39, metalness: 0.24 }),
    knife.x,
    0.1,
    knife.z
  )
  const half = createActor(0)
  parent.add(half.root)
  const crumb = { form: 'slice', hard: 'baked', ground: true }
  const handleZ = spots.handle.z + 0.65
  const guide = group(scene, spots.handle.x, spots.handle.y, handleZ)
  guide.userData.deck = surfaces.pull
  guide.rotation.y = PI
  const knob = group(guide, 0, 0.45, 0),
    handle = batch(knob)
  handle.path(gold, 0.083, [
    [-0.79, -0.38, -0.08],
    [-0.79, -0.05, 0],
    [-0.62, 0, 0],
    [0.62, 0, 0],
    [0.79, -0.05, 0],
    [0.79, -0.38, -0.08],
  ])
  handle.drum(copper, 0, 0, 0, 0.123, 1.16, 0, 0, right)
  for (const s of [-1, 1]) {
    handle.drum(wood, 0.79 * s, -0.39, -0.08, 0.227, 0.127)
    handle.drum(gold, 0.79 * s, -0.305, -0.08, 0.163, 0.06)
    handle.drum(gold, 0.54 * s, 0, 0, 0.133, 0.069, 0, 0, right)
  }
  for (let j = -9; j <= 9; j++) {
    handle.drum(gold, 0.052 * j, 0, 0, 0.13, 0.009, 0, 0, right)
  }
  handle.finish()
  // The saucepan has a recessed lining so an empty pot looks different
  // from a full one from both the overhead and the shoulder camera.
  const { x, y, z } = spots.boil
  const saucepan = group(scene, x, y, z)
  saucepan.userData.deck = surfaces.simmer
  const pan = batch(saucepan)
  pan.drum(ink, 0, 0.032, 0, 1.39, 0.08)
  pan.drum(0xa54e25, 0, 0.084, 0, 1.25, 0.093)
  const lip = [
    [0.007, 0.064],
    [1.01, 0.064],
    [1.09, 0.14],
    [1.09, 0.284],
    [1.02, 0.284],
    [0.98, 0.153],
    [0.907, 0.122],
    [0.007, 0.122],
  ]
  pan.add(
    new T.LatheGeometry(
      lip.map(([r, h]) => new T.Vector2(r, h)),
      52
    ),
    copper,
    0,
    0,
    0
  )
  pan.drum(steel, 0, 0.129, 0, 0.95, 0.011)
  pan.ring(silver, 0, 0.284, 0, 1.055, 0.049)
  pan.ring(gold, 0, 0.201, 0, 1.097, 0.027)
  for (let i = 0; i < 8; i++) {
    const a = (tau * i) / 8
    pan.box(ink, 1.25 * sin(a), 0.128, 1.25 * cos(a), 0.123, 0.128, 0.267, 0.029, 0, a)
  }
  pan.drum(steel, 0, 0.22, -1.217, 0.163, 0.42, right)
  pan.box(wood, 0, 0.23, -2.05, 0.41, 0.274, 1.45, 0.123)
  pan.drum(gold, 0, 0.363, -2.469, 0.071, 0.031)
  pan.finish()
  contacts(saucepan, [
    [0, 0.014, 0, 4.95, 5.38, 0.81],
    [0, 0.014, -1.87, 0.91, 2.16, 0.36],
  ])
  const liquid = group(saucepan)
  const surface = batch(liquid)
  surface.drum(water, 0, 0.282, 0, 1.021, 0.018)
  surface.ring(0x9aafa5, 0, 0.292, 0, 0.847, 0.014)
  surface.finish()
  // Herbs and a few crumbs on the cutting board give the tools scale.
  for (let j = 0; j < 20; ++j) {
    const a = 2.39996 * j
    const size = 0.028 + 0.044 * Math.abs(sin(a * 0.72))
    b.egg(
      j % 3 ? 0xf9c25d : 0x944824,
      knife.x + 1.53 * sin(a),
      size * 0.47,
      knife.z + 1.33 * cos(a),
      size,
      size * 0.58,
      size * 0.85
    )
  }
  garnish(b, knife.x - 1.34, knife.z + 1.68, -0.198)
  garnish(b, knife.x + 1.36, knife.z - 1.63, 2.83)
  b.finish()
  contacts(parent, [
    [knife.x, 0.012, knife.z, 4.64, 4.58, 0.81],
    [knife.x - 1.68, 0.01, knife.z - 0.35, 1.9, 1.87, 0.48],
    [knife.x - 1.34, 0.011, knife.z + 1.68, 1.52, 1.44, 0.79],
    [knife.x + 1.36, 0.011, knife.z - 1.63, 1.52, 1.44, 0.79],
  ])
  const foam = spray(liquid, new T.SphereGeometry(1, 7, 5), [0xeafffe, 0xcdfdff], 26, 0.36, (p, t, i, a) => {
    const h = (t * 1.65 + i * 0.251) % 1
    p.position.set(0.71 * sin(a) + 0.15 * cos(h * 3), 0.29 + h * 0.131, 0.65 * cos(a))
    p.scale.setScalar(sin(h * PI) * 0.063)
  })
  let tension = 0
  return (s, t) => {
    const noodle = s.players[1]
    const { age, contact, fall, press, lift } = cutTiming(s)
    const rest = 0.97 + 0.039 * cos(t * 2.2)
    const stroke = T.MathUtils.smoothstep(age, 0, contact) - T.MathUtils.smoothstep(age, 0.196, 0.4)
    blade.rotation.z = rest - (rest + 0.017) * stroke
    button.material.color.set(press > 0.62 ? jade : crimson)
    button.position.y = 0.093 - 0.06 * press
    half.root.visible = age >= contact
    if (half.root.visible) {
      // A short drop from the cutting edge, followed by the weight of the
      // crust depressing the switch before the handle springs free.
      const settle = T.MathUtils.smoothstep(age, contact, 0.284)
      half.root.position.set(
        knife.x - 0.19 - 0.2 * settle,
        button.position.y + 0.094 + 0.198 * (1 - fall * fall),
        knife.z - 0.041 + 0.361 * settle
      )
      half.root.rotation.set(0.19 * (1 - settle), -0.21 * settle, 0.142 * sin(PI * settle))
      half.update(crumb, t)
    }
    tension += ((s.flags.latch ? 1 : 0) - tension) * 0.35
    knob.position.y = s.flags.drawer ? 0.03 : 0.309 + 0.141 * tension + 0.044 * sin(PI * tension)
    liquid.visible = lift > 0
    liquid.position.y = -0.14 * (1 - lift)
    if (liquid.visible) foam(t)
    // Match the arc of the hook in the actor's segmented noodle rig.
    const pull = noodle.action === 'handle' ? T.MathUtils.clamp((1.18 - noodle.actionTime) / 0.85, 0, 1) : 0
    knob.position.z = 0.7 * (s.flags.drawer ? 1 : pull)
  }
}

function freezer(scene) {
  const parent = group(scene, surfaces.cooler.x, surfaces.cooler.y, spots.freezeL.z)
  parent.rotation.y = PI
  parent.userData.deck = surfaces.cooler
  const base = batch(parent)
  const rotors = []
  const z = 0
  contacts(parent, [
    [-2.5, 0.012, z, 5.21, 4.92, 0.65],
    [2.5, 0.012, z, 5.21, 4.92, 0.65],
    [-5.06, 0.01, z + 0.31, 1.86, 5.47, 0.71],
    [5.06, 0.01, z + 0.31, 1.86, 5.47, 0.71],
  ])
  for (const side of [-1, 1]) {
    // The cabinet faces north, so its local right is world west.
    const role = side > 0 ? 0 : 1
    const vent = role ? spots.freezeR : spots.freezeL
    const x = surfaces.cooler.x - vent.x
    const hatch = group(parent, x, 0.092, z),
      fan = batch(hatch)
    base.drum(ink, x, 0.041, z, 1.38, 0.074)
    base.ring(silver, x, 0.076, z, 1.385, 0.083)
    const glow = new T.MeshBasicMaterial({ toneMapped: false })
    mesh(parent, new T.TorusGeometry(1.245, 0.056, 8, 52), glow, x, 0.093, z).rotation.x = right
    fan.drum(silver, 0, 0, 0, 0.215, 0.106)
    for (let i = 0; i < 6; i++) {
      const a = (i * tau) / 6
      fan.egg(i % 2 ? silver : steel, 0.64 * sin(a), 0, 0.64 * cos(a), 0.21, 0.042, 0.52, 0, a + 0.34, 0)
    }
    fan.finish()
    for (let k = 1; k <= 5; k++) base.ring(steel, x, 0.16, z, k * 0.228, 0.018)
    for (let j = 0; j < 3; j++) base.box(steel, x, 0.17, z, 2.61, 0.037, 0.031, 0, 0, (j * PI) / 3)
    const wall = side * 5.3
    const cabinet = group(parent)
    cabinet.userData.obstacle = {
      x: surfaces.cooler.x - wall,
      z: spots.freezeL.z - 0.27,
      y: surfaces.cooler.y + 1.94,
      r: 1.32,
    }
    const b = batch(cabinet),
      lights = batch(cabinet, glow)
    b.box(teal, wall, 0.837, z + 0.27, 1.054, 1.831, 4.97, 0.201)
    b.box(steel, wall, 1.704, z + 0.27, 1.173, 0.281, 5.044, 0.104)
    b.box(frost, wall, 1.858, z + 0.27, 1.111, 0.162, 4.935, 0.079)
    for (let j = 0; j < 23; j++) {
      const length = 0.142 + 0.48 * Math.abs(cos(j * 31.862)) ** 5
      b.add(
        new T.ConeGeometry(0.069 + (sin(j) + 1) * 0.036, length, 5),
        frost,
        wall - side * 0.511,
        1.841 - length / 2,
        z + 0.284 + j * 0.204 - 2.26,
        PI,
        0,
        sin(j) * 0.17
      )
    }
    for (let j = 0; j < 8; j++) {
      b.box(ink, wall, 0.209 + j * 0.066, z + 2.771, 0.742, 0.044, 0.072)
    }
    b.box(ink, wall, 1.02, z + 2.754, 0.82, 0.814, 0.083, 0.038)
    for (let j = 0; j < 3; j++)
      lights.box(0x97d2db, wall, 1.021, z + 2.799, 0.641, 0.029, 0.013, 0, 0, 0, (j * PI) / 3)
    const charge = group(cabinet, wall - side * 0.55, 0.433, 0.27)
    mesh(charge, new T.BoxGeometry(0.044, 0.98, 3.75), glow, 0, 0.49)
    for (let j = 0; j < 6; j++) {
      b.box(ink, wall - side * 0.58, 0.417 + j * 0.201, 0.27, 0.046, 0.124, 3.76)
    }
    b.finish()
    lights.finish()
    rotors.push({ role, side, hatch, glow, charge })
  }
  base.finish()
  const flakes = spray(
    parent,
    new T.OctahedronGeometry(),
    [0x9eb8c4, 0xe3eeee, 0xbbd8e3],
    80,
    0.69,
    (p, t, i, a) => {
      const h = (t * 0.642 + i * 0.1323) % 1
      p.position.set((i % 2 ? -2.5 : 2.5) + 0.87 * sin(a + h * 4), 0.225 + h * 2.72, z + 0.87 * cos(a + h * 4))
      p.rotation.set(a + t, 0, a)
      p.scale.set(0.041, 0.075, 0.041).multiplyScalar(1 - h * h)
    }
  )
  return (s, t) => {
    for (const fan of rotors) {
      const occupied = fan.role ? s.flags.chillR : s.flags.chillL
      fan.hatch.rotation.y = fan.side * t * 7.1
      fan.glow.color.set(s.flags.ice ? 0x56e5bc : occupied ? 0xc1f5ff : 0x4c869f)
      if (occupied && !s.flags.ice) fan.glow.color.multiplyScalar(0.85 + 0.15 * sin(9 * t))
      fan.charge.scale.y = 0.012 + 0.988 * s.chill
    }
    flakes(t)
  }
}

// Each handle reaches just inside the outer bristles as a brush turns.
// A visible cable runs from each pivot to its own latch on the pass.
function sautePans(parent) {
  const grill = surfaces.grill
  const steelwork = batch(parent)
  const rail = group(parent, grill.x, 0, 56.358)
  const guard = batch(rail)
  guard.box(ink, 0, 0.145, 0, 11.61, 0.31, 0.176, 0.042)
  for (const y of [0.37, 1.03, 1.78]) {
    guard.drum(y === 1.78 ? gold : steel, 0, y, 0, 0.069, 11.65, 0, 0, right)
  }
  for (let j = -12; j <= 12; j++) {
    guard.drum(Math.abs(j) === 12 ? gold : steel, j * 0.474, 0.964, 0, 0.036, 1.61)
  }
  guard.finish()
  steelwork.box(ink, grill.x, 0.024, 56.358, 11.96, 0.044, 0.327)
  let opened = 0
  const flippers = [surfaces.panL, surfaces.panR].map((q, role) => {
    const dish = role ? surfaces.dishR : surfaces.dishL
    const side = role ? 1 : -1,
      tint = role ? teal : crimson
    const start = V(q.x, q.y, q.z)
    const tip = V(handles[role], 0.397, sweeps[role])
    const reach = tip.clone().sub(start)
    const axis = V(dish.z - q.z, 0, q.x - dish.x).normalize()
    const pan = group(parent, q.x, q.y, q.z)
    pan.userData.deck = q
    const skillet = batch(pan)
    const mount = group(parent, q.x, 0, q.z)
    mount.userData.deck = q
    const bracket = batch(mount)
    bracket.box(teal, -1.61 * side, -0.228, 0, 3.79, 0.447, 1.15, 0.094)
    bracket.box(ink, -1.56 * side, -0.084, 0, 3.58, 0.147, 1.33, 0.061)
    bracket.drum(steel, 0, 0.033, 0, 0.738, 0.273)
    bracket.drum(gold, 0, 0.21, 0, 0.354, 0.41)
    const coils = Array.from({ length: 61 }, (_, j) => [
      0.434 * cos((j * PI) / 6),
      0.137 + j * 0.012,
      0.434 * sin((j * PI) / 6),
    ])
    bracket.finish()
    const spring = batch(mount)
    spring.path(copper, 0.047, coils)
    spring.drum(ink, 0, 0.845, 0, 0.601, 0.204)
    const coil = spring.finish()
    // Shallow cast-iron bowl, rolled edge and seasoned copper underside.
    const profile = [
      [0.001, -0.145],
      [1.44, -0.145],
      [1.58, -0.137],
      [1.72, -0.054],
      [1.86, 0.212],
      [1.89, 0.279],
      [1.826, 0.284],
      [1.715, 0.124],
      [1.58, 0.011],
      [0.001, 0.011],
    ]
    skillet.add(
      new T.LatheGeometry(
        profile.map(([r, y]) => new T.Vector2(r, y)),
        48
      ),
      ink,
      0,
      0,
      0
    )
    skillet.ring(silver, 0, 0.273, 0, 1.856, 0.041)
    skillet.ring(copper, 0, -0.121, 0, 1.551, 0.059)
    skillet.ring(tint, 0, 0.018, 0, 1.415, 0.046)
    for (let j = 0; j < 8; ++j) {
      const a = (j * PI) / 4
      skillet.drum(steel, 1.536 * sin(a), 0.025, 1.536 * cos(a), 0.044, 0.026)
    }
    // The square insulated bed and the long wire guide match the two
    // different cross-sections of the frozen ingredients.
    if (role === 0) {
      skillet.box(crimson, 0, 0.015, 0, 1.637, 0.048, 1.642, 0.022)
      for (let j = -3; j <= 3; ++j) {
        skillet.box(0x432d25, 0.216 * j, 0.044, 0, 0.148, 0.021, 1.35)
      }
      for (const d of [-1, 1]) skillet.box(gold, d * 0.85, 0.087, 0, 0.09, 0.174, 1.39, 0.04)
    } else {
      skillet.box(teal, 0, 0.032, 0, 0.526, 0.046, 2.44, 0.02)
      for (const d of [-1, 1]) {
        skillet.drum(gold, d * 0.181, 0.091, 0, 0.046, 2.153, right)
        skillet.ring(silver, 0, 0.101, d * 1.061, 0.19, 0.051, 0)
      }
    }
    skillet.finish()
    const link = group(pan)
    link.rotation.y = Math.atan2(reach.x, reach.z)
    const rod = batch(link)
    const length = Math.hypot(reach.x, reach.z)
    rod.path(steel, 0.11, [
      [0, -0.121, 1.21],
      [0, -0.11, 1.63],
      [0, -0.22, 1.93],
      [0, reach.y, length - 0.127],
      [0, reach.y, length],
    ])
    rod.box(tint, 0, reach.y, length, 0.525, 0.336, 0.541, 0.094)
    rod.drum(gold, 0, reach.y + 0.171, length, 0.172, 0.046)
    rod.finish()

    const post = grill.x + 5.791 * side
    steelwork.path(copper, 0.054, [
      [tip.x, 0.191, tip.z],
      [post, 0.075, tip.z + 0.812],
      [post, 0.063, 54.95],
      [post, 0.26, 55.89],
      [post, 0.876, 56.277],
    ])
    steelwork.box(tint, post, 0.922, 56.35, 0.418, 1.844, 0.496, 0.086)
    steelwork.drum(gold, post, 1.851, 56.35, 0.226, 0.092)
    const latch = group(parent, post, 1.338, 56.05)
    const lever = batch(latch)
    lever.box(gold, -side * 0.304, 0, 0, 0.741, 0.154, 0.144, 0.063)
    lever.drum(steel, 0, 0, 0, 0.165, 0.227, right)
    lever.finish()
    const lamp = new T.MeshBasicMaterial({ toneMapped: false })
    const glass = batch(parent, lamp)
    glass.egg(0xffffff, post, 1.935, 56.35, 0.149)
    for (let i = 1; i <= 4; ++i) {
      glass.egg(0xffffff, post, 0.087, tip.z + ((56.12 - tip.z) * i) / 5, 0.077, 0.046, 0.121)
    }
    glass.finish()
    mesh(pan, new T.TorusGeometry(1.739, 0.032, 7, 54), lamp, 0, 0.182, 0).rotation.x = right

    const stack = group(parent, dish.x, 0, dish.z)
    stack.userData.deck = dish
    const plates = batch(stack)
    const outline = [
      [0.926, -0.21],
      [1.011, -0.165],
      [1.274, -0.025],
      [1.294, 0.063],
      [1.268, 0.083],
      [1.161, 0.04],
      [1.03, 0],
    ]
    for (let j = 0; j < 6; j++) {
      const y = (dish.y * (j + 1)) / 6
      plates.drum(porcelain, 0, y - 0.121, 0, 1.044, 0.241)
      plates.add(
        new T.LatheGeometry(
          outline.map(([r, h]) => new T.Vector2(r, h)),
          36
        ),
        porcelain,
        0,
        y,
        0
      )
      plates.ring(j === 5 ? gold : tint, 0, y + 0.041, 0, 1.283, 0.019)
    }
    plates.finish()
    contacts(stack, [[0, 0.016, 0, 3.17, 3.17, 0.85]])
    let locked = 0,
      wind = 0
    return (s, t, dt) => {
      const player = s.players[role]
      const flipped = role ? s.flags.flipR : s.flags.flipL
      const kick = player.flight?.kind === 'flip' ? player.flight.t : -1
      const hitting = Math.abs(s.chefs[role] - tip.x) <= 1.6
      const impulse = kick < 0 ? 0 : sin(kick * 14) * Math.exp(-kick * 4.3)
      const engaged = player.brace || flipped
      wind += ((player.brace ? 1 : 0) - wind) * (1 - Math.exp(-dt * 19))
      locked += ((flipped ? 1 : 0) - locked) * (1 - Math.exp(-dt * 11))
      const rise = (impulse > 0 ? 1.15 : 0.41) * impulse - wind * 0.062
      pan.position.y = q.y + rise
      coil.scale.y = 1 + rise / 0.947
      pan.quaternion.setFromAxisAngle(axis, 0.625 * impulse - 0.048 * wind + (!engaged && hitting ? 0.047 : 0))
      lamp.color.set(flipped ? 0x55d6ac : player.brace ? 0xffda7d : role ? 0x5eadbd : 0xd05c42)
      if (!flipped) lamp.color.multiplyScalar(0.74 + 0.24 * sin(t * (player.brace ? 11 : 3.42)))
      latch.rotation.z = -side * locked * right
    }
  })
  steelwork.finish()
  let last = 0
  return (s, t) => {
    const dt = T.MathUtils.clamp(t - last, 0.001, 0.2)
    last = t
    opened += ((s.flags.pass ? 1 : 0) - opened) * (1 - Math.exp(-17 * dt))
    rail.position.y = -1.97 * opened
    for (const update of flippers) update(s, t, dt)
  }
}

function crew(parent) {
  const pans = sautePans(parent)
  const center = surfaces.grill.x
  const b = batch(group(parent, center))
  const updates = sweeps.map((z, index) => {
    const side = index ? 1 : -1
    const chef = createChef()
    parent.add(chef.root)
    chef.root.scale.setScalar(2.43)
    chef.root.position.set(center + side * 10.31, -6, z + 4.32)
    chef.root.rotation.y = PI + side * 1.03
    chef.root.userData.obstacle = { x: chef.root.position.x, z: chef.root.position.z, y: 5.8, r: 2.1 }
    const brush = group(parent, center, 0, z)
    brush.rotation.y = PI
    const f = batch(brush)
    contacts(brush, [[0, 0.012, 0, 6.51, 3.32, 0.67]])
    f.box(wood, 0, 0.415, 0, 3.13, 0.34, 1.31, 0.145)
    f.box(index ? teal : crimson, 0, 0.54, 0, 3.05, 0.229, 1.26, 0.11)
    f.box(gold, 0, 0.537, 0.63, 2.76, 0.097, 0.025)
    f.box(wood, 0, 0.165, 0, 2.964, 0.271, 1.027)
    // Splayed natural tampico fibre tufts around a dense dark core.
    for (let j = 0; j < 46; ++j) {
      const x = (j - 22.5) * 0.064
      for (const edge of [-1, 1]) {
        const length = 0.31 + 0.039 * cos(j * 12.174 + edge)
        const color = j % 4 === 0 ? 0x976a42 : j % 3 ? lemon : 0xb99062
        f.add(
          new T.CylinderGeometry(0.028, 0.049, length, 5),
          color,
          x,
          0.158,
          edge * (0.539 + 0.031 * sin(j * 45)),
          -edge * 0.34,
          0,
          sin(j) * 0.145
        )
      }
    }
    for (const s of [-1, 1]) {
      f.drum(gold, s * 1.19, 0.649, 0, 0.113, 0.053)
      f.box(steel, s * 1.19, 0.655, 0, 0.134, 0.027, 1.102, 0.013)
    }
    f.drum(steel, 0, 0.684, 0, 0.348, 0.099)
    f.drum(gold, 0, 0.735, 0, 0.251, 0.058)
    f.egg(copper, 0, 0.728, 0, 0.206, 0.196, 0.211)
    f.finish()
    // Floor strips track exactly the leading/trailing limits of the collision box.
    const warning = new T.MeshBasicMaterial({ color: 0xff4122, toneMapped: false })
    for (const limit of [-0.75, 0.75]) {
      mesh(brush, new T.BoxGeometry(3.2, 0.021, 0.075), warning, 0, 0.057, limit)
    }
    for (const s of [-1, 1]) {
      b.box(ink, 0, 0.025, z + 0.867 * s, 11.74, 0.019, 0.113)
      b.box(steel, 0, 0.038, z + 0.903 * s, 11.74, 0.021, 0.056)
      for (let j = -4; j <= 4; j++) {
        b.drum(silver, j * 1.356, 0.042, z + 0.847 * s, 0.029, 0.021)
      }
    }
    const staff = mesh(
      parent,
      new T.CylinderGeometry(0.103, 0.085, 1, 14),
      new T.MeshStandardMaterial({ color: 0x925933 })
    )
    const hand = V(),
      tip = V(),
      delta = V(),
      up = V(0, 1, 0)
    return (s, t) => {
      const x = s.chefs[index]
      chef.update(t + index * 2)
      chef.root.rotation.y = PI + side * (1.22 - (x - center) * side * 0.039)
      chef.head.rotation.x += 0.234
      const arm = chef.arms[1 - index]
      arm.rotation.x = -1.04 - (0.125 * side * (x - center)) / 4.4
      arm.rotation.z = -side * 0.267
      arm.localToWorld(hand.set(-side * 0.236, -0.928, 0.995))
      warning.color.setRGB(1, 0.13 + 0.1 * sin(9 * t), 0.025)
      brush.position.x = x
      tip.set(x, 0.713, z)
      delta.subVectors(hand, tip)
      staff.scale.y = delta.length() + 0.58
      staff.quaternion.setFromUnitVectors(up, delta.normalize())
      staff.position.lerpVectors(tip, hand, 0.5).addScaledVector(delta, 0.29)
    }
  })
  b.finish()
  return (s, t) => {
    pans(s, t)
    for (const update of updates) update(s, t)
  }
}

// A rippled, folded leaf with a raised midrib. The same profile is scaled
// down for the sepals and rotated around the dimple at each tomato stem.
function leaf(b, x, y, z, angle, length, width, rise, tint, small = false) {
  const geo = new T.PlaneGeometry(1, 1, small ? 2 : 6, small ? 4 : 13)
  const { position } = geo.attributes
  const colors = new Float32Array(position.count * 3)
  for (let i = 0; i < position.count; i++) {
    const u = position.getX(i) * 2
    const v = 0.5 - position.getY(i)
    const contour = Math.max(0.006, sin(PI * v)) ** 0.84
    const pucker = 0.033 * width * sin(28 * v + angle + u * 1.41)
    const h = rise * contour - 0.081 * width * Math.abs(u) * contour + pucker
    position.setXYZ(i, (u * width * 0.5 + 0.023 * length * sin(angle)) * contour, h, length * v)
    const value = 0.648 + 0.484 * v + 0.094 * cos(u * 6 + v * 34)
    colors.set([value, value, value * 0.93], i * 3)
  }
  geo.setAttribute('color', new T.BufferAttribute(colors, 3))
  geo.computeVertexNormals()
  b.add(geo, tint, x, y, z, 0, angle)
  if (small) return
  const central = []
  for (let j = 0; j <= 5; j++) {
    const v = j * 0.167
    central.push([
      x + sin(angle) * length * v,
      y + 0.008 + rise * sin(PI * v) ** 0.84,
      z + cos(angle) * length * v,
    ])
  }
  b.path(vein, 0.007, central)
}

function garnish(b, x, z, a) {
  const radius = 0.319 + 0.052 * cos(7 * a)
  const flesh = new T.SphereGeometry(1, 26, 16)
  const { position } = flesh.attributes
  const colors = new Float32Array(position.count * 3)
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i)
    const theta = Math.atan2(position.getX(i), position.getZ(i))
    const rib = 0.038 * sin(theta * 6 + a) * y * y
    const r = radius * (1 + rib + 0.038 * y)
    const height = radius * (y - 0.135 * Math.max(y, 0) ** 10)
    position.setXYZ(i, position.getX(i) * r, height, position.getZ(i) * r * 0.967)
    const warmth = 0.943 + 0.21 * y + 0.079 * sin(theta * 6 + a)
    colors.set([warmth, warmth * (1 + 1.58 * Math.max(0, y) ** 4), warmth * 0.93], i * 3)
  }
  flesh.setAttribute('color', new T.BufferAttribute(colors, 3))
  flesh.computeVertexNormals()
  b.add(flesh, skin, x, 0.084 + radius, z)
  const stem = 0.097 + radius * 1.88
  for (let j = 0; j < 5; ++j) leaf(b, x, stem, z, a + (j * tau) / 5, radius * 0.716, 0.076, 0.031, moss, true)
  b.add(new T.CylinderGeometry(0.024, 0.044, 0.128, 7), moss, x, stem + 0.047, z, 0.361, a, -0.238)
  for (let j = -1; j <= 1; ++j) {
    const f = a + j * 0.761
    const u = 0.5 + 0.5 * sin(f * 13)
    leaf(
      b,
      x,
      0.106 + 0.012 * j,
      z,
      f,
      0.743 + u * 0.301,
      0.361 + u * 0.145,
      0.129 + 0.064 * u,
      j ? moss : herb
    )
  }
  // Toasted pepper and salt flecks speckled around the garnish.
  for (let j = 0; j < 8; j++) {
    const angle = j * 2.673 + a
    const distance = 0.473 + 0.37 * cos(angle * 4.18)
    b.add(
      new T.DodecahedronGeometry(0.016 + 0.008 * sin(j * 3.7)),
      j % 3 ? 0x352416 : 0xd5be8d,
      x + distance * sin(angle),
      0.086,
      z + distance * cos(angle)
    )
  }
}

function table(parent) {
  const plate = surfaces.plates
  const root = group(parent, plate.x, plate.y, plate.z)
  const place = group(parent, plate.x, 0, plate.z)
  root.rotation.y = place.rotation.y = PI
  const cutlery = batch(place)
  const b = batch(root)
  const shadows = []
  const under = [[0, 0.011, 0, 12.08, 12.08, 0.76]]
  b.drum(porcelain, 0, 0.026, 0, 3.345, 0.092)
  const outline = [
    [3.23, 0],
    [3.29, 0.004],
    [4.135, 0.231],
    [4.164, 0.304],
    [4.11, 0.348],
    [3.872, 0.308],
    [3.428, 0.123],
    [3.268, 0.069],
    [3.18, 0.068],
  ]
  b.add(
    new T.LatheGeometry(
      outline.map(([r, y]) => new T.Vector2(r, y)),
      96
    ),
    porcelain,
    0,
    0,
    0
  )
  for (let i = 0; i < 5; i++) {
    const y = (i * surfaces.plates.y) / 5
    const angle = i * 2.71
    const x = 0.061 * cos(angle),
      z = 0.048 * sin(angle)
    cutlery.add(
      new T.LatheGeometry(
        outline.map(([r, h]) => new T.Vector2(r, h)),
        72
      ),
      porcelain,
      x,
      y,
      z
    )
    cutlery.ring(i % 2 ? gold : 0x27444c, x, y + 0.339, z, 4.07, 0.022)
    cutlery.drum(porcelain, x, y + 0.089, z, 3.29, 0.18)
  }
  b.ring(gold, 0, 0.342, 0, 4.074, 0.019)
  b.ring(0x27444c, 0, 0.281, 0, 3.806, 0.016)
  b.ring(gold, 0, 0.249, 0, 3.731, 0.011)
  for (const sign of [-1, 1]) {
    garnish(b, sign * 2.572, -0.753 + sign * 0.262, sign * -0.491)
    garnish(b, sign * 2.189, 1.586 - sign * 0.106, sign * -1.862)
    shadows.push(
      [sign * 2.572, 0.081, -0.753 + sign * 0.262, 1.342, 1.284, 0.64],
      [sign * 2.189, 0.081, 1.586 - sign * 0.106, 1.293, 1.247, 0.66]
    )
    under.push(
      [sign * 4.918, 0.01, 1.411, 1.081, 7.628, 0.51],
      [sign * 4.859, 0.015, -1.866, 1.434, 5.464, 0.46]
    )
    // Polished flatware.
    cutlery.box(silver, sign * 4.918, 0.081, 1.414, 0.309, 0.154, 4.22, 0.076)
    cutlery.box(steel, sign * 4.918, 0.147, 1.638, 0.188, 0.026, 3.319, 0.012)
    cutlery.egg(silver, sign * 4.918, 0.083, 3.366, 0.219, 0.081, 0.378)
    if (sign > 0) {
      const profile = new T.Shape()
      profile.moveTo(-0.107, 0)
      profile.lineTo(0.115, 0)
      profile.lineTo(0.146, 3.12)
      profile.bezierCurveTo(0.13, 3.46, -0.643, 3.39, -0.533, 2.56)
      profile.quadraticCurveTo(-0.303, 1.319, -0.107, 0)
      cutlery.add(
        new T.ExtrudeGeometry(profile, {
          depth: 0.043,
          bevelSize: 0.018,
          bevelThickness: 0.01,
          curveSegments: 8,
        }),
        silver,
        4.918,
        0.086,
        -0.28,
        -right
      )
    } else {
      cutlery.egg(silver, -4.918, 0.139, -1.081, 0.458, 0.087, 0.637)
      for (let j = 0; j < 4; j++) {
        cutlery.add(
          new T.CylinderGeometry(0.036, 0.084, 2.193, 8),
          silver,
          -5.259 + j * 0.227,
          0.159,
          -2.034,
          -right
        )
      }
    }
  }
  cutlery.finish()
  b.finish()
  contacts(place, under)
  contacts(root, shadows)
  const guest = createChef('guest')
  const seat = group(parent, plate.x, 0, plate.z + 9.54)
  seat.rotation.y = PI
  seat.add(guest.root)
  guest.root.scale.setScalar(2.44)
  guest.root.position.y = -6
  const colors = [gold, 0xbe8b56, 0x803e24, 0xcbab68, 0xffedb1]
  const burst = group(root)
  const scatter = spray(burst, new T.BoxGeometry(0.076, 0.136, 0.017), colors, 106, 1, (p, t, i, a) => {
    const u = (t * 0.5 + 0.193 * i) % 1
    p.position.set(
      (i % 2 ? -1 : 1) * (4.1 - 3.63 * u) + 1.067 * cos(a),
      u * (1 - u) * (11 + 13 * Math.abs(sin(a * 11))),
      sin(a) * 3.332
    )
    p.rotation.set(t * 4 + a, a, t * 5 + a)
    p.scale.setScalar(1 - u ** 5)
  })
  return (s, t) => {
    guest.update(t, 'serve')
    guest.body.rotation.x += 0.146
    if (s.won || s.cp === 10) {
      guest.arms[1].rotation.z = 1.93 + 0.28 * sin(t * 8)
      guest.arms[1].rotation.x = -0.81
    }
    burst.visible = s.won
    if (s.won) scatter(t)
  }
}

export function createFinale(scene) {
  const sections = [
    [oven, surfaces.kiln, 28],
    [prep, surfaces.board, 30],
    [freezer, surfaces.cooler, 29],
    [crew, surfaces.grill, 30],
    [table, surfaces.plates, 29],
  ].map(([build, anchor, radius]) => {
    const node = group(scene)
    return { node, update: build(node), anchor, radius }
  })
  return (s, t) => {
    for (const { node, update, anchor, radius } of sections) {
      node.visible = s.players.some((p) => Math.hypot(p.x - anchor.x, p.z - anchor.z) < radius)
      if (node.visible) update(s, t)
    }
  }
}
