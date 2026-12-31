import * as T from 'three'
import { atlasTexture } from './materials.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { platforms } from './level.js'

const pi = Math.PI,
  { sin, cos } = Math
const cream = 0xe0d2b4,
  red = 0x8d2f1c,
  gold = 0xd19a4c,
  teal = 0x2f625e,
  navy = 0x22272b,
  steel = 0xc7c8c3,
  brass = 0xc98d55
const paint = (color, metalness = 0, roughness = 0.54) =>
  new T.MeshStandardMaterial({ color, metalness, roughness })
const metals = new Map([steel, brass, navy, teal, 0x637073, 0x424f50].map((c) => [c, paint(c, 0.58, 0.32)]))
function group(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group()
  parent.add(g)
  g.position.set(x, y, z)
  return g
}
function mesh(parent, geo, c, x, y, z) {
  const o = new T.Mesh(geo, c.isMaterial ? c : metals.get(c) || paint(c))
  o.position.set(x, y, z)
  o.castShadow = o.receiveShadow = true
  parent.add(o)
  return o
}
function box(g, c, x, y, z, w, h, d, r = 0) {
  return mesh(g, r ? new RoundedBoxGeometry(w, h, d, 1, r) : new T.BoxGeometry(w, h, d), c, x, y, z)
}
function cyl(g, c, x, y, z, r, h, b = r, n = 32) {
  return mesh(g, new T.CylinderGeometry(r, b, h, n), c, x, y, z)
}
function ring(g, c, x, y, z, r, t) {
  const o = mesh(g, new T.TorusGeometry(r, t, 8, 40), c, x, y, z)
  o.rotation.x = pi / 2
  return o
}
function ball(g, c, x, y, z, a, b = a, d = a, n = 12) {
  const o = mesh(g, new T.SphereGeometry(1, n, 8), c, x, y, z)
  o.scale.set(a, b, d)
  return o
}
function pipe(g, c, r, pts) {
  const path = new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p)))
  return mesh(g, new T.TubeGeometry(path, 24, r, 10, false), c, 0, 0, 0)
}
// Bake rigid parts together by surface finish. Pivot groups stay independent.
function batch(g) {
  const buckets = {}
  for (const m of [...g.children]) {
    if (!m.isMesh || m.material.map || m.material.transparent || m.material.emissiveIntensity !== 1) continue
    const k = m.material.metalness > 0.4 ? 'metal' : 'matte'
    m.updateMatrix()
    const geo = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry
    geo.applyMatrix4(m.matrix)
    const col = new Float32Array(geo.attributes.position.count * 3)
    for (let j = 0; j < col.length; j += 3) m.material.color.toArray(col, j)
    geo.setAttribute('color', new T.BufferAttribute(col, 3))
    ;(buckets[k] ??= []).push(geo)
    g.remove(m)
  }
  for (const [k, geos] of Object.entries(buckets)) {
    const mat = k === 'metal' ? paint(0xffffff, 0.7, 0.34) : paint(0xffffff, 0.08, 0.53)
    // Vary the glaze and grain of props using their original UVs, keeping
    // the rich base colour from each vertex in the rigid batch.
    mat.map = atlasTexture(1)
    mat.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
        vec3 textureRGB=texture2D(map,vMapUv).rgb;
        diffuseColor.rgb *= clamp(textureRGB*3.65, vec3(.32),vec3(1.31));
      `
      )
    }
    mat.vertexColors = true
    mesh(g, mergeGeometries(geos), mat, 0, 0, 0)
  }
}
let seed = 631
function rand() {
  seed = (seed * 16807) % 2147483647
  return seed / 2147483647
}
function surface(type) {
  if (type === 'wood' || type === 'steel' || type === 'bin') {
    const wood = type === 'wood'
    const map = atlasTexture(wood ? 0 : type === 'bin' ? 2 : 1)
    const m = new T.MeshStandardMaterial({
      map,
      metalness: wood ? 0.02 : 0.44,
      roughness: wood ? 0.56 : 0.39,
      bumpMap: map,
      bumpScale: wood ? 0.073 : 0.045,
    })
    if (type === 'bin') m.color.setRGB(1.57, 1.76, 1.86)
    return m
  }
  const cn = document.createElement('canvas')
  cn.width = cn.height = 768
  const c = cn.getContext('2d')
  c.fillStyle = type === 'ice' ? '#77d5e5' : '#443536'
  c.fillRect(0, 0, 768, 768)
  if (type === 'oven') {
    for (let x = 8; x < 768; x += 24) {
      c.fillStyle = '#160f12'
      c.fillRect(x, 0, 10, 768)
      c.fillStyle = '#e3632f'
      c.fillRect(x + 2, 0, 4, 768)
    }
  } else {
    for (let j = 0; j < 3200; j++) {
      c.fillStyle = rand() > 0.5 ? '#fff1' : '#071e2715'
      c.fillRect(rand() * 780 - 40, rand() * 768, rand() * 52, 0.85)
    }
    for (let i = 0; i < 768; i += 256)
      for (let j = 0; j < 768; j += 256) {
        c.strokeStyle = '#243d4f4f'
        c.lineWidth = 2
        c.strokeRect(i, j, 256, 256)
        c.strokeStyle = '#efffff55'
        c.strokeRect(i + 2, j + 2, 253, 253)
        for (const x of [i + 13, i + 243])
          for (const y of [j + 13, j + 243]) {
            c.fillStyle = '#132f384f'
            c.beginPath()
            c.arc(x, y, 4, 0, 2 * pi)
            c.fill()
            c.fillStyle = '#e5ffff55'
            c.fillRect(x - 2, y - 1, 5, 1)
          }
      }
  }
  const t = new T.CanvasTexture(cn)
  t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 4
  return new T.MeshStandardMaterial({ map: t, roughness: 0.42, metalness: 0.04 })
}
function tomato(g, x, y, z, r) {
  ball(g, 0xc3260c, x, y, z, r, r * 0.91, r, 24)
  for (let i = 0; i < 5; i++) {
    const a = i * 1.257
    ball(
      g,
      0x668738,
      x + r * 0.23 * sin(a),
      y + r * 0.87,
      z + r * 0.23 * cos(a),
      r * 0.15,
      r * 0.051,
      r * 0.32
    ).rotation.y = a
  }
  cyl(g, 0x709236, x, y + r, z, 0.046, r * 0.39).rotation.z = 0.35
  for (let i = 0; i < 15; i++) {
    const a = rand() * 6.28,
      b = rand() * 1.3,
      rho = r * 0.984
    ball(
      g,
      steel,
      x + rho * sin(a) * cos(b),
      y + 0.91 * rho * sin(b),
      z + rho * cos(a) * cos(b),
      0.021 + 0.014 * rand()
    )
  }
}
function can(g, x, y, z, angle, col) {
  const o = group(g, x, y, z)
  cyl(o, col, 0, 0, 0, 0.65, 1.8)
  for (const d of [-1, 1]) {
    cyl(o, steel, 0, d * 0.9, 0, 0.67, 0.14)
    ring(o, steel, 0, d * 0.98, 0, 0.51, 0.04)
    ring(o, cream, 0, d * 0.55, 0, 0.635, 0.046)
  }
  for (let j = -3; j <= 3; j++) ring(o, col, 0, j * 0.104, 0, 0.65, 0.015)
  for (const d of [-1, 1]) ring(o, steel, 0, 0.985, d * 0.02, 0.39, 0.015)
  ring(o, navy, 0, 0.979, 0.14, 0.17, 0.044)
  o.rotation.set(0.44, angle, pi * 0.48)
  batch(o)
}
function bin(g) {
  const base = -3.6
  for (const d of [-1, 1]) {
    box(g, 0x424f50, d * 6.13, -2.7, 0, 0.36, 5.7, 12, 0.14)
    for (let j = -6; j < 6; j++) box(g, 0x637073, d * 5.96, -1.8, j + 0.5, 0.23, 3.65, 0.43, 0.094)
    for (const y of [-3.48, -0.1, 0.13]) box(g, steel, d * 6.03, y, 0, 0.55, 0.2, 12.2, 0.075)
    box(g, 0x424f50, 5 * d, -1.75, -6, 2, 3.8, 0.26, 0.13)
    for (let i = 0; i < 6; i++) {
      const x = d * (4.5 + rand() * 1.25),
        z = rand() * 7 - 3
      const p = mesh(
        g,
        new T.DodecahedronGeometry(rand() * 0.29 + 0.27),
        i % 2 ? 0xffe9b8 : 0x6b7849,
        x,
        base + 0.23,
        z
      )
      p.scale.y = 0.82
      p.rotation.set(rand(), rand(), rand())
    }
  }
  box(g, 0x424f50, 0, -2.5, -6.3, 8, 2.55, 0.36, 0.13)
  // Pressed sheet metal with cap screws, drain holes and an aged brass rail.
  for (const d of [-1, 1]) {
    for (let i = -5; i < 6; i++)
      for (const y of [-0.49, -3.13]) {
        cyl(g, steel, 5.86 * d, y, i + 0.5, 0.081, 0.12, 0.081, 6).rotation.z = pi / 2
      }
    pipe(g, brass, 0.048, [
      [d * 5.89, -1.1, -4.9],
      [d * 5.68, -1.1, -4],
      [d * 5.68, -1.1, 3],
      [d * 5.89, -1.1, 4.2],
    ])
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 3; j++) {
        cyl(g, navy, d * (4.29 + i * 0.38), -1.19 + j * 0.35, -5.84, 0.09, 0.04).rotation.x = pi / 2
      }
  }
  box(g, steel, 0, -1.24, -6.22, 8.5, 0.16, 0.57, 0.075)
  for (let i = -5; i <= 5; i++) box(g, 0x637073, i * 0.7, -2.54, -6.1, 0.4, 2.64, 0.24, 0.1)
  can(g, -4.04, base + 0.69, -4.28, 0.48, red)
  can(g, 5.11, base + 0.7, 2.13, 1.32, teal)
  can(g, 4.23, base + 0.84, -4.57, -0.54, gold)
  tomato(g, -4.36, base + 0.75, 0.48, 0.8)
  tomato(g, -5.07, base + 0.45, 1.32, 0.49)
  tomato(g, 3.98, base + 0.51, -3.34, 0.59)
  for (let i = 0; i < 7; i++) {
    const a = rand() * 6.28,
      x = i < 3 ? -4.48 : 4.99,
      z = i < 3 ? 2.2 : -0.3
    ball(
      g,
      i % 2 ? 0x445d2d : 0x73814d,
      x + 0.36 * sin(a),
      base + 0.28,
      z + 0.32 * cos(a),
      0.32,
      0.22,
      0.81
    ).rotation.set(rand(), a, 0)
  }
  for (let j = 0; j < 2; j++) {
    const x = j ? 3.8 : -3.5,
      z = j ? 0.7 : 3.8
    const points = Array.from({ length: 18 }, (_, i) => [
      x + 0.58 * cos(i * 0.46),
      base + 0.11 + i * 0.02,
      z + 0.4 * sin(i * 0.46),
    ])
    pipe(g, 0xb2521f, 0.106, points)
  }
  for (let i = 0; i < 194; i++) {
    const x = rand() * 11 - 5.5,
      z = rand() * 8 - 3.1
    if (Math.abs(x) < 3.5 && rand() > 0.39) continue
    const r = rand() * 0.072 + 0.02
    mesh(g, new T.IcosahedronGeometry(r), i % 3 ? 0xb8874c : 0x6e7736, x, base + r * 0.4, z)
  }
  batch(g)
}
function platformsAndSteps(scene, updates) {
  const mats = {}
  for (const p of platforms) {
    const { id, type, x, y, z, w, d, flag } = p
    const g = group(scene, x, y, z)
    if (flag) {
      let level = 0
      updates.push((s) => {
        const show = s.flags[flag]
        level = show ? (s.cp > 0 && flag === 'open' ? 1 : Math.min(1, level + 0.075)) : 0
        g.visible = !!show
        g.position.y = y - (1 - level) ** 3 * (id === 'drawer' ? 0.6 : 2)
        if (id === 'drawer') g.scale.z = 0.02 + 0.98 * level
      })
    }
    if (type === 'bin') bin(group(g, 0, 3.6, 0))
    if (type === 'lid' || type === 'tin') {
      const h = id === 'tin' ? 2.5 : 1.18
      box(g, id === 'tin' ? 0x852c18 : teal, 0, -h / 2, 0, w, h, d, 0.24)
      for (const a of [-0.08, -0.25, -h + 0.1]) box(g, steel, 0, a, 0, w + 0.05, 0.12, d + 0.025, 0.05)
      for (let j = -2; j <= 2; j++) {
        box(g, gold, j * 1.19, -0.67, d / 2, 0.45, 0.14, 0.06, 0.025).rotation.z = 0.68
        box(g, gold, j * 1.19 + 0.31, -0.67, d / 2, 0.45, 0.14, 0.06, 0.025).rotation.z = -0.68
      }
      box(g, 0x98b6ba, 0, -0.02, 0, w - 0.29, 0.074, d - 0.29, 0.036)
      for (const a of [-1, 1]) ring(g, steel, a * 1.48, 0.02, 0, 0.64, 0.047)
    } else if (type === 'bridge') {
      box(g, 0xa45e33, 0, -0.18, 0, w, 0.36, d, 0.16)
      for (let i = -2; i <= 2; i++) box(g, i % 2 ? 0xbb834b : 0xac6e36, i * 0.68, -0.02, 0, 0.65, 0.07, d, 0.03)
      for (const i of [-1, 1]) for (const j of [-1, 1]) cyl(g, brass, i * 1.34, 0.012, j * 2.62, 0.09, 0.04)
    } else if (type === 'drawer') {
      box(g, 0xc98845, 0, -0.33, 0, w, 0.66, d, 0.15)
      for (const i of [-1, 1]) box(g, 0x975334, i * (w / 2 - 0.16), 0, 0, 0.28, 0.22, d, 0.09)
    } else {
      const ice = type === 'ice',
        wood = type === 'wood'
      const h = type === 'bin' ? 1.8 : id.startsWith('ice') ? 0.65 : 5.85
      box(g, ice ? 0x55adcb : wood ? 0x95512b : navy, 0, -h / 2 - 0.05, 0, w, h, d, 0.19)
      box(g, ice ? 0xbdf8fe : wood ? 0xc2743c : steel, 0, -0.19, 0, w + 0.05, 0.36, d, 0.12)
      const top = mesh(g, new T.PlaneGeometry(w - 0.08, d - 0.08), (mats[type] ??= surface(type)), 0, 0, 0)
      top.rotation.x = -pi / 2
      top.castShadow = false
      for (const dir of [-1, 1]) {
        box(g, ice ? 0xe5ffff : wood ? brass : steel, dir * (w / 2 - 0.11), 0, 0, 0.14, 0.06, d - 0.05, 0.03)
        if (wood) box(g, 0xfec779, 0, -0.55, (dir * d) / 2, w - 0.6, 0.09, 0.04)
      }
      if (!ice && type !== 'bin') {
        for (const j of [-1, 1])
          for (const k of [-1, 1]) {
            box(g, teal, j * 2.82, -2.99, (k * d) / 2, 5.37, 4.35, 0.12, 0.058)
            box(g, brass, j * 2.82, -1.42, k * (d / 2 + 0.07), 1.34, 0.13, 0.18, 0.066)
          }
      }
    }
    batch(g)
  }
}
function fixtures(scene, updates) {
  const g = group(scene, 0, -3.6, 0)
  const clasp = group(g, -2.5, 0.2, -1.4),
    fork = group(g, 2.5, 0.19, -1.2)
  for (const d of [-1, 1]) {
    const x = d * 2.5
    box(g, navy, x, 0.035, -1, 1.9, 0.13, 1.9, 0.06)
    box(g, d < 0 ? red : teal, x, 0.1, -1, 1.77, 0.09, 1.77, 0.04)
    pipe(g, brass, 0.082, [
      [x, 0.11, -1.6],
      [x, 0.11, -2.14],
      [x * 0.8, 0.085, -2.52],
      [0.14 * d, 0.082, -2.52],
      [0.14 * d, 0.12, -3.37],
    ])
    for (const t of [-1, 1]) cyl(g, steel, x + 0.75 * t, 0.16, -0.29, 0.063, 0.05)
  }
  // A sprung brass suitcase latch and a fork with four steel tines.
  box(clasp, brass, 0, 0.48, 0, 1.51, 1.05, 0.37, 0.11)
  box(clasp, navy, 0, 0.49, 0.179, 1.16, 0.4, 0.15, 0.067)
  box(clasp, red, 0, 0.52, 0.267, 1.02, 0.24, 0.075, 0.024)
  for (const j of [-1, 1]) cyl(clasp, steel, j * 0.6, 0.005, 0, 0.185, 0.17).rotation.z = pi * 0.5
  box(fork, steel, 0, 0, 0.71, 0.27, 0.14, 1.74, 0.067)
  box(fork, steel, 0, 0, -0.26, 1.03, 0.16, 0.53, 0.071)
  for (let i = 0; i < 4; i++) box(fork, steel, i * 0.29 - 0.43, 0, -0.94, 0.135, 0.14, 1.13, 0.066)
  box(fork, teal, 0, 0, 1.29, 0.38, 0.22, 0.96, 0.11)
  for (const o of [g, clasp, fork]) batch(o)
  updates.push((s) => {
    clasp.rotation.x = s.flags.slot ? -1.44 : -0.12
    fork.rotation.x = s.flags.fork ? -0.79 : 0.21
  })
}
function boiling(scene, updates) {
  const g = group(scene, 0, 0, -15.5),
    paddle = group(g, 0, 0.14, 0)
  cyl(g, brass, 0, 0.08, 0, 0.32, 1.78).rotation.x = pi / 2
  box(paddle, 0xa2542f, -0.42, 0.05, 0, 6.6, 0.22, 0.71, 0.103)
  box(paddle, 0xb37c43, -0.4, 0.135, 0, 6.5, 0.068, 0.67, 0.032)
  for (let j = 0; j < 4; j++) box(paddle, 0x622c16, -3.55 + j * 0.23, 0.07, 0, 0.16, 0.27, 0.8, 0.075)
  box(paddle, 0xc17838, 2.63, 0.09, 0, 2.53, 0.27, 1.95, 0.132)
  box(paddle, 0xcf9754, 2.62, 0.21, 0, 2.49, 0.07, 1.87, 0.029)
  for (const j of [-1, 0, 1]) box(paddle, 0x663520, 2.73, 0.25, j * 0.47, 1.62, 0.036, 0.18, 0.016)
  for (const x of [-2.28, 0]) {
    cyl(paddle, brass, x, 0.184, 0, 0.086, 0.054)
    box(paddle, navy, x, 0.214, 0, 0.109, 0.011, 0.012).rotation.y = 0.56
  }
  const wood = atlasTexture(0)
  for (const piece of paddle.children)
    if (piece.material.metalness < 0.01 && piece.geometry.type !== 'CylinderGeometry') {
      piece.material.map = wood
      piece.material.bumpMap = wood
      piece.material.bumpScale = 0.025
      if (piece.position.y > 0.09 && piece.position.y < 0.24) piece.material.color.set(0xffebce)
    }
  batch(paddle)
  let kick = 0
  updates.push((s) => {
    const n = s.players[1]
    if (n.flight?.kind === 'launch') kick = Math.max(0, 1 - n.flight.t * 1.9)
    else kick = 0
    paddle.rotation.z = 0.31 * kick + (!s.flags.launched && n.z < -14.5 && n.x > 1 ? -0.04 : 0.005)
  })
  for (const [x, z, r, h, coat] of [
    [-3, 3.5, 1.37, 0.55, 0x365867],
    [2.5, -5, 1.99, 2.36, 0xab6539],
  ]) {
    const pot = x > 0
    cyl(g, coat, x, 0.22 - h / 2, z, r, h, r * 0.84, 48)
    for (const j of [0, 0.19]) ring(g, pot ? steel : cream, x, 0.25 - j, z, r - j * 0.08, 0.07)
    cyl(g, pot ? navy : cream, x, 0.22, z, r - 0.045, 0.08, r - 0.045, 48)
    const water = paint(pot ? 0x618b8a : 0x7aa6ab, 0.14, 0.24)
    water.transparent = true
    water.opacity = 0.93
    cyl(g, water, x, 0.282, z, r - 0.11, 0.052, r - 0.11, 48)
    for (let j = 0; j < 8; j++) {
      const a = rand() * 6.28,
        d = 0.31 + rand() * 0.69
      ball(g, 0xa6f7ff, x + 0.78 * r * cos(a) * d, 0.314, z + 0.78 * r * sin(a) * d, 0.09, 0.017, 0.063)
    }
    if (pot) {
      for (const d of [-1, 1])
        pipe(g, navy, 0.118, [
          [x + d * 1.82, -0.27, z - 0.63],
          [x + d * 2.6, -0.13, z - 0.52],
          [x + d * 2.6, -0.13, z + 0.52],
          [x + d * 1.82, -0.27, z + 0.63],
        ])
      cyl(g, navy, x, -4.05, z, 1.94, 3.75)
      ring(g, red, x, -2.19, z, 1.86, 0.12)
      pipe(g, brass, 0.54, [
        [x, -0.82, z],
        [x, -1.4, z - 1.6],
        [1.3, -1.4, z - 3.2],
        [1.3, 0.06, z - 4.5],
      ])
      ring(g, brass, 1.3, 0.08, z - 4.5, 0.59, 0.08)
      cyl(g, navy, 1.3, 0.085, z - 4.5, 0.55, 0.045)
      spray(scene, updates, x, 0.28, z - 15.5, 1.68, 1.93)
    }
  }
  for (const d of [-1, 1]) {
    for (let j = 0; j < 5; j++)
      ball(
        g,
        j % 2 ? 0x405829 : 0x637339,
        d * (4.95 + rand() * 0.4),
        0.08,
        -0.76 + rand(),
        0.11,
        0.047,
        0.45
      ).rotation.y = rand() * pi
    for (let j = 0; j < 50; j++) {
      const x = d * (3.4 + rand() * 2.57),
        z = rand() * 9 - 1.5
      mesh(g, new T.IcosahedronGeometry(0.01 + rand() * 0.03), j % 5 === 0 ? cream : 0xa0753c, x, 0.025, z)
    }
  }
  tomato(g, 4.94, 0.52, 4, 0.59)
  tomato(g, 5.2, 0.36, 3, 0.41)
  for (const x of [-5.5, 5.55]) {
    box(g, teal, x, 0.04, 1, 0.41, 0.16, 2, 0.07)
    for (const d of [-1, 1]) box(g, brass, x, 0.125, 1 + d * 0.67, 0.28, 0.11, 0.11, 0.05)
  }
  batch(g)
}
function spray(scene, updates, x, y, z, width, h, flame = false) {
  const m = new T.MeshBasicMaterial({
    color: flame ? 0xff8312 : 0xe6fdff,
    transparent: true,
    opacity: flame ? 0.86 : 0.29,
    depthWrite: false,
  })
  const count = flame ? 10 : 15
  const bubbles = new T.InstancedMesh(new T.SphereGeometry(1, 9, 6), m, count)
  const node = new T.Object3D()
  scene.add(bubbles)
  updates.push((s, t) => {
    bubbles.visible = Math.abs(z - s.players[0].z) < 25
    if (!bubbles.visible) return
    for (let j = 0; j < count; j++) {
      const a = (j * 0.136 + t * (flame ? 1.73 : 0.53)) % 1
      const r = (flame ? 0.21 : 0.13) * sin(a * pi)
      node.position.set(
        x + sin(44 * j + t * 0.6) * width * 0.78,
        y + a * h,
        z + cos(j * 37 + t * 0.5) * width * 0.69
      )
      node.scale.set(r, r * (flame ? 2.8 : 1.23), r)
      node.updateMatrix()
      bubbles.setMatrixAt(j, node.matrix)
    }
    bubbles.instanceMatrix.needsUpdate = true
  })
}
function steamworks(scene, updates) {
  const g = group(scene, 0, 0, -32)
  for (const [x, c] of [
    [2.5, red],
    [-0.65, teal],
  ]) {
    cyl(g, navy, x, 0.07, 4.2, 1.055, 0.16)
    ring(g, steel, x, 0.16, 4.2, 1, 0.065)
    cyl(g, c, x, 0.16, 4.2, 0.89, 0.04)
    for (let i = 0; i < 3; i++) ring(g, navy, x, 0.18, 4.2, 0.2 + i * 0.23, 0.064)
    spray(scene, updates, x, 0.2, -27.8, 0.88, x > 0 ? 0.69 : 1.72, x > 0)
  }
  const wheel = group(g, 2.5, 0.62, -0.18)
  box(g, navy, 2.5, 0.23, -0.44, 1.9, 0.45, 1.38, 0.12)
  ring(wheel, red, 0, 0.33, 0, 0.74, 0.13).rotation.x = 0
  for (let i = 0; i < 3; i++) box(wheel, brass, 0, 0.33, 0, 0.147, 1.3, 0.13, 0.053).rotation.z = (pi * i) / 3
  cyl(wheel, teal, 0, 0.33, 0, 0.22, 0.61).rotation.x = pi / 2
  cyl(wheel, brass, 0, -0.26, 0.32, 0.132, 0.65).rotation.x = pi / 2
  wheel.children.forEach((o) => (o.position.y -= 0.33))
  wheel.position.y += 0.33
  batch(wheel)
  for (const z of [-0.94, 0.94])
    pipe(g, brass, 0.075, [
      [2.5, 0.11, 0],
      [2.2, 0.14, z],
      [0, 0.14, z],
      [-2.5, 0.12, z],
    ])
  const drums = []
  for (const d of [-1, 1]) {
    const x = -2.5 + d * 1.09
    box(g, teal, x, 0.85, -0.28, 0.66, 1.65, 1.83, 0.14)
    for (const y of [0.34, 1.37]) {
      cyl(g, brass, x, y, 0.63, 0.17, 0.13).rotation.x = pi / 2
      cyl(g, navy, x, y, 0.711, 0.076, 0.063).rotation.x = pi / 2
    }
    const drum = group(g, -2.5, d > 0 ? 1.39 : 0.12, -0.34)
    cyl(drum, 0xdf914c, 0, 0, 0, 0.36, 1.82).rotation.z = pi / 2
    for (let j = 0; j < 12; j++)
      box(drum, cream, 0, 0.34 * sin((pi * j) / 6), 0.34 * cos((pi * j) / 6), 1.77, 0.077, 0.07, 0.028)
    batch(drum)
    drums.push(drum)
  }
  updates.push((s, t) => {
    const p = s.players[1]
    wheel.rotation.z = p.action === 'crank' ? p.actionTime * 6.54 : 0
    drums.forEach((a, j) => (a.rotation.x = s.flags.belt ? t * (j ? 3 : -3) : 0))
  })
  batch(g)
  for (const [z, flag] of [
    [-35.5, 'dry'],
    [-47.5, 'baked'],
  ]) {
    const gate = group(scene, 0, 0, z)
    box(gate, navy, 0, 0.67, 0, 12, 1.34, 0.31, 0.1)
    for (let j = -8; j <= 8; j++) box(gate, brass, j * 0.65, 0.66, 0.17, 0.071, 1.19, 0.05).rotation.z = -0.22
    for (const d of [-1, 1]) {
      cyl(gate, teal, d * 5.65, 0.72, 0, 0.28, 1.4)
      ball(gate, red, d * 5.65, 1.52, 0, 0.26)
    }
    batch(gate)
    updates.push((s) => (gate.visible = !s.flags[flag]))
  }
}
export function createCounters(scene) {
  const updates = []
  platformsAndSteps(scene, updates)
  fixtures(scene, updates)
  boiling(scene, updates)
  steamworks(scene, updates)
  gantries(scene)
  return (s, t) => {
    for (const update of updates) update(s, t)
  }
}

// A high rack suspended above the work surface makes the scale of the
// utensils legible from both low shoulder cameras.
function gantries(scene) {
  const light = new T.MeshBasicMaterial({ color: new T.Color().setRGB(3.5, 2.44, 1.31) })

  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 96
  const ctx = canvas.getContext('2d'),
    glow = ctx.createRadialGradient(48, 48, 0, 48, 48, 48)
  glow.addColorStop(0, '#ffd89a9d')
  glow.addColorStop(0.21, '#ffb87255')
  glow.addColorStop(1, '#ff962400')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, 96, 96)
  const spriteMat = new T.SpriteMaterial({
    map: new T.CanvasTexture(canvas),
    blending: T.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  })
  for (const [index, z] of [-20.4, -40, -63.8, -93].entries()) {
    const g = group(scene, 0, 0, z)
    for (const d of [-1, 1]) {
      const x = d * 6.52
      cyl(g, navy, x, 1, 0, 0.235, 13)
      cyl(g, brass, x, 6.57, 0, 0.308, 1.62)
      for (const y of [0.5, 3, 5.8, 7.32]) {
        cyl(g, steel, x, y, 0, 0.32, 0.13)
        cyl(g, navy, x, y - 0.13, 0, 0.29, 0.09)
      }
      pipe(g, brass, 0.115, [
        [x, 4.5, 0],
        [x - 0.36 * d, 5.49, 0],
        [x - 1.8 * d, 6.7, 0],
      ])
    }
    box(g, navy, 0, 6.94, 0, 13.28, 0.75, 2.03, 0.09)
    for (const y of [6.63, 7.24]) box(g, brass, 0, y, 1.01, 13.2, 0.065, 0.048, 0.02)
    for (let j = -11; j < 12; j++) box(g, 0x171f21, j * 0.516, 6.95, 1.03, 0.42, 0.274, 0.05, 0.02)
    for (const z0 of [-1.22, 1.32]) cyl(g, brass, 0, 6.41, z0, 0.092, 13.2).rotation.z = pi * 0.5
    for (const d of [-1, 0, 1]) {
      const x = 3.57 * d
      cyl(g, navy, x, 6.33, 0, 0.42, 0.4, 0.91)
      cyl(g, brass, x, 6.11, 0, 0.917, 0.08)
      const bulb = cyl(g, cream, x, 6.026, 0, 0.82, 0.11)
      g.remove(bulb)
      bulb.material = light
      bulb.castShadow = false
      scene.add(bulb)
      bulb.position.z = z
      const halo = new T.Sprite(spriteMat)
      halo.position.set(x, 5.77, z + 0.31)
      halo.scale.set(5.3, 4.2, 1)
      scene.add(halo)
    }
    for (const d of [-1, 1]) {
      const x = d * (d > 0 ? 4.98 : 5.18),
        y = index % 2 === 0 ? 3.46 : 3.94
      const hanging = group(g, x, y, 1.32)
      hanging.rotation.y = 0.23 * d
      hanging.rotation.z = 0.14 * d
      const pan = d === (index % 2 ? 1 : -1)
      if (pan) {
        cyl(hanging, 0x9c5230, 0, 0, 0, 1.03, 0.43, 0.91, 40).rotation.x = pi * 0.5
        cyl(hanging, navy, 0, 0, 0.19, 0.92, 0.1, 0.92, 40).rotation.x = pi * 0.5
        ring(hanging, brass, 0, 0, 0.238, 0.99, 0.047).rotation.x = 0
        ring(hanging, 0x51463d, 0, 0, 0.238, 0.72, 0.029).rotation.x = 0
        box(hanging, brass, 0, 1.07, 0.02, 0.32, 0.48, 0.21, 0.08)
      } else {
        const scoop = ball(hanging, steel, 0, 0, 0, 0.59, 0.78, 0.21)
        scoop.rotation.y = 0.69
        box(hanging, steel, 0, 1, 0, 0.205, 0.79, 0.107, 0.042)
      }
      box(hanging, pan ? navy : steel, 0, 1.8, 0, 0.22, 1.57, 0.14, 0.063)
      ring(hanging, brass, 0, 2.64, 0, 0.15, 0.051).rotation.x = 0
      pipe(hanging, steel, 0.039, [
        [0, 2.54, -0.13],
        [0, 2.5, 0.1],
        [0, 2.75, 0.14],
        [d * 0.3, 6.53 - y, 0.01],
        [d * 0.34, 6.38 - y, -0.19],
      ])
      batch(hanging)
    }
    batch(g)
  }
}
