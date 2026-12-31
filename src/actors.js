import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

const { sin, cos, PI, abs, max } = Math
const brown = 0x492713,
  boot = 0x3d291c,
  red = 0x9f291e,
  teal = 0x0d5653,
  cream = 0xfff9df
const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.66 })
const color = (c) => new T.Color(c)
const V = (...v) => new T.Vector3(...v)
const sphere = new T.SphereGeometry(1, 16, 10)
function group(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group()
  parent?.add(g)
  g.position.set(x, y, z)
  return g
}
function mesh(parent, geo, mat = m, x = 0, y = 0, z = 0) {
  const o = new T.Mesh(geo, mat)
  o.position.set(x, y, z)
  o.castShadow = o.receiveShadow = true
  parent.add(o)
  return o
}
// Bake the rigid accessories into a single vertex-colored batch per moving joint.
// Repeated, object-locked microstructure. The same roughness patterns displace
// highlights and darken the gaps between fibres at the macro camera distances.
function grain(kind) {
  const n = 256
  const pixels = new Uint8Array(n * n * 4)
  let seed = 13
  const rand = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) >>> 8) / 16777216
  const fibers = Array.from({ length: n }, () => rand() - 0.5)
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const i = (y * n + x) * 4
      const thread = sin(x * PI * 0.5) * sin(y * PI * 0.5)
      const noise = rand() - 0.5
      const f =
        kind === 'linen'
          ? 227 + thread * 16 + noise * 34 + fibers[x] * 11 + fibers[y] * 8
          : kind === 'pasta'
            ? 235 + fibers[x] * 16 + noise * 18 + (rand() < 0.006 ? -45 : 0)
            : 218 + noise * 62 + 7 * sin(x * 0.19 + cos(y * 0.25)) + 4 * cos(y * 0.59)
      pixels[i] = pixels[i + 1] = pixels[i + 2] = T.MathUtils.clamp(f, 0, 255)
      pixels[i + 3] = 255
    }
  const map = new T.DataTexture(pixels, n, n)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.generateMipmaps = true
  map.minFilter = T.LinearMipmapLinearFilter
  map.magFilter = T.LinearFilter
  map.needsUpdate = true
  return map
}
function textile(kind, roughness, relief) {
  const map = grain(kind)
  return new T.MeshStandardMaterial({
    map,
    bumpMap: map,
    bumpScale: relief,
    roughnessMap: map,
    roughness,
    vertexColors: true,
    side: T.DoubleSide,
  })
}
const clothMat = textile('linen', 0.98, 0.007)
const bootMat = textile('leather', 0.61, 0.004)
const pastaMat = textile('pasta', 0.69, 0.005)
const irisMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.19 })
function batch(parent, material = m) {
  const pieces = []
  function add(geo, c, x, y, z, rx = 0, ry = 0, rz = 0) {
    const shape = geo.index ? geo.toNonIndexed() : geo
    shape.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z)
    const rgb = color(c)
    const ca = new Float32Array(shape.attributes.position.count * 3)
    for (let i = 0; i < ca.length; i += 3) rgb.toArray(ca, i)
    shape.setAttribute('color', new T.BufferAttribute(ca, 3))
    const pos = shape.attributes.position
    const uv = new Float32Array(pos.count * 2)
    for (let j = 0; j < pos.count; j++) {
      uv[2 * j] = pos.getX(j) * 1.91 + pos.getZ(j) * 0.93
      uv[2 * j + 1] = pos.getY(j) * 1.91 + pos.getZ(j) * 1.47
    }
    shape.setAttribute('uv', new T.BufferAttribute(uv, 2))
    pieces.push(shape)
  }
  return {
    ball(c, x, y, z, a, b = a, d = a, ...rot) {
      add(sphere.clone().scale(a, b, d), c, x, y, z, ...rot)
    },
    box(c, x, y, z, w, h, d, r, ...rot) {
      add(new RoundedBoxGeometry(w, h, d, 2, r), c, x, y, z, ...rot)
    },
    tube(c, r, points) {
      const path = new T.CatmullRomCurve3(points.map((p) => V(...p)))
      add(new T.TubeGeometry(path, Math.max(6, points.length * 3), r, 8, false), c, 0, 0, 0)
      for (const p of [points[0], points.at(-1)]) add(new T.SphereGeometry(r, 8, 5), c, ...p)
    },
    add,
    finish() {
      return mesh(parent, mergeGeometries(pieces), material)
    },
  }
}
// Parametric cloth with shaped edges, puckered folds and a turned-over hem.
function fabricPanel(parent, cols, rows, hex, sample) {
  const P = [],
    C = [],
    UV = [],
    I = []
  const rgb = color(hex)
  for (let i = 0; i <= cols; i++)
    for (let j = 0; j <= rows; j++) {
      const u = i / cols,
        v = j / rows
      P.push(...sample(u, v))
      const shadow =
        j === 0 || j === rows ? 0.54 : j === 1 || j === rows - 1 ? 1.31 : 0.93 + 0.09 * sin(7 * u + v * 5)
      C.push(rgb.r * shadow, rgb.g * shadow, rgb.b * shadow)
      UV.push(u * 1.8, v * 0.21)
      if (i < cols && j < rows) {
        const a = i * (rows + 1) + j,
          b = a + rows + 1
        I.push(a, b, a + 1, b, b + 1, a + 1)
      }
    }
  const geo = new T.BufferGeometry()
  for (const [name, set, stride] of [
    ['position', P, 3],
    ['color', C, 3],
    ['uv', UV, 2],
  ])
    geo.setAttribute(name, new T.Float32BufferAttribute(set, stride))
  geo.setIndex(I)
  geo.computeVertexNormals()
  return mesh(parent, geo, clothMat)
}
function neckerchief(parent, wrap, color) {
  const power = (n, k) => Math.sign(n) * abs(n) ** k
  fabricPanel(parent, 56, 12, color, (u, v) => {
    const a = u * 2 * PI
    const fold = 0.006 * cos(PI * v * 5 + sin(a * 3)) + 0.005 * sin(a * 7 + v)
    const dx = wrap ? 0.469 : 0.12,
      dz = wrap ? 0.191 : 0.12
    const k = wrap ? 0.29 : 1
    const height = wrap ? 0.139 : 0.092
    return [
      (dx + fold) * power(sin(a), k),
      height * (v - 0.5) + 0.011 * sin(a * 2 + v) + 0.013 * sin(a + 0.31),
      (dz + fold) * power(cos(a), k),
    ]
  })
}
function ribbon(parent, cloth, direction, scale = 1) {
  const tail = group(parent)
  const b = batch(tail, clothMat)
  b.ball(cloth, 0, 0, 0, 0.065, 0.061, 0.079, 0.27, 0, 0.61)
  b.ball(cloth, 0, 0.018, 0, 0.047, 0.068, 0.072, 0.27, 0, -0.65)
  b.finish()
  for (const side of [-1, 1])
    fabricPanel(tail, 16, 8, cloth, (u, v) => {
      const edge = (v - 0.5) * (0.088 + 0.032 * u)
      const dx =
        direction *
        (0.53 * u + edge * 0.52 + 0.039 * sin(u * PI) + 0.018 * side * u + 0.022 * sin(43 * v) * u ** 8)
      const dy = edge + u * (side * 0.124 - 0.096) + 0.024 * sin(PI * 2 * u + side)
      return [dx, dy, -0.224 * u + 0.048 * cos(u * PI * 1.6 + v) + edge * (0.6 + u * 0.3) * side]
    })
  const fringe = batch(tail, clothMat)
  for (const s of [-1, 1])
    for (let j = 0; j < 7; j++) {
      const v = j / 6,
        y = s * 0.124 - 0.096 + 0.12 * (v - 0.5)
      fringe.tube(cloth, 0.0025, [
        [0.48 * direction, y, -0.208],
        [direction * (0.545 + 0.027 * sin(j * 13)), y + 0.017 * sin(j), -0.226],
        [direction * (0.61 + 0.046 * sin(j * 2)), y + 0.029 * cos(j), -0.238],
      ])
    }
  fringe.finish()
  tail.scale.setScalar(scale)
  return tail
}
function face(parent, noodle) {
  const eyes = group(parent)
  const e = batch(eyes, irisMat),
    f = batch(parent)
  const x = noodle ? 0.043 : 0.166
  const k = noodle ? 0.54 : 1
  for (const s of [-1, 1]) {
    const u = s * x,
      z = noodle ? -0.009 : 0
    e.ball(0x60341e, u, 0.002 * k, z, 0.042 * k, 0.059 * k, 0.021 * k)
    e.ball(0x1c1009, u, 0.005 * k, z + 0.006 * k, 0.038 * k, 0.052 * k, 0.022 * k)
    e.ball(0xfdf5e5, u - 0.012 * k, 0.027 * k, z + 0.026 * k, 0.009 * k)
    e.ball(0xce9251, u + 0.012 * k, -0.023 * k, z + 0.023 * k, 0.005 * k)
    f.tube(brown, 0.009 * k, [
      [u - 0.047 * k * s, 0.082 * k, z + 0.008 * k],
      [u, 0.105 * k, z + 0.008 * k],
      [u + 0.048 * k * s, 0.098 * k, z - 0.003],
    ])
  }
  f.tube(brown, 0.008 * k, [
    [-0.065 * k, -0.084 * k, 0.009],
    [0, -0.101 * k, 0.008],
    [0.073 * k, -0.077 * k, 0.009],
  ])
  e.finish()
  f.finish()
  return eyes
}
function arm(parent, s, cloth) {
  const pivot = group(parent)
  const a = batch(pivot, bootMat)
  a.tube(boot, 0.016, [
    [0, 0, 0],
    [s * 0.086, -0.143, 0],
    [s * 0.118, -0.335, 0.031],
  ])
  a.ball(0x6e4026, s * 0.115, -0.332, 0.033, 0.053, 0.035, 0.058, 0, 0, s * 0.41)
  a.ball(cloth, s * 0.117, -0.348, 0.033, 0.055, 0.018, 0.058, 0, 0, s * 0.41)
  a.ball(0x693f29, s * 0.135, -0.392, 0.05, 0.055, 0.066, 0.055)
  for (let i = 0; i < 4; i++)
    a.ball(0x76472b, s * 0.133, -0.427 + 0.006 * sin(i), 0.009 + i * 0.024, 0.048, 0.032, 0.016)
  a.ball(0x885638, s * 0.106, -0.386, 0.096, 0.026, 0.038, 0.026)
  a.finish()
  return pivot
}
function leg(parent, s, cloth) {
  const pivot = group(parent)
  const a = batch(pivot, bootMat)
  a.tube(cloth === teal ? 0xffda94 : boot, 0.023, [
    [cloth === teal ? -s * 0.05 : 0, 0.018, 0],
    [s * 0.01, -0.092, 0],
    [s * 0.016, -0.18, 0],
  ])
  a.ball(cloth, s * 0.016, -0.139, 0, 0.061, 0.051, 0.064)
  a.box(0x683b23, s * 0.015, -0.195, 0.008, 0.134, 0.153, 0.153, 0.053, -0.083)
  a.box(0x382419, s * 0.015, -0.137, 0.003, 0.146, 0.036, 0.161, 0.017)
  a.ball(0x4b2c1b, s * 0.016, -0.232, 0.061, 0.083, 0.056, 0.121)
  a.box(0x2d201a, s * 0.016, -0.286, 0.04, 0.175, 0.035, 0.267, 0.016)
  a.box(0x211b17, s * 0.016, -0.301, -0.031, 0.157, 0.019, 0.101, 0.008)
  a.box(0x996436, s * 0.016, -0.274, 0.04, 0.179, 0.013, 0.269, 0.006)
  for (let j = 0; j < 2; j++) {
    a.tube(0xd4ab70, 0.004, [
      [-0.036 + s * 0.016, -0.16 - j * 0.026, 0.082 + j * 0.013],
      [0.031 + s * 0.016, -0.173 - j * 0.026, 0.081 + j * 0.013],
    ])
    a.ball(0xb48a51, s * 0.069, -0.167 - j * 0.026, 0.07, 0.009)
  }
  a.finish()
  return pivot
}
let crumbMap
function breadTexture() {
  if (typeof document === 'undefined') return null
  if (crumbMap) return crumbMap
  const canvas = document.createElement('canvas')
  canvas.width = 1280
  canvas.height = 640
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#ffefcf'
  ctx.fillRect(0, 0, 1280, 640)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  const atlas = new Image()
  atlas.onload = () => {
    const w = atlas.width / 2,
      h = atlas.height / 2
    for (let i = 0; i < 2; i++) ctx.drawImage(atlas, w + 4, h + 4, w - 8, h - 8, i * 640, 0, 640, 640)
    ctx.save()
    ctx.translate(956, 236)
    ctx.rotate(0.44)
    ctx.scale(1.038, 1.22)
    ctx.globalCompositeOperation = 'multiply'
    ctx.lineWidth = 9
    ctx.strokeStyle = ctx.fillStyle = 'rgba(101,44,11,.74)'
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(0, -58)
    ctx.quadraticCurveTo(3, 49, -9, 114)
    ctx.stroke()
    for (const side of [-1, 1])
      for (let i = 0; i < 4; i++) {
        ctx.beginPath()
        ctx.ellipse(side * 27, -56 + 36 * i, 12, 30, side * 0.82, 0, PI * 2)
        ctx.fill()
      }
    ctx.beginPath()
    ctx.ellipse(0, -86, 12, 32, 0, 0, PI * 2)
    ctx.fill()
    ctx.restore()
    map.needsUpdate = true
  }
  atlas.src = '/materials.webp'
  crumbMap = map
  return map
}
// A closed, lofted half-slice. The two halves share a seam until sliced.
function halfSlice(parent, s, material) {
  const levels = [
    [0.27, 0.326, 0.106],
    [0.276, 0.38, 0.14],
    [0.296, 0.418, 0.159],
    [0.35, 0.445, 0.17],
    [0.395, 0.447, 0.176],
    [0.47, 0.447, 0.179],
    [0.6, 0.445, 0.183],
    [0.78, 0.446, 0.185],
    [0.92, 0.45, 0.186],
    [0.99, 0.46, 0.187],
    [1.025, 0.512, 0.188],
    [1.072, 0.542, 0.19],
    [1.139, 0.55, 0.187],
    [1.196, 0.538, 0.18],
    [1.258, 0.492, 0.175],
    [1.299, 0.42, 0.167],
    [1.329, 0.333, 0.151],
    [1.35, 0.22, 0.126],
    [1.36, 0.07, 0.09],
    [1.361, 0.003, 0.05],
  ]
  const pos = [],
    indices = [],
    colors = [],
    uv = []
  let stride = 0
  for (let j = 0; j < levels.length; j++) {
    const [y, width, d] = levels[j]
    const points = []
    for (let i = 0; i < 14; i++) {
      const u = i / 14
      points.push([width * u, d - 0.013 * u * u])
    }
    points.push([width - 0.009, d - 0.024], [width, d - 0.064], [width, 0])
    points.push(
      ...points
        .slice()
        .reverse()
        .map(([x, z]) => [x, -z])
    )
    stride = points.length
    for (let n = 0; n < stride; n++) {
      const [x, z] = points[n]
      const warp = x * (0.011 * sin(y * 41 + s * 5) + 0.021 * cos(y * 17 + s))
      pos.push(
        s * (x + warp),
        y + 0.004 * sin(x * 44 * s) + 0.005 * cos(x * 26),
        z * 0.869 + 0.002 * cos(x * 67 + s * y * 17) * x
      )
      const edge = Math.min(width - x, y - 0.27, 1.358 - y - x * x * 0.29)
      const c =
        abs(z) < 0.12 || edge < 0.021 ? 0x9c511f : edge < 0.043 ? 0xc27c32 : edge < 0.073 ? 0xf2c482 : 0xfff8e9
      colors.push(...color(c).toArray())
      uv.push(n >= stride / 2 ? 0.5 + (0.56 - s * x) / 2.24 : (0.56 + s * x) / 2.24, (y - 0.27) / 1.1)
      if (j > 0) {
        const a = (j - 1) * stride + n,
          b = (j - 1) * stride + ((n + 1) % stride)
        indices.push(a, b, a + stride, a + stride, b, b + stride)
      }
    }
  }
  for (let i = 0; i < stride - 1; i++) {
    const a = (levels.length - 1) * stride + i
    indices.push(0, i, i + 1, (levels.length - 1) * stride, a + 1, a)
  }
  const geom = new T.BufferGeometry()
  geom.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geom.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geom.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geom.setIndex(s === 1 ? indices : indices.reverse())
  function normals() {
    geom.computeVertexNormals()
    // The cap lies against the other half and must not shade the visible seam.
    const normal = geom.attributes.normal
    for (let i = 0; i < levels.length; i++)
      for (const n of [i * stride, (i + 1) * stride - 1]) {
        const next = n + (n % stride === 0 ? 1 : -1)
        normal.setXYZ(n, 0, normal.getY(next), normal.getZ(next))
      }
  }
  normals()
  const body = mesh(parent, geom, material)
  body.frustumCulled = false
  let lastBend = 0
  return (bend, cut, slice) => {
    body.visible = slice ? s === 1 : cut < 0.98 || s === -1
    body.position.x = s * (cut < 0.4 ? 0.24 * cut : -0.239 * cut)
    body.rotation.z = 0
    if (abs(lastBend - bend) < 0.0001) return
    lastBend = bend
    const attr = geom.attributes.position
    for (let i = 0; i < pos.length; i += 3) {
      const x = pos[i],
        z = pos[i + 2],
        a = x * bend
      attr.setXYZ(
        i / 3,
        bend ? (1 / bend + z) * sin(a) : x,
        pos[i + 1],
        bend ? (cos(a) - 1) / bend + z * cos(a) : z
      )
    }
    attr.needsUpdate = true
    normals()
  }
}
function breadRig(parent) {
  const mat = new T.MeshStandardMaterial({
    map: breadTexture(),
    bumpMap: breadTexture(),
    bumpScale: 0.008,
    roughness: 0.88,
    vertexColors: true,
  })
  const halves = [-1, 1].map((s) => halfSlice(parent, s, mat))
  const head = group(parent, 0, 0.858, 0.159)
  const eyes = face(head, false)
  const arms = [-1, 1].map((s) => arm(parent, s, red))
  const legs = [-1, 1].map((s) => leg(parent, s, red))
  const scarf = group(parent, 0, 0.593, 0)
  neckerchief(scarf, true, red)
  scarf.rotation.z = 0.066
  const knot = ribbon(scarf, red, 1)
  knot.position.set(0.34, 0, -0.18)
  let bend = 0,
    cut = 0
  return (p, t, gait, run, air) => {
    const fold = p.form === 'fold',
      roll = p.form === 'roll'
    bend = T.MathUtils.lerp(bend, fold ? 3.25 : roll ? 4.8 : 0, 0.22)
    if (abs(bend) < 0.001) bend = 0
    const slice = p.form === 'slice'
    cut = slice ? 1 : T.MathUtils.lerp(cut, p.form === 'cut' ? 1 : 0, 0.3)
    for (const update of halves) update(bend, cut, slice)
    for (const part of [...arms, ...legs, head, scarf]) part.visible = !slice
    const k = bend / 4.8
    mat.color.set(p.hard === 'frozen' ? 0x98e3ff : p.hard === 'baked' ? 0xce6c43 : p.wet ? 0xb9d8e9 : 0xffffff)
    mat.roughness = p.wet || p.hard === 'frozen' ? 0.19 : 0.8
    if (p.hard === 'frozen') mat.emissive.set(0x146482)
    else mat.emissive.set(0x000000)
    scarf.scale.set(1 - 0.38 * k - 0.49 * cut, 1, 1 + 0.55 * k)
    scarf.position.z = -0.143 * k
    head.scale.x = 1 - 0.31 * k - 0.42 * cut
    head.position.z = 0.159 + 0.018 * k
    knot.position.x = 0.34 - 0.045 * cut
    eyes.scale.y = blink(t)
    knot.rotation.x = sin(t * 7) * 0.27 - run * 0.44
    parent.scale.y = (p.wet ? 0.88 : 1) * (1 - 0.53 * k)
    parent.position.y = slice ? -0.27 : 0.31 * (1 - parent.scale.y)
    parent.rotation.x = roll ? 0.104 * sin(gait * 2) + 0.067 * run : 0
    for (const [i, s] of [
      [0, -1],
      [1, 1],
    ]) {
      legs[i].scale.y = 1 / parent.scale.y
      legs[i].position.set(s * (0.185 - 0.056 * k - 0.075 * cut), 0.31, 0)
      arms[i].position.set(s * (0.426 - 0.095 * k - 0.2 * cut), 0.858, -0.15 * k)
      swing(s, arms[i], legs[i], gait, run, air, t)
    }
  }
}
function blink(t) {
  return 1 - 0.95 * max(0, 1 - abs(((t + 1.24) % 3.7) - 0.1) * 12)
}
function swing(s, arm, leg, gait, run, air, t) {
  leg.rotation.x = s * (air ? 0.83 : sin(gait) * run * 0.84)
  arm.rotation.x = -s * sin(gait) * run * 0.83 - 0.12
  arm.rotation.z = s * ((air ? 1.42 : 0.13) + 0.1 * cos(t * 4) + run * 0.14)
}
// Integrate the centre line in arc length, then sweep a circular profile along
// its local normal. Only the boiled thirds are allowed to introduce curvature.
function strandRig(parent) {
  const count = 48,
    sides = 16
  const pos = new Float32Array((count + 1) * sides * 3)
  const rgb = new Float32Array(pos.length)
  const geo = new T.BufferGeometry()
  const coord = new T.BufferAttribute(pos, 3)
  const colors = new T.BufferAttribute(rgb, 3)
  const triangles = []
  for (let i = 0; i < count; i++)
    for (let j = 0; j < sides; j++) {
      const a = i * sides + j,
        b = i * sides + ((j + 1) % sides)
      triangles.push(a, a + sides, b, b, a + sides, b + sides)
    }
  geo.setAttribute('position', coord)
  geo.setAttribute('color', colors)
  geo.setIndex(triangles)
  const uv = new Float32Array((count + 1) * sides * 2)
  for (let i = 0; i <= count; i++)
    for (let j = 0; j < sides; j++) {
      const k = 2 * (i * sides + j)
      uv[k] = j / sides
      uv[k + 1] = i / count
    }
  geo.setAttribute('uv', new T.BufferAttribute(uv, 2))
  const mat = pastaMat.clone()
  mesh(parent, geo, mat).frustumCulled = false
  const faceBase = group(parent)
  const head = group(faceBase, 0, 0, 0.091)
  const eyes = face(head, true)
  const band = group(faceBase, 0, 0.169, 0)
  neckerchief(band, false, teal)
  band.rotation.z = -0.09
  const knot = ribbon(band, teal, -1, 0.85)
  knot.position.set(-0.035, 0.008, -0.104)
  knot.rotation.z = 0.325
  const mid = group(parent)
  const arms = [-1, 1].map((s) => arm(mid, s, teal))
  const legs = [-1, 1].map((s) => leg(parent, s, teal))
  const vals = [0, 0, 0]
  const c = color(0)
  const dry = color(0xf1c471),
    boiled = color(0xffeabc),
    ice = color(0xc9e4e6),
    toast = color(0xb66b33)
  for (let i = 0; i < 2; i++) {
    const s = i * 2 - 1
    arms[i].position.set(s * 0.059, 0, 0)
    legs[i].position.set(s * 0.075, 0.31, 0)
  }
  return (p, t, gait, run, air) => {
    const frozen = p.hard === 'frozen'
    const baked = p.hard === 'baked'
    mat.emissive.set(frozen ? 0x12617f : 0)
    for (let j = 0; j < 3; j++) vals[j] += ((p.soft & (4 >> j) ? 1 : 0) - vals[j]) * 0.2
    let x = 0,
      y = 0.261,
      angle = 0
    const sway = sin(t * 4) * 0.14 + sin(gait) * run * 0.11
    const handle = p.action === 'handle',
      crank = p.action === 'crank'
    const u = 1 - T.MathUtils.clamp((p.actionTime || 0) / (handle ? 1.6 : 0.95), 0, 1)
    const reach =
      handle || crank ? T.MathUtils.smoothstep(u, 0, 0.28) * (1 - T.MathUtils.smoothstep(u, 0.73, 1)) : 0
    const pull = T.MathUtils.clamp((1.18 - (p.actionTime || 0)) / 0.85, 0, 1)
    const distance = handle ? 1.6 - 0.7 * pull : 1.12
    for (let i = 0; i <= count; i++) {
      const f = i / count
      const zone = Math.min(2, Math.floor(3 * f))
      const amp = vals[zone]
      const dir = zone === 1 ? -1 : 1
      const phase = zone === 2 ? Math.min(0.86, (f * 3 - zone) * 2.95) : f * 3 - zone
      const goalAngle = dir * amp * (1.05 + sway) * sin(Math.min(1, phase) * PI) * (1 - reach)
      angle += 0.5 * (goalAngle - angle)
      if (i > 0) {
        x += (sin(angle) * 2.02) / count
        y += (cos(angle) * 2.02) / count
      }
      // The rigid length rotates as a unit. The flexible portion loops around
      // the handle; the centre bend instead goes over the crank like a strap.
      let h = y,
        z = 0,
        tilt = 0,
        shift = 0
      if (reach > 0) {
        if (handle) {
          const angleAtHook = PI * T.MathUtils.smoothstep(f, 0.66, 1)
          const upTo = Math.min(1, f / 0.66)
          h = T.MathUtils.lerp(h, 0.245 + 0.236 * (1 - cos(angleAtHook)), reach)
          z = reach * (upTo * distance + 0.248 * sin(angleAtHook))
          tilt = reach * (PI / 2 - angleAtHook)
        } else {
          // Match the turning pin in counters.js. The soft middle moves
          // with the pin while each end stays approximately straight.
          const turn = p.actionTime * 6.54
          const bendAtCrank = PI * T.MathUtils.smoothstep(f, 0.34, 0.66)
          const lift = 1.115 - 0.59 * cos(turn)
          const weight = Math.min(1, 2.34 * Math.min(f, 1 - f))
          h = T.MathUtils.lerp(h, 0.26 + 0.17 * f + (lift - 0.345) * weight + 0.053 * sin(bendAtCrank), reach)
          shift = -0.59 * sin(turn) * weight * reach
          z = reach * distance * (1.65 * f)
          tilt = reach * (PI / 2 + Math.atan2((lift - 0.345) * 2, 1.85) * ((2 * bendAtCrank) / PI - 1))
        }
      }
      if (i === 20 || i === 39) {
        const pivot = i === 20 ? mid : faceBase
        pivot.position.set(x + shift, h, z)
        pivot.rotation.set(tilt, 0, -angle, 'ZXY')
      }
      const bevel = i === 0 || i === count ? 0 : i === 1 || i === count - 1 ? 0.97 : 1
      const r =
        (0.066 + 0.031 * T.MathUtils.smoothstep(f, 0.63, 0.79) + 0.004 * amp + 0.0017 * sin(i * 0.46)) * bevel
      c.copy(frozen ? ice : baked ? toast : dry)
      if (!frozen) c.lerp(boiled, amp)
      for (let j = 0; j < sides; j++) {
        const theta = (j * 2 * PI) / sides
        const ridge = r * (1 + 0.042 * sin(theta * 7 + f * 0.75))
        const a = ridge * cos(theta),
          b = ridge * sin(theta)
        const normalY = -b * sin(tilt)
        coord.setXYZ(
          i * sides + j,
          x + shift + a * cos(angle) + normalY * sin(angle),
          h - a * sin(angle) + normalY * cos(angle),
          z + b * cos(tilt)
        )
        const ambient = 0.95 + 0.05 * cos(theta * 5)
        colors.setXYZ(i * sides + j, c.r * ambient, c.g * ambient, c.b * ambient)
      }
    }
    coord.needsUpdate = true
    colors.needsUpdate = true
    geo.computeVertexNormals()
    eyes.scale.y = blink(t + 1.2)
    knot.rotation.x = sin(t * 6) * 0.22 - run * 0.51
    for (let i = 0; i < 2; i++) swing(2 * i - 1, arms[i], legs[i], gait + 0.17, run, air, t)
  }
}

export function createActor(index) {
  const root = group()
  const motion = group(root)
  const rig = group(motion)
  const shape = index === 0 ? breadRig(rig) : strandRig(rig)
  let gait = 0,
    previous = 0
  function update(p, t) {
    const run = Math.min(1, Math.hypot(p.vx || 0, p.vz || 0) / 4.15)
    const air = p.ground === false || abs(p.vy || 0) > 0.13
    const dt = Math.min(0.08, max(0, t - previous))
    previous = t
    gait += dt * (6 + run * 9)
    const action =
      p.action === 'handle' || p.action === 'crank'
        ? 0
        : sin(PI * T.MathUtils.clamp((p.actionTime || 0) / 0.4, 0, 1))
    motion.position.y = 0.012 + 0.015 * sin(t * 3.6 + index) + abs(sin(gait)) * 0.066 * run + 0.07 * action
    motion.rotation.x = run * 0.103 + action * 0.16
    motion.rotation.z = sin(gait) * 0.067 * run + sin(t * 2.6 + index) * 0.019
    motion.scale.y = 1 + 0.013 * sin(t * 3.6 + index) - (air ? 0.02 : 0.044 * action)
    shape(p, t, gait, run, air)
  }
  update({}, 0)
  return { root, update }
}

// Profiles keep the silhouette continuous across the shoulders, face and pleats
// of the toque. Each row stores elevation, two radii and the centre offset.
function loft(rows, segments = 28, pleats = 0) {
  const p = [],
    index = []
  for (let row = 0; row < rows.length; row++) {
    const [y, w, d, z = 0, x = 0, fold = 0] = rows[row]
    for (let j = 0; j < segments; j++) {
      const a = (2 * PI * j) / segments
      const r = 1 + fold * (sin(a * pleats + 0.13 * row) + 0.52 * cos(3 * a))
      p.push(x + w * r * sin(a), y, z + d * r * cos(a))
      if (row === 0) continue
      const a0 = (row - 1) * segments + j,
        b0 = (row - 1) * segments + ((j + 1) % segments)
      index.push(a0, b0, a0 + segments, b0, b0 + segments, a0 + segments)
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

export function createChef(role) {
  const guest = role === 'guest'
  const root = group()
  const body = group(root, 0, 1.45, 0)
  const suit = guest ? 0x2e353a : 0xf6f1e4,
    skin = 0xd99d74,
    hair = guest ? 0x34271e : 0x492e1f
  const jacket = batch(body, clothMat)
  const pants = batch(root, bootMat)
  for (const s of [-1, 1]) {
    pants.box(0x262a2b, s * 0.323, 0.954, 0, 0.55, 1.808, 0.61, 0.213)
    pants.ball(0x30241c, s * 0.337, 0.174, 0.099, 0.249, 0.161, 0.44)
    pants.box(0x211c16, s * 0.337, 0.057, 0.088, 0.49, 0.108, 0.85, 0.05)
  }
  pants.finish()
  jacket.add(
    loft([
      [-0.473, 0.804, 0.5],
      [0.114, 0.768, 0.52],
      [0.652, 0.74, 0.501],
      [1.13, 0.832, 0.539],
      [1.523, 0.94, 0.468],
      [1.648, 0.813, 0.382],
      [1.757, 0.456, 0.35],
    ]),
    suit,
    0,
    0,
    0
  )
  jacket.ball(skin, 0, 1.857, 0.008, 0.306, 0.455, 0.302)
  if (guest) {
    jacket.ball(0xf8f4ee, 0, 1.27, 0.458, 0.352, 0.618, 0.098)
    for (const s of [-1, 1]) {
      jacket.ball(0x7c251c, s * 0.145, 1.631, 0.514, 0.164, 0.094, 0.067)
      jacket.box(0x1c2528, s * 0.397, 1.327, 0.468, 0.184, 0.827, 0.103, 0.04, 0, 0, -s * 0.51)
    }
    jacket.ball(0x966337, 0, 1.638, 0.563, 0.078)
    for (const y of [0.626, 0.916, 1.206]) jacket.ball(0x28304b, 0, y, 0.548, 0.036)
  } else {
    const apron = 0x2e4545
    jacket.add(
      loft([
        [-0.678, 0.827, 0.57],
        [-0.304, 0.827, 0.571],
        [0.264, 0.79, 0.558],
        [0.39, 0.786, 0.563],
      ]),
      apron,
      0,
      0,
      0
    )
    jacket.add(
      loft([
        [0.295, 0.799, 0.57],
        [0.407, 0.798, 0.575],
      ]),
      0x202f2e,
      0,
      0,
      0
    )
    // Welt pocket, rolled collar, edge piping and two rows of horn buttons.
    jacket.tube(0x927b58, 0.009, [
      [-0.34, 0.145, 0.521],
      [0, 0.13, 0.589],
      [0.32, 0.146, 0.525],
    ])
    jacket.tube(0xd2c3aa, 0.008, [
      [0.332, 0.409, 0.473],
      [0.351, 1.112, 0.5],
      [0.357, 1.584, 0.376],
      [0.191, 1.762, 0.369],
    ])
    for (const s of [-1, 1]) {
      for (let i = 0; i < 5; i++) {
        const z = [0.491, 0.507, 0.526, 0.513, 0.472][i]
        jacket.ball(0x2a2721, 0.218 * s, 0.563 + i * 0.222, z, 0.034, 0.034, 0.017)
      }
      jacket.tube(suit, 0.056, [
        [s * 0.062, 1.687, 0.342],
        [s * 0.289, 1.722, 0.236],
        [s * 0.371, 1.777, -0.044],
      ])
    }
    jacket.add(
      loft([
        [1.719, 0.423, 0.369],
        [1.837, 0.368, 0.337],
        [1.884, 0.361, 0.33],
      ]),
      0x81231c,
      0,
      0,
      0
    )
    jacket.ball(0x761f18, 0.051, 1.689, 0.341, 0.081, 0.157, 0.039, 0, 0, 0.46)
    jacket.box(0xb19e75, -0.491, 1.336, 0.456, 0.214, 0.082, 0.036, 0.012, 0, -0.397)
  }
  jacket.finish()
  const head = group(body, 0, 2.383, 0.04)
  head.scale.set(0.672, 0.756, 0.694)
  const h = batch(head)
  h.add(
    loft(
      [
        [-0.816, 0.061, 0.047, 0.272],
        [-0.802, 0.256, 0.272, 0.282],
        [-0.741, 0.388, 0.381, 0.235],
        [-0.565, 0.536, 0.554, 0.14],
        [-0.376, 0.647, 0.644, 0.086],
        [-0.172, 0.695, 0.715, 0.05],
        [0.054, 0.721, 0.729, 0.024],
        [0.28, 0.732, 0.744, 0.011],
        [0.526, 0.687, 0.701, -0.009],
        [0.765, 0.569, 0.604, -0.043],
        [0.889, 0.31, 0.361, -0.073],
        [0.931, 0.003, 0.003, -0.11],
      ],
      40
    ),
    skin,
    0,
    0,
    0
  )
  h.ball(hair, 0, 0.185, -0.202, 0.75, 0.79, 0.664)
  for (const s of [-1, 1]) {
    h.ball(skin, s * 0.709, -0.084, 0.022, 0.117, 0.208, 0.107)
    h.ball(0xb47555, s * 0.762, -0.065, 0.097, 0.049, 0.126, 0.056)
    h.ball(hair, s * 0.677, 0.238, 0.171, 0.086, 0.331, 0.157, -0.084)
    for (let i = 0; i < 3; i++)
      h.ball(
        0x382419,
        s * (0.697 + 0.022 * i),
        0.226 + 0.028 * i,
        0.223 - i * 0.043,
        0.042,
        0.281,
        0.058,
        -0.233
      )
    const eyeX = s * 0.253
    h.ball(0xf0e7d8, eyeX, 0.025, 0.705, 0.132, 0.074, 0.042, 0, 0.289 * s)
    h.ball(0x67422b, eyeX - 0.007 * s, 0.021, 0.745, 0.056, 0.06, 0.019, 0, 0.289 * s)
    h.ball(0x1f1711, eyeX - 0.007 * s, 0.016, 0.759, 0.036, 0.043, 0.012, 0, 0.289 * s)
    h.ball(0xf9efdd, eyeX - 0.022, 0.04, 0.769, 0.01)
    h.tube(0x71412a, 0.015, [
      [s * 0.124, 0.031, 0.746],
      [s * 0.219, 0.094, 0.741],
      [s * 0.316, 0.089, 0.698],
      [s * 0.387, 0.044, 0.654],
    ])
    h.tube(0xc48662, 0.013, [
      [s * 0.141, -0.019, 0.744],
      [s * 0.255, -0.064, 0.723],
      [s * 0.371, -0.014, 0.663],
    ])
    h.tube(hair, 0.034, [
      [s * 0.126, 0.184, 0.755],
      [s * 0.291, 0.243, 0.702],
      [s * 0.435, 0.2, 0.604],
    ])
    h.ball(0xb87251, s * 0.095, -0.215, 0.812, 0.068, 0.051, 0.074)
    h.ball(0x7d452e, s * 0.079, -0.239, 0.863, 0.028, 0.017, 0.023)
  }
  h.ball(skin, 0, -0.044, 0.762, 0.09, 0.212, 0.098, -0.294)
  h.ball(0xd4956d, 0, -0.178, 0.859, 0.112, 0.095, 0.093)
  h.tube(0x603b2e, 0.016, [
    [-0.153, -0.404, 0.716],
    [-0.063, -0.417, 0.733],
    [0.076, -0.413, 0.731],
    [0.154, -0.385, 0.719],
  ])
  h.ball(0xc58565, 0, -0.446, 0.708, 0.124, 0.029, 0.024)
  if (guest) {
    for (const s of [-1, 1]) {
      const loop = []
      for (let j = 0; j <= 14; j++)
        loop.push([s * 0.268 + 0.185 * cos((j * PI) / 7), 0.025 + 0.161 * sin((j * PI) / 7), 0.821])
      h.tube(0x2d2319, 0.016, loop)
      h.tube(0x2d2319, 0.013, [
        [s * 0.451, 0.024, 0.814],
        [s * 0.687, 0.058, 0.429],
        [s * 0.719, 0.068, 0.014],
      ])
    }
    h.tube(0x211823, 0.018, [
      [-0.078, 0.096, 0.825],
      [0, 0.115, 0.849],
      [0.078, 0.096, 0.825],
    ])
    h.ball(hair, 0, 0.563, 0.012, 0.729, 0.471, 0.723)
    for (let i = 0; i < 6; i++)
      h.ball(hair, -0.317 + i * 0.151, 0.633 + 0.037 * sin(i), 0.426, 0.335, 0.233, 0.174, 0, 0, 0.394)
  } else {
    for (const s of [-1, 1]) {
      h.ball(hair, 0.108 * s, -0.328, 0.741, 0.137, 0.046, 0.044, 0, 0.12 * s, -0.154 * s)
      for (let k = 0; k < 3; k++)
        h.tube(0x382115, 0.009, [
          [0.019 * s, -0.291 - 0.017 * k, 0.789],
          [0.156 * s, -0.312 - 0.018 * k, 0.781],
          [0.24 * s, -0.326 - 0.021 * k, 0.742],
        ])
    }
    // Pleated toque with a turned cotton band and soft, slightly tilted crown.
    const hat = batch(head, clothMat)
    hat.add(
      loft([
        [0.417, 0.787, 0.81],
        [0.453, 0.803, 0.821],
        [0.831, 0.786, 0.813],
        [0.881, 0.771, 0.797],
      ]),
      0xfff9eb,
      0,
      0,
      0
    )
    hat.add(
      loft([
        [0.454, 0.802, 0.824],
        [0.475, 0.806, 0.824],
      ]),
      0xe0d6bf,
      0,
      0,
      0
    )
    hat.add(
      loft(
        [
          [0.808, 0.764, 0.79, 0, 0, 0.012],
          [0.985, 0.86, 0.854, -0.006, 0, 0.026],
          [1.541, 0.904, 0.883, -0.041, -0.023, 0.046],
          [1.787, 0.862, 0.819, -0.082, -0.052, 0.047],
          [1.857, 0.731, 0.733, -0.111, -0.071, 0.028],
          [1.889, 0.33, 0.364, -0.098, -0.087, 0.017],
          [1.905, 0.001, 0.001, -0.103, -0.087],
        ],
        96,
        24
      ),
      suit,
      0,
      0,
      0
    )
    hat.finish()
  }
  h.finish()
  const arms = [-1, 1].map((s) => {
    const pivot = group(body, s * 0.852, 1.47, -0.015)
    const b = batch(pivot)
    b.ball(suit, s * 0.127, -0.224, 0.097, 0.251, 0.518, 0.275, -0.26, 0, s * 0.316)
    b.ball(suit, s * 0.305, -0.524, 0.286, 0.226, 0.278, 0.264, -0.39)
    const cuff = guest ? 0x273751 : 0xddd8c8
    b.tube(cuff, 0.203, [
      [s * 0.321, -0.592, 0.337],
      [s * 0.315, -0.632, 0.404],
    ])
    b.ball(skin, s * 0.29, -0.784, 0.644, 0.157, 0.164, 0.402, 0.438, s * -0.145)
    b.ball(skin, s * 0.235, -0.915, 0.997, 0.149, 0.153, 0.194)
    // Bent, individually articulated fingers wrap around tool handles.
    for (let i = 0; i < 4; i++) {
      const dx = (i - 1.5) * 0.065
      b.tube(0xd39a73, 0.039, [
        [s * 0.24 + dx, -0.916, 1.044],
        [s * 0.233 + dx, -0.943, 1.178 - 0.008 * i],
        [s * 0.212 + dx, -1.035, 1.168 - 0.008 * i],
      ])
    }
    b.ball(0xcf926a, s * 0.101, -0.832, 1.066, 0.065, 0.076, 0.135, -0.347)
    b.finish()
    return pivot
  })
  function update(t, action = 'idle') {
    const spill = typeof action === 'number' ? T.MathUtils.clamp(action, 0, 1) : 0
    const panic = action === 'panic' || action === 'spill'
    const chop = action === 'chop'
    const serve = action === 'serve'
    const dip = sin(spill * PI)
    const wave = sin(t * 4)
    body.rotation.x = 0.04 + dip * 0.29 + (chop ? 0.19 : 0) + 0.03 * wave
    body.rotation.z = -dip * 0.16
    body.position.y = 1.45 + 0.035 * wave + (panic ? 0.081 * abs(sin(t * 8)) : 0)
    head.rotation.y = 0.142 * sin(t * 2.9)
    head.rotation.x = 0.146 + 0.045 * wave + 0.298 * spill + (chop ? 0.24 : 0)
    head.rotation.z = panic ? 0.153 * sin(t * 10) : -0.066 * cos(t * 2.55)
    for (let i = 0; i < 2; i++) {
      const s = 2 * i - 1
      arms[i].rotation.x = panic
        ? -0.973 - 0.26 * sin(t * 12 + s)
        : serve
          ? -0.797
          : chop && i === 1
            ? -0.51 + 0.49 * sin(t * 9)
            : -0.342 + 0.06 * wave + 0.4 * dip
      arms[i].rotation.z = s * (panic ? 1.27 : serve ? -0.37 : 0.075 + 0.24 * dip)
    }
  }
  return { root, update, arms, head, body }
}

export { batch as propBatch }
