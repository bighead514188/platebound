import * as T from 'three'
import { atlasTexture } from './materials.js'
import { paddleLoad, createTransmission } from './machinery.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { platforms, surfaces, spots } from './level.js'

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
  if (type === 'wood' || type === 'steel') {
    const wood = type === 'wood'
    const map = atlasTexture(wood ? 0 : 1)
    const m = new T.MeshStandardMaterial({
      map,
      metalness: wood ? 0.02 : 0.44,
      roughness: wood ? 0.56 : 0.39,
      bumpMap: map,
      bumpScale: wood ? 0.073 : 0.045,
    })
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
// Countertops, open frames, drawer fronts and piston lifts follow the collision
// geometry directly. The raised edges and seams carry through every camera turn.
function platformsAndSteps(scene, updates) {
  const mats = {}
  function material(type) {
    return (mats[type] ??= surface(type))
  }
  for (const p of platforms) {
    if (p.inBin || p.custom || p.id === 'plates') continue
    const { id, type, x, y, z, w, d, flag } = p
    const root = group(scene, x, y, z)
    root.userData.deck = p
    const wood = type === 'wood' || type === 'drawer' || id === 'spoon'
    const ice = type === 'ice',
      floe = id.startsWith('ice') || id.startsWith('slide')
    const bridge = type === 'bridge' && id !== 'spoon'
    const g = group(root)
    const side = wood ? 0x88401e : ice ? 0x327a92 : 0x3c494e
    const lip = wood ? 0xbc703c : ice ? 0xcdfbf8 : steel
    const trim = wood ? gold : ice ? 0x8ed3e2 : brass
    const h = 6 + y
    if (flag) {
      let level = 0,
        last = -1
      updates.push((s, t) => {
        const prev = level
        const dt = last < 0 || t < last ? 1 : Math.min(1, t - last)
        last = t
        const n = s.players[1]
        const target = s.flags[flag]
          ? 1
          : bridge && flag === 'pressure'
            ? s.pressure * 0.93
            : id === 'drawer' && n.action === 'handle'
              ? T.MathUtils.smoothstep(1.6 - n.actionTime, 0.412, 1.592)
              : 0
        level = prev + T.MathUtils.clamp(target - prev, -dt * 2.7, dt * 4.8)
        if (id === 'drawer') {
          root.position.z = z + (1 - level) * d
          root.visible = level > 0
        } else {
          root.visible = level > 0 || bridge
          root.position.y = y - (1 - level) * (bridge ? 4.7 : floe ? 2.7 : 1.75)
        }
      })
    }
    if (bridge) {
      const piston = group(scene, x, -5.9, z)
      for (const k of [-1, 1]) {
        cyl(piston, teal, 0, 1.54, k * (d / 2 - 0.59), 0.59, 3.08)
        cyl(piston, brass, 0, 3.14, k * (d / 2 - 0.59), 0.66, 0.2)
        cyl(g, steel, 0, -3.49, k * (d / 2 - 0.59), 0.42, 6.35)
        box(g, navy, k * (w / 2 - 0.14), -0.45, 0, 0.24, 0.77, d, 0.08)
        box(g, brass, k * (w / 2 - 0.14), -0.074, 0, 0.29, 0.14, d, 0.044)
        box(g, steel, 0, -0.33, k * (d / 2 - 0.59), w - 0.4, 0.34, 0.57, 0.06)
      }
      for (let i = -5; i <= 5; i++) {
        const t = (i * d) / 11
        box(g, i % 2 ? 0x748587 : steel, 0, -0.105, t, w - 0.49, 0.21, d / 11 - 0.032, 0.053)
        for (const k of [-1, 1]) cyl(g, navy, k * (w / 2 - 0.42), 0.003, t, 0.056, 0.025, 0.056, 6)
      }
      batch(piston)
      batch(g)
      continue
    }
    box(g, lip, 0, -0.192, 0, w, 0.36, d, 0.121)
    const top = mesh(g, new T.PlaneGeometry(w - 0.12, d - 0.12), material(wood ? 'wood' : type), 0, 0, 0)
    top.rotation.x = -pi / 2
    top.castShadow = false
    if (wood) {
      // Juice channels milled into the boards. Crumbs collect just inside.
      for (const k of [-1, 1]) {
        box(g, side, k * (w / 2 - 0.23), 0.001, 0, 0.036, 0.011, d - 0.47)
        box(g, side, 0, 0.001, k * (d / 2 - 0.24), w - 0.43, 0.011, 0.036)
        box(g, 0xd79755, 0, -0.26, k * (d / 2 - 0.005), w - 0.5, 0.075, 0.03, 0.013)
        for (let j = -1; j < 2; j++) {
          const u = j * (w * 0.36)
          cyl(g, trim, u, -0.155, k * d * 0.5, 0.054, 0.036, 0.054, 10).rotation.x = pi / 2
        }
      }
      for (let j = 0; j < w * 4; j++) {
        const a = rand() > 0.5 ? 1 : -1
        mesh(
          g,
          new T.IcosahedronGeometry(0.008 + 0.031 * rand()),
          rand() > 0.4 ? cream : 0xca8041,
          (rand() - 0.5) * (w - 0.68),
          0.026,
          a * (d * 0.5 - 0.26 - 0.13 * rand())
        )
      }
    } else {
      for (const k of [-1, 1]) {
        box(g, lip, k * (w / 2 - 0.069), -0.011, 0, 0.139, 0.092, d - 0.12, 0.035)
        box(g, side, 0, -0.21, k * (d / 2 - 0.003), w - 0.34, 0.075, 0.027)
        for (const j of [-1, 1]) {
          cyl(g, navy, k * (w / 2 - 0.18), 0.012, j * (d / 2 - 0.18), 0.059, 0.024, 0.059, 6)
        }
      }
    }
    // Outboard latches and countersunk handle recesses give a sense
    // of scale to the longer pieces of brushed steel.
    if (!wood && !ice && type !== 'oven') {
      for (const k of [-1, 1]) {
        const x = k * (w * 0.5 - 0.4)
        box(g, 0x2a373e, x, 0.012, 0, 0.23, 0.033, Math.min(1.77, d * 0.46), 0.015)
        box(g, brass, x, 0.035, 0, 0.105, 0.048, Math.min(1.53, d * 0.41), 0.018)
        for (const j of [-1, 1]) {
          cyl(g, steel, x, 0.053, j * Math.min(0.716, d * 0.18), 0.092, 0.067, 0.104, 8)
        }
      }
    }
    if (floe) {
      box(g, 0x619baf, 0, -0.46, 0, w - 0.15, 0.48, d - 0.13, 0.17)
      for (const k of [-1, 1])
        for (let i = 0; i < 10; i++) {
          const len = 0.17 + rand() * 0.58
          cyl(g, 0xabebff, (i - 4.5) * 0.366, -0.54 - len * 0.44, k * (d * 0.5 - 0.24), 0.11, len, 0.013, 6)
        }
    } else if (id === 'spoon' || id === 'drawer') {
      for (const k of [-1, 1]) {
        box(g, side, k * (w / 2 - 0.16), -0.245, 0, 0.245, 0.52, d, 0.072)
        box(g, brass, k * (w / 2 - 0.16), 0.005, 0, 0.21, 0.042, d - 0.19, 0.016)
        box(g, side, 0, -0.32, k * (d / 2 - 0.13), w, 0.51, 0.18, 0.052)
      }
    } else {
      const open = [
        'carver',
        'shelf',
        'clamp',
        'pull',
        'westBank',
        'eastBank',
        'mill',
        'stove',
        'simmer',
      ].includes(id)
      const foot = d / 2 - (id === 'chop' ? 1.26 : 0.38)
      for (const k of [-1, 1]) {
        box(g, side, 0, -0.56, k * (foot + 0.14), w - 0.37, 0.48, 0.26, 0.058)
        for (const j of [-1, 1]) {
          const u = j * (w / 2 - 0.38)
          cyl(g, open ? teal : navy, u, -h / 2, k * foot, 0.17, h - 0.23, 0.21, 12)
          for (const v of [-h + 0.32, -1]) cyl(g, brass, u, v, k * foot, 0.234, 0.17, 0.234, 12)
        }
        if (open) {
          box(g, navy, 0, -h + 0.89, k * foot, w - 0.58, 0.2, 0.22)
          box(g, side, 0, -h * 0.49, k * foot, 0.166, Math.hypot(w - 0.78, h - 1.98), 0.152).rotation.z =
            Math.atan2(w - 0.78, h - 1.98)
        }
      }
      if (open) {
        box(g, steel, 0, -h + 0.79, 0, w - 0.43, 0.21, 2 * foot, 0.054)
        for (let i = 0; i < 4; i++) cyl(g, 0xc4b897, 0.26, -h + 0.94 + i * 0.135, 0.31, 1.19, 0.15, 1.03, 16)
      } else {
        const n = Math.ceil(w / 4.5)
        const ww = (w - 0.72) / n
        box(g, navy, 0, -h / 2, 0, w - 0.39, h - 0.78, 2 * foot + 0.17, 0.132)
        for (const k of [-1, 1]) {
          const face = k * (foot + 0.18)
          for (let i = 0; i < n; i++) {
            const u = (i - (n - 1) / 2) * ww
            for (let j = 0; j < 2; j++) {
              const hh = j ? h - 2.58 : 1.04
              const yy = j ? -1.99 - hh / 2 : -1.4
              box(g, ice ? 0x3b747e : wood ? 0x335650 : 0x4a595b, u, yy, face, ww - 0.069, hh, 0.133, 0.056)
              box(g, trim, u, j ? -2.45 : -1.36, face + k * 0.155, ww * 0.45, 0.105, 0.158, 0.034)
            }
          }
        }
      }
    }
    batch(g)
  }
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
  let angle = 0,
    previous = 0
  updates.push((s, t) => {
    const { tilt, kick } = paddleLoad(s, t)
    const dt = T.MathUtils.clamp(t - previous, 0, 0.2)
    angle += (tilt - angle) * (1 - Math.exp(-18 * dt))
    previous = t
    paddle.rotation.z = angle + kick
  })
  for (const [x, z, r, h, coat] of [
    [-3, 3.5, 1.37, 0.55, 0x365867],
    [2.5, -5, 1.99, 2.36, 0xab6539],
  ]) {
    const pot = x > 0
    if (pot) cyl(g, coat, x, 0.22 - h / 2, z, r, h, r * 0.84, 48)
    else {
      const rows = [
        [0.77, 0.001],
        [1.02, 0.022],
        [1.28, 0.148],
        [1.37, 0.28],
        [1.33, 0.31],
        [1.23, 0.235],
        [0.96, 0.088],
        [0.01, 0.065],
      ]
      mesh(
        g,
        new T.LatheGeometry(
          rows.map(([x, y]) => new T.Vector2(x, y)),
          52
        ),
        0xf3ecdc,
        x,
        0,
        z
      )
      ring(g, teal, x, 0.134, z, 1.02, 0.029)
      ring(g, 0x103b54, x, 0.202, z, 1.154, 0.018)
    }
    for (const j of [0, 0.19]) ring(g, pot ? steel : cream, x, 0.25 - j, z, r - j * 0.08, 0.07)
    if (pot) cyl(g, navy, x, 0.22, z, r - 0.045, 0.08, r - 0.045, 48)
    const water = paint(pot ? 0x618b8a : 0x7aa6ab, 0.14, 0.24)
    water.transparent = true
    water.opacity = 0.93
    const liquid = group(g)
    if (!pot) {
      let fill = 0,
        prev = -1
      updates.push((s, t) => {
        fill = s.flags.water ? Math.min(1, fill + Math.max(0, t - prev) * 1.68) : 0
        prev = t
        liquid.visible = !!fill
        liquid.position.y = -0.16 * (1 - fill)
      })
    }
    cyl(liquid, water, x, 0.282, z, r - 0.11, 0.052, r - 0.11, 48)
    for (let j = 0; j < 8; j++) {
      const a = rand() * 6.28,
        d = 0.31 + rand() * 0.69
      ball(liquid, 0xa6f7ff, x + 0.78 * r * cos(a) * d, 0.314, z + 0.78 * r * sin(a) * d, 0.09, 0.017, 0.063)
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
        [1.3, surfaces.press.y + 0.06, z - 4.5],
      ])
      ring(g, brass, 1.3, surfaces.press.y + 0.08, z - 4.5, 0.59, 0.08)
      cyl(g, navy, 1.3, surfaces.press.y + 0.085, z - 4.5, 0.55, 0.045)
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
  updates.push(createTransmission(scene))
  const g = group(scene, 0, 0, spots.crank.z)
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
}
function gates(scene, updates) {
  for (const [x, y, flag] of [
    [9, surfaces.mill.y, 'dry'],
    [22, surfaces.kiln.y, 'baked'],
  ]) {
    const gate = group(scene, x, y, surfaces.kiln.z)
    gate.rotation.y = -pi / 2
    const w = flag === 'dry' ? 6 : 6.18
    box(gate, teal, 0, 0.68, 0, w, 1.45, 0.24, 0.084)
    for (const v of [0.09, 1.35]) box(gate, brass, 0, v, 0, w + 0.12, 0.1, 0.31, 0.046)
    for (let j = -7; j <= 7; j++) box(gate, navy, j * 0.359, 0.69, 0.12, 0.196, 1.12, 0.073).rotation.z = -0.19
    for (const k of [-1, 1]) {
      cyl(gate, navy, k * (w / 2 - 0.08), 0.74, 0, 0.19, 1.62)
      ball(gate, red, k * (w / 2 - 0.08), 1.6, 0, 0.19)
    }
    batch(gate)
    updates.push((s) => {
      gate.visible = !s.flags[flag]
    })
  }
}
export function createCounters(scene) {
  const updates = []
  platformsAndSteps(scene, updates)
  boiling(scene, updates)
  steamworks(group(scene, spots.crank.x - 2.5, spots.crank.y, 0), updates)
  gates(scene, updates)
  gantries(scene)
  return (s, t) => {
    for (const fn of updates) fn(s, t)
  }
}
export { group, mesh, box, cyl, pipe, ring, ball, paint, batch, red, navy, teal, cream, gold, steel, brass }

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
  for (const [index, z] of [-20.4].entries()) {
    const rise = 2.7
    const g = group(scene, 0, rise, z)
    g.userData.overhead = true
    g.userData.rack = true
    const lighting = group(g)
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
      lighting.add(bulb)
      const halo = new T.Sprite(spriteMat)
      halo.position.set(x, 5.77, 0.31)
      halo.scale.set(5.3, 4.2, 1)
      lighting.add(halo)
    }
    for (const d of [-1, 1]) {
      const x = d * (d > 0 ? 6.03 : 6.21),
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
