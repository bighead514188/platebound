import * as T from 'three'
import { atlasTexture } from './materials.js'
import { paddleLoad, createTransmission } from './machinery.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { platforms, surfaces } from './level.js'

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
function platformsAndSteps(scene, updates, ledges) {
  const mats = {}
  for (const p of platforms) {
    if (p.inBin || p.id === 'plates') continue
    const { id, type, x, y, z, w, d, flag } = p
    const g = group(scene, x, y, z)
    if (['press', 'cooler', 'ice1', 'ice2'].includes(id)) ledges.push({ g, p })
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
    if (type === 'bridge') {
      box(g, 0xa45e33, 0, -0.18, 0, w, 0.36, d, 0.16)
      for (let i = -2; i <= 2; i++) box(g, i % 2 ? 0xbb834b : 0xac6e36, i * 0.68, -0.02, 0, 0.65, 0.07, d, 0.03)
      for (const i of [-1, 1]) for (const j of [-1, 1]) cyl(g, brass, i * 1.34, 0.012, j * 2.62, 0.09, 0.04)
    } else if (type === 'drawer') {
      box(g, 0xc98845, 0, -0.33, 0, w, 0.66, d, 0.15)
      for (const i of [-1, 1]) box(g, 0x975334, i * (w / 2 - 0.16), 0, 0, 0.28, 0.22, d, 0.09)
    } else {
      const ice = type === 'ice',
        wood = type === 'wood'
      const h = id.startsWith('ice') ? 0.78 : 6 + y
      const recess = id === 'chop' ? 1.1 : 0
      box(g, ice ? 0x55adcb : wood ? 0x95512b : navy, 0, -h / 2 - 0.05, -recess / 2, w, h, d - recess, 0.19)
      box(g, ice ? 0xbdf8fe : wood ? 0xc2743c : steel, 0, -0.19, 0, w + 0.05, 0.36, d, 0.12)
      const top = mesh(g, new T.PlaneGeometry(w - 0.08, d - 0.08), (mats[type] ??= surface(type)), 0, 0, 0)
      top.rotation.x = -pi / 2
      top.castShadow = false
      for (const dir of [-1, 1]) {
        box(g, ice ? 0xe5ffff : wood ? brass : steel, dir * (w / 2 - 0.11), 0, 0, 0.14, 0.06, d - 0.05, 0.03)
        if (wood) box(g, 0xfec779, 0, -0.55, (dir * d) / 2, w - 0.6, 0.09, 0.04)
      }
      if (!ice) {
        for (const j of [-1, 1])
          for (const k of [-1, 1]) {
            box(g, teal, j * 2.82, -2.99, (k * d) / 2 - (k > 0 ? recess : 0), 5.37, 4.35, 0.12, 0.058)
            box(g, brass, j * 2.82, -1.42, k * (d / 2 + 0.07) - (k > 0 ? recess : 0), 1.34, 0.13, 0.18, 0.066)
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
}
function gates(scene, updates, pressEquipment) {
  for (const [parent, z, flag] of [
    [pressEquipment, -35.5, 'dry'],
    [scene, -47.5, 'baked'],
  ]) {
    const gate = group(parent, 0, flag === 'dry' ? 0 : surfaces.kiln.y, z)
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
  const ledges = []
  platformsAndSteps(scene, updates, ledges)
  boiling(scene, updates)
  const pressEquipment = group(scene, 0, surfaces.press.y, 0)
  steamworks(pressEquipment, updates)
  ledges.push({ g: pressEquipment, p: surfaces.press })
  gates(scene, updates, pressEquipment)
  gantries(scene)
  const updateScene = (s, t) => {
    for (const update of updates) update(s, t)
  }
  const hidden = []
  updateScene.sightline = (player) => {
    while (hidden.length) hidden.pop().visible = true
    if (!player) return
    for (const { g, p } of ledges) {
      if (g.visible && player.y < p.y - 0.08 && player.z < p.z - p.d / 2 + 0.03) {
        g.visible = false
        hidden.push(g)
      }
    }
  }
  return updateScene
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
    const rise = [2.7, 0.6, 3.75, 1.88][index]
    const g = group(scene, 0, rise, z)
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
      bulb.position.y += rise
      const halo = new T.Sprite(spriteMat)
      halo.position.set(x, 5.77 + rise, z + 0.31)
      halo.scale.set(5.3, 4.2, 1)
      scene.add(halo)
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
