import * as T from 'three'
import { atlasTexture } from './materials.js'
import { binRadius } from './level.js'

const { PI, cos, sin } = Math
const V = (...p) => new T.Vector3(...p)
const up = V(0, 1, 0)
const iron = 0x283332,
  red = 0x982b1e,
  bottle = 0x31524b,
  stone = 0x968570,
  linen = 0xf3dcb4
const oak = 0x996732,
  cedar = 0x532b17,
  brass = 0xd7a05c,
  copper = 0xbd6536,
  steel = 0x93a3a1
const light = 0xffeac3,
  fire = 0xff9435,
  frost = 0xabdadc

function group(parent, x = 0, y = 0, z = 0, yaw = 0) {
  const o = new T.Group()
  o.position.set(x, y, z)
  o.rotation.y = yaw
  parent.add(o)
  return o
}

function finish() {
  const map = typeof document === 'undefined' ? null : atlasTexture(1)
  const mat = new T.MeshStandardMaterial({ vertexColors: true, map, roughness: 0.61 })
  if (!map) return mat
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'attribute vec3 patina; varying vec3 vPatina;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
      vPatina=patina;`
      )
    shader.fragmentShader =
      'varying vec3 vPatina;\n' +
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
      vec3 wear=texture2D(map,vMapUv).rgb;
      if(vPatina.z<.5) diffuseColor.rgb *= 1.72*texture2D(map,vMapUv-vec2(.5,0.)).rgb;
      else if(vPatina.z<1.5) diffuseColor.rgb *= clamp(3.83*wear,.36,1.38);
      else if(vPatina.z<2.5) diffuseColor.rgb *= .42+texture2D(map,vMapUv-vec2(.5)).rgb*2.94;
    `
        )
        .replace(
          '#include <roughnessmap_fragment>',
          'float roughnessFactor=clamp(vPatina.y+.24*(wear.r-.27),.12,.96);'
        )
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vPatina.x;')
        .replace(
          '#include <emissivemap_fragment>',
          'if(vPatina.z>2.5) totalEmissiveRadiance=diffuseColor.rgb*(vPatina.z-3.);'
        )
  }
  return mat
}
const ceramic = new T.PlaneGeometry(1, 1)
const cube = new T.BoxGeometry(),
  pole = new T.CylinderGeometry(0.5, 0.5, 1, 10)
const head = new T.SphereGeometry(1, 14, 8),
  crop = new T.SphereGeometry(1, 8, 5)
const key = new Map([
  [oak, [0.015, 0.66, 0, 1]],
  [cedar, [0.018, 0.6, 0, 0.42]],
  [iron, [0.46, 0.45, 1, 1]],
  [steel, [0.65, 0.39, 1, 1]],
  [brass, [0.62, 0.33, 1, 1]],
  [copper, [0.61, 0.36, 1, 1]],
  [bottle, [0.28, 0.49, 2, 1]],
  [red, [0.18, 0.58, 2, 1]],
  [light, [0, 0.63, 5.5, 1]],
  [fire, [0.06, 0.39, 5, 1]],
  [frost, [0, 0.53, 4.12, 1]],
])
// One draw for each architectural bay. Keep texture and metal response even
// when the same beam contains enamel, brass collars and a lit bulb.
function workshop(parent, mat) {
  const pos = [],
    norm = [],
    rgb = [],
    uv = [],
    patina = [],
    idx = []
  const v = V(),
    q = new T.Quaternion(),
    e = new T.Euler(),
    color = new T.Color()
  function add(geo, c, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0, axis = null) {
    if (axis) q.setFromUnitVectors(up, axis)
    else q.setFromEuler(e.set(rx, ry, rz))
    const [metal, rough, tile, lift] = key.get(c) || [0.04, 0.69, 1, 1]
    color.setHex(c)
    const { position: p, normal: n, uv: t } = geo.attributes
    const start = pos.length / 3
    for (let i = 0; i < p.count; i++) {
      v.set(p.getX(i) * w, p.getY(i) * h, p.getZ(i) * d).applyQuaternion(q)
      pos.push(x + v.x, y + v.y, z + v.z)
      v.set(n.getX(i) / w, n.getY(i) / h, n.getZ(i) / d)
        .normalize()
        .applyQuaternion(q)
      norm.push(v.x, v.y, v.z)
      const shade = tile > 2 ? 1 : (0.82 + 0.18 * v.y) * lift
      if (tile === 0) rgb.push(shade, shade, shade)
      else rgb.push(color.r * shade, color.g * shade, color.b * shade)
      uv.push(t.getX(i), t.getY(i))
      patina.push(metal, rough, tile)
    }
    if (geo.index) for (const i of geo.index.array) idx.push(start + i)
    else for (let j = 0; j < p.count; j++) idx.push(start + j)
  }
  function span(shape, c, w, a, b) {
    const delta = V(...b).sub(V(...a))
    const p = V(...a).lerp(V(...b), 0.5)
    add(shape, c, p.x, p.y, p.z, w, delta.length(), w, 0, 0, 0, delta.normalize())
  }
  return {
    box: add.bind(null, cube),
    panel: add.bind(null, ceramic),
    ball: add.bind(null, head),
    fruit: add.bind(null, crop),
    line: (c, w, a, b) => span(cube, c, w, a, b),
    rod: (c, w, a, b) => span(pole, c, w, a, b),
    rim: (c, x, y, z, r, w, rx = 0) => add(new T.TorusGeometry(r, w, 6, 36), c, x, y, z, 1, 1, 1, rx),
    arc: (c, x, y, z, r, w) => add(new T.TorusGeometry(r, w, 6, 24, PI), c, x, y, z, 1, 1, 1),
    disk: (c, x, y, z, r, d) => add(new T.CylinderGeometry(r, r, d, 36), c, x, y, z, 1, 1, 1, PI / 2),
    shade: (c, x, y, z, r, h) => add(new T.CylinderGeometry(r * 0.36, r, h, 18), c, x, y, z, 1, 1, 1),
    finish() {
      const geo = new T.BufferGeometry()
      for (const [name, a, size] of [
        ['position', pos, 3],
        ['normal', norm, 3],
        ['color', rgb, 3],
        ['uv', uv, 2],
        ['patina', patina, 3],
      ])
        geo.setAttribute(name, new T.Float32BufferAttribute(a, size))
      geo.setIndex(idx)
      const o = new T.Mesh(geo, mat)
      parent.add(o)
      return o
    },
  }
}

function paint(width, height, draw) {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  let seed = 7129
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const c = canvas.getContext('2d')
  draw(c, rand)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  map.wrapS = map.wrapT = T.RepeatWrapping
  return map
}
function floor(scene) {
  // Cut a true circular hole for the bin. The ceramic octagons are one
  // repeated, relief-mapped slab instead of thousands of independent tiles.
  const tiles = paint(1024, 1024, (c, rand) => {
    c.fillStyle = '#54524a'
    c.fillRect(0, 0, 1024, 1024)
    for (let i = -1; i <= 8; i++)
      for (let j = -1; j <= 8; j++) {
        c.save()
        c.translate(i * 128, j * 128)
        c.fillStyle = '#264343'
        c.beginPath()
        c.moveTo(0, -21)
        c.lineTo(21, 0)
        c.lineTo(0, 21)
        c.lineTo(-21, 0)
        c.fill()
        c.fillStyle = '#b58b52'
        c.fillRect(-4, -4, 8, 8)
        c.beginPath()
        for (const [x, y] of [
          [24, 2],
          [104, 2],
          [126, 24],
          [126, 104],
          [104, 126],
          [24, 126],
          [2, 104],
          [2, 24],
        ])
          c.lineTo(x, y)
        c.closePath()
        c.fillStyle = ['#a39880', '#aba38e', '#b6a78d', '#bcb29a'][Math.floor(rand() * 4)]
        c.fill()
        c.strokeStyle = '#735a4075'
        c.lineWidth = 2
        c.stroke()
        c.strokeStyle = '#ffffdf55'
        c.translate(1.2, 1.4)
        c.stroke()
        for (let n = 0; n < 40; n++) {
          c.fillStyle = n % 3 ? '#433f2016' : '#ffffdb33'
          c.fillRect(rand() * 128, rand() * 128, rand() * 12, rand() * 1.6)
        }
        c.restore()
      }
    for (let i = 0; i < 88; i++) {
      const x = rand() * 1024,
        y = rand() * 1024
      const stain = c.createRadialGradient(x, y, 0, x, y, 30 + rand() * 71)
      stain.addColorStop(0, '#2c201425')
      stain.addColorStop(1, '#2c201400')
      c.fillStyle = stain
      c.fillRect(x - 104, y - 104, 208, 208)
    }
  })
  const outline = new T.Shape()
  outline.moveTo(-23, -77)
  outline.lineTo(55, -77)
  outline.lineTo(55, 65)
  outline.lineTo(-23, 65)
  outline.closePath()
  const cut = new T.Path()
  cut.absarc(0, 0, binRadius - 0.04, 0, 2 * PI, true)
  outline.holes.push(cut)
  const geo = new T.ShapeGeometry(outline, 52)
  const { uv, position } = geo.attributes
  for (let i = 0; i < uv.count; i++) uv.setXY(i, position.getX(i) / 16, position.getY(i) / 16)
  geo.rotateX(-PI / 2)
  const slab = new T.Mesh(
    geo,
    new T.MeshStandardMaterial({
      color: 0x8f9391,
      map: tiles,
      bumpMap: tiles,
      bumpScale: 0.014,
      roughness: 0.42,
      metalness: 0.12,
    })
  )
  slab.position.y = -6
  slab.receiveShadow = true
  scene.add(slab)
}

function skyline() {
  const map = paint(1024, 1280, (c, rand) => {
    // Late afternoon over the slate roofs. Varying layers of dormers,
    // chimneys, cypresses and street lamps are visible between the mullions.
    const sky = c.createLinearGradient(0, 0, 0, 1184)
    for (const [p, color] of [
      [0, '#8eaabb'],
      [0.38, '#f3d5ac'],
      [0.59, '#ffe6ab'],
      [1, '#986953'],
    ])
      sky.addColorStop(p, color)
    c.fillStyle = sky
    c.fillRect(0, 0, 1024, 1280)
    const glow = c.createRadialGradient(343, 463, 36, 343, 463, 370)
    glow.addColorStop(0, '#fffee3')
    glow.addColorStop(1, '#feda9800')
    c.fillStyle = glow
    c.fillRect(0, 0, 1024, 915)
    for (let j = 0; j < 3; j++) {
      const base = 820 + 175 * j
      const wall = ['#c29876', '#98705c', '#684a3d'][j],
        roof = ['#b2896c', '#7b5952', '#453c3b'][j]
      for (let x = -12; x < 1024; ) {
        const w = 88 + rand() * 118,
          y = base - rand() * 171
        c.fillStyle = wall
        c.fillRect(x, y, w, 1280 - y)
        c.fillStyle = roof
        c.beginPath()
        c.moveTo(x - 3, y + 4)
        c.lineTo(x + 17, y - 62)
        c.lineTo(x + w - 22, y - 62)
        c.lineTo(x + w + 3, y + 4)
        c.fill()
        c.fillRect(x + w * 0.57, y - 92, w * 0.085, 44)
        c.fillRect(x + w * 0.55, y - 95, w * 0.125, 8)
        for (let i = 0; i < 3; i++) {
          const u = x + (w * (i + 0.5)) / 3
          c.fillStyle = wall
          c.fillRect(u - 12, y - 42, 24, 37)
          c.fillStyle = roof
          c.fillRect(u - 7, y - 33, 14, 21)
          for (let k = 0; k < 4; k++) {
            c.fillStyle = rand() < 0.19 ? '#ffd591' : roof
            c.fillRect(u - 9, y + 22 + k * 61, 18, 34)
          }
        }
        x += w
      }
    }
    c.fillStyle = '#494039'
    for (let j = 0; j < 7; j++) {
      const x = rand() * 1024,
        y = 878 + rand() * 227
      c.fillRect(x - 4, y, 8, 1200 - y)
      c.beginPath()
      c.ellipse(x, y, 18 + rand() * 38, 125, 0, 0, PI * 2)
      c.fill()
    }
    for (let i = 0; i < 12; i++) {
      const x = 620 + rand() * 257,
        y = 244 + rand() * 159
      c.beginPath()
      c.moveTo(x - 15, y - 4)
      c.quadraticCurveTo(x - 4, y - 5, x, y + 5)
      c.quadraticCurveTo(x + 5, y - 5, x + 16, y - 8)
      c.strokeStyle = '#725142a8'
      c.lineWidth = 2 + rand() * 2
      c.stroke()
    }
    for (let i = 0; i < 1700; i++) {
      c.fillStyle = i % 2 ? '#ffffff0b' : '#6644210d'
      c.fillRect(rand() * 1024, rand() * 1280, rand() * 3, rand() * 177)
    }
  })
  return new T.MeshBasicMaterial({ map, color: new T.Color().setRGB(2.14, 1.89, 1.78) })
}

function archedWindow(parent, b, sky, x, flipped) {
  const r = 4.83,
    spring = 8.68,
    base = 0.28
  const shape = new T.Shape()
  shape.moveTo(-r, base)
  shape.lineTo(r, base)
  shape.lineTo(r, spring)
  shape.absarc(0, spring, r, 0, PI)
  shape.closePath()
  const pane = new T.ShapeGeometry(shape, 28)
  const { uv, position } = pane.attributes
  for (let i = 0; i < uv.count; i++)
    uv.setXY(i, 0.5 + ((flipped ? -1 : 1) * position.getX(i)) / (r * 2), position.getY(i) / (r + spring))
  const city = new T.Mesh(pane, sky)
  city.position.set(x, 0, 0.254)
  parent.add(city)
  b.arc(iron, x, spring, 0.34, r + 0.09, 0.25)
  b.arc(brass, x, spring, 0.49, r + 0.27, 0.06)
  b.arc(iron, x, spring, 0.34, r * 0.47, 0.098)
  for (let i = 1; i < 8; i++) {
    const a = (i * PI) / 8
    b.line(
      iron,
      0.102,
      [x + 0.46 * r * cos(a), spring + 0.46 * r * sin(a), 0.37],
      [x + r * cos(a), spring + r * sin(a), 0.37]
    )
  }
  for (const s of [-1, 1]) {
    b.box(iron, x + s * r, 4.52, 0.36, 0.38, 8.66, 0.41)
    b.box(brass, x + s * r, 4.52, 0.61, 0.05, 8.66, 0.061)
  }
  for (let j = -2; j <= 2; j++) b.box(iron, x + (j * r) / 3, 4.5, 0.32, 0.088, 8.37, 0.14)
  for (let j = 0; j <= 4; j++) b.box(iron, x, 0.35 + j * 2.08, 0.35, r * 2.03, j === 4 ? 0.22 : 0.122, 0.19)
  b.box(oak, x, 0.12, 0.49, 10.52, 0.369, 1.14)
}

// Each section faces into the kitchen in local +Z. The upper gallery breaks
// up the sightline across both courts while leaving the play surfaces open.
function facade(root, mat, sky, x, z, yaw, n, windows, accent) {
  const wall = group(root, x, 0, z, yaw)
  const b = workshop(wall, mat)
  const pitch = 13
  for (let j = 0; j < n; j++) {
    const u = (j - (n - 1) / 2) * pitch
    b.box(bottle, u, -3, 0.02, pitch, 6, 0.71)
    b.box(j % 3 === 0 ? 0x935b40 : 0xcbb18a, u, 7, -0.23, pitch, 14, 0.67)
    b.box(bottle, u, 16.3, -0.27, pitch, 4.62, 0.63)
    b.box(cedar, u, 14.02, 0.31, pitch, 0.47, 1.25)
    b.box(brass, u, 13.83, 0.72, pitch, 0.101, 0.131)
    if (windows.includes(j)) archedWindow(wall, b, sky, u, j % 2 === 1)
    else {
      // Staggered ceramic courses and a decorative stripe below the gallery.
      for (let row = 0; row < 8; row++) {
        for (let k = 0; k < 7; k++) {
          const w = k === 0 || k === 6 ? 1.04 : 2.15
          const dx = k === 0 ? -5.88 : k === 6 ? 5.88 : (k - 3) * 2.15
          b.panel(
            row === 6 ? accent : [0xbda989, 0xb3a284, 0xd8c8ac][(j * 8 + k + row * 5) % 3],
            u + dx,
            row * 1.09 + 0.542,
            0.155,
            w - 0.045,
            1.056,
            0.155
          )
        }
      }
      b.box(cedar, u, 8.72, 0.39, pitch, 0.73, 2.4)
      b.box(brass, u, 8.858, 1.56, pitch, 0.098, 0.14)
      for (let h = 0; h <= 16; h++) b.box(iron, u + (h - 8) * 0.79, 9.88, 1.41, 0.083, 1.86, 0.089)
      b.box(copper, u, 10.78, 1.41, pitch, 0.162, 0.143)
      for (const d of [-1, 1]) {
        b.line(iron, 0.24, [u + 4 * d, 7.15, 0.3], [u + 4 * d, 8.37, 1.47])
        b.box(accent, u + d * 2.81, 11.15, 0.163, 5.13, 4.42, 0.24)
        for (let k = 0; k < 13; k++)
          b.panel(iron, u + d * 2.81, 9.42 + 0.274 * k, 0.328, 4.59, 0.111, 0.19, -0.27)
      }
    }
    b.box(accent, u, 15.85, 0.13, 11.59, 2.68, 0.138)
    for (let k = -3; k <= 3; k++) b.box(iron, u + k * 1.655, 15.85, 0.28, 0.104, 2.8, 0.12)
    b.box(cedar, u, 17.44, 0.15, pitch, 0.42, 0.76)
  }
  for (let j = 0; j <= n; j++) {
    const u = (j - n / 2) * pitch
    b.box(iron, u, 5.9, 0.55, 0.56, 24, 0.592)
    b.box(steel, u, 5.84, 0.871, 0.092, 23.74, 0.048)
    for (const y of [-0.19, 8.71, 13.96, 17.56]) {
      b.box(brass, u, y, 0.56, 0.776, 0.188, 0.779)
      b.box(iron, u, y + 0.228, 0.56, 0.927, 0.236, 1.21)
    }
  }
  b.finish()
}

function vault(root, mat) {
  const roof = group(root)
  roof.userData.overhead = true
  const b = workshop(roof, mat)
  // Paired glass barrel vaults. Riveted iron ribs meet down the centre.
  for (const x of [-3.5, 35.5]) {
    const arch = (a) => [x - 19.5 * cos(a), 17.61 + 6.45 * sin(a)]
    for (let i = 0; i < 14; i++) {
      const [u, v] = arch((i * PI) / 14),
        [w, h] = arch(((i + 1) * PI) / 14)
      const tilt = Math.atan2(h - v, w - u)
      const width = Math.hypot(w - u, h - v)
      b.box(
        i === 0 || i === 13 ? bottle : i % 3 === 0 ? frost : 0xb3b49f,
        (u + w) / 2,
        (v + h) / 2 + 0.13,
        6,
        width + 0.05,
        0.22,
        142,
        0,
        0,
        tilt
      )
      b.box(iron, u, v - 0.13, 6, 0.183, 0.361, 142)
      for (let k = -5; k <= 5; k++) {
        const z = 6 + k * 13
        b.line(iron, 0.315, [u, v - 0.16, z], [w, h - 0.16, z])
        b.line(brass, 0.065, [u, v - 0.388, z + 0.13], [w, h - 0.388, z + 0.13])
      }
    }
    for (let k = -5; k <= 5; k++) {
      const z = 6 + k * 13
      b.box(iron, x, 16.26, z, 39.2, 0.48, 0.48)
      b.box(steel, x, 16.5, z, 39.2, 0.082, 0.661)
      for (let n = 0; n <= 12; n++) {
        const u = x - 19.5 + n * 3.25
        const top = 17.41 + Math.sqrt(1 - ((x - u) / 19.5) ** 2) * 6.28
        b.line(iron, 0.14, [u, 16.47, z], [u, top, z])
        if (n !== 12)
          b.line(bottle, 0.163, [u + (n % 2) * 3.25, 16.46, z], [u + (1 - (n % 2)) * 3.25, top - 0.24, z])
      }
    }
  }
  b.box(cedar, 16, 16.15, 6, 1.04, 1.48, 142)
  for (const x of [15.35, 16.65]) b.rod(copper, 0.238, [x, 15.43, -65], [x, 15.43, 77])
  b.finish()
}

// The end of the east court opens to a gold-lit dining room. Layered
// curtains, columns and shaded lamps leave the diner's silhouette readable.
function pass(root, mat) {
  const wall = group(root, 32, 0, 75, PI)
  const b = workshop(wall, mat)
  b.box(cedar, 0, 4.53, -0.017, 23.1, 12.59, 0.64)
  b.box(fire, 0, 4.61, 0.371, 21.58, 10.42, 0.112)
  diningRoom(wall)
  for (let k = -3; k <= 3; k++) {
    const x = k * 3.03
    b.box(cedar, x - 1.52, 4.677, 0.65, 0.162, 9.31, 0.242)
    b.box(brass, x - 1.365, 4.677, 0.731, 0.058, 9.31, 0.166)
    b.arc(cedar, x, 7.29, 0.702, 1.459, 0.118)
    b.rod(brass, 0.082, [x, 9.7, 1.77], [x, 8.17, 1.77])
    b.shade(copper, x, 8.07, 1.77, 0.671, 0.709)
    b.ball(light, x, 7.73, 1.77, 0.541, 0.173, 0.541)
    b.box(iron, x, 4.92, 0.531, 2.96, 0.091, 0.138)
    b.box(brass, x, 7.3, 0.622, 2.96, 0.111, 0.141)
  }
  for (const s of [-1, 1]) {
    b.box(bottle, s * 11.39, 2.67, 0.21, 1.35, 17.31, 1.84)
    b.box(brass, s * 10.74, 4.91, 1.114, 0.177, 10.89, 0.24)
    for (let j = 0; j < 8; j++)
      b.ball(
        j % 2 ? red : 0x712617,
        s * (10.43 - 0.265 * j),
        8.31 + j * 0.23,
        0.79,
        0.284,
        2.63,
        0.32,
        0.02,
        0,
        s * 0.34
      )
    for (const y of [0, 2.31, 9.58]) b.box(brass, s * 11.42, y, 0.47, 1.62, 0.321, 2.15)
    for (let j = 0; j < 3; j++) {
      const x = s * (7.98 + j * 0.834)
      b.rod(0x3d392a, 0.436, [x, 0, 0.97], [x, 1.33, 0.97])
      b.rod(0x3d392a, 0.216, [x, 1.22, 0.97], [x, 1.93, 0.97])
      b.rod(linen, 0.45, [x, 0.51, 0.97], [x, 0.978, 0.97])
      b.rod(brass, 0.247, [x, 1.78, 0.97], [x, 1.979, 0.97])
    }
  }
  b.box(oak, 0, -0.31, 0.9, 23.69, 0.572, 2.06)
  b.box(bottle, 0, -3.3, 0, 22.4, 5.63, 1.77)
  b.box(cedar, 0, 10.36, 1.123, 24.8, 0.86, 3.75)
  b.box(brass, 0, 9.906, 2.8, 24.9, 0.107, 0.511)
  b.box(bottle, 0, 11.07, 1.154, 23.57, 0.748, 2.947)
  b.finish()
}

function baker(root, mat) {
  // Striped canvas over the north bakery; every scallop is modelled so
  // the silhouette survives fog and a steep bird's-eye view.
  const facade = group(root, 29, 0, -61.95)
  const b = workshop(facade, mat)
  b.box(cedar, 0, 2.41, 0, 22.89, 16.75, 0.59)
  b.box(bottle, 0, 4.51, 0.267, 22.31, 11.83, 0.191)
  for (const x of [-6.85, 0, 6.85]) {
    b.box(iron, x, 2.6, 0.46, 6.43, 7.12, 0.68)
    for (let j = 0; j < 4; j++) {
      const y = 0.57 + j * 1.51
      b.box(oak, x, y, 0.87, 6.17, 0.188, 1.55)
      for (let k = -2; k <= 2; k++) {
        const dx = x + k * 1.142
        b.fruit(j % 2 === 1 ? 0xd2873a : 0xa75b23, dx, y + 0.497, 1.09, 0.513, 0.412, 0.638)
        for (const d of [-1, 1])
          b.fruit(0xffcd77, dx + d * 0.156, y + 0.724, 1.522, 0.048, 0.218, 0.097, 0.012, 0.166, -0.44)
      }
      b.line(brass, 0.067, [x - 2.85, y + 0.34, 1.654], [x + 2.85, y + 0.34, 1.654])
    }
    b.box(light, x, 6.108, 0.89, 6.03, 0.139, 1.37)
  }
  for (let i = -11; i <= 11; i++) {
    const c = i % 2 ? linen : red
    b.box(c, i, 9, 2.38, 1.01, 0.136, 5.52, 0.441)
    b.box(c, i, 7.47, 4.862, 1.013, 0.718, 0.094)
    b.fruit(c, i, 7.14, 4.861, 0.5, 0.34, 0.061)
  }
  for (const s of [-1, 1]) {
    b.line(brass, 0.114, [s * 10.631, 5.61, 0.4], [s * 10.631, 7.897, 4.88])
    b.rod(copper, 0.24, [s * 11.282, -6, 0.381], [s * 11.282, 11, 0.381])
  }
  b.finish()
}

function fan(parent, mat, x, y, z) {
  const room = group(parent, x, y, z, -PI / 2)
  const rim = workshop(room, mat)
  rim.box(bottle, 0, 0, 0, 8.28, 8.28, 0.638)
  rim.disk(iron, 0, 0, 0.231, 3.667, 0.232)
  rim.rim(steel, 0, 0, 0.539, 3.557, 0.221)
  for (const r of [1.18, 1.8, 2.58, 3.08]) rim.rim(steel, 0, 0, 0.876, r, 0.038)
  for (let j = 0; j < 6; j++) {
    const a = (j * PI) / 6
    rim.line(steel, 0.054, [-3.49 * sin(a), -3.49 * cos(a), 0.85], [3.49 * sin(a), 3.49 * cos(a), 0.85])
  }
  rim.disk(iron, 0, 0, 0.883, 0.543, 0.139)
  rim.disk(brass, 0, 0, 0.977, 0.407, 0.067)
  rim.finish()
  const blades = group(room, 0, 0, 0.51)
  const p = workshop(blades, mat)
  for (let j = 0; j < 7; j++) {
    const a = (j * 2 * PI) / 7
    p.ball(0x719b9c, 1.72 * sin(a), 1.72 * cos(a), 0, 0.694, 1.54, 0.11, 0, 0.217, -a - 0.284)
  }
  p.finish()
  return (t) => {
    blades.rotation.z = t * 1.43
  }
}

export function buildHall(scene, contacts = []) {
  const mat = finish(),
    sky = skyline()
  floor(scene)
  vault(scene, mat)
  facade(scene, mat, sky, -23, 6, PI / 2, 11, [0, 1, 3, 5, 6, 7, 9, 10], bottle)
  facade(scene, mat, sky, 55, 6, -PI / 2, 11, [1, 3, 4, 6, 7, 9], 0x40616a)
  facade(scene, mat, sky, 16, -64.5, 0, 6, [0, 2, 5], red)
  facade(scene, mat, sky, 16, 76.5, PI, 6, [3, 4, 5], bottle)
  baker(scene, mat)
  pass(scene, mat)
  const cold = workshop(scene, mat)
  for (let i = 0; i < 5; i++) {
    const z = -31.24 + 5.93 * i
    cold.box(0x486361, 53.62, 1.5, z, 2.51, 15, 5.897)
    cold.box(0x709699, 52.33, 4.43, z, 0.212, 8.78, 5.62)
    cold.box(0x24383c, 52.21, 3.94, z, 0.16, 6.83, 5.19)
    for (let n = 0; n < 19; n++) {
      cold.box(0x809f9b, 52.062, 0.949 + 0.331 * n, z, 0.161, 0.166, 4.834, 0, 0, -0.474)
    }
    cold.box(frost, 52.166, 8.18, z, 0.418, 0.241, 4.853)
    cold.rod(steel, 0.211, [52.43, -5.97, z - 2.862], [52.43, 11, z - 2.862])
  }
  cold.rod(copper, 0.346, [51.81, 9.25, -34.34], [51.81, 9.25, -4.35])
  drains(cold)
  cold.finish()
  for (const [x, z, angle, kind] of [
    [16, -31.28, -0.28, 0],
    [42.72, -18.5, 1.22, 1],
    [-6.24, 10.88, -0.12, 2],
    [21, 25, 0.46, 0],
    [3, 43, -0.32, 2],
    [44.5, 39, 1.1, 1],
  ]) {
    trolley(scene, mat, x, z, angle, kind)
    for (const u of [-1.7, 0, 1.7]) contacts.push([x + u * cos(angle), -6, z - u * sin(angle), 2.64, 2.67])
  }
  contacts.push([-17.8, -6, -29.4, 3.52, 3.74], [47, -6, -23.5, 4.27, 4.27])
  return fan(scene, mat, 51.83, 5.3, -17.3)
}

// Painted view through the pass. Keeping the much smaller restaurant beyond
// the kitchen on one plane avoids a second set of distant furniture meshes.
function diningRoom(parent) {
  const map = paint(1280, 544, (c, rand) => {
    const light = c.createLinearGradient(0, 0, 0, 544)
    for (const [at, color] of [
      [0, '#77462b'],
      [0.32, '#c48152'],
      [0.52, '#e8ac69'],
      [1, '#8b512e'],
    ])
      light.addColorStop(at, color)
    c.fillStyle = light
    c.fillRect(0, 0, 1280, 544)
    function circle(x, y, w, h, color) {
      c.fillStyle = color
      c.beginPath()
      c.ellipse(x, y, w, h, 0, 0, 2 * PI)
      c.fill()
    }
    function lamp(x, y, size) {
      const halo = c.createRadialGradient(x, y, 0, x, y, size * 6)
      halo.addColorStop(0, '#fff6bdcc')
      halo.addColorStop(0.38, '#ffd28666')
      halo.addColorStop(1, '#ff8d3200')
      c.fillStyle = halo
      c.fillRect(x - size * 6, y - size * 6, size * 12, size * 12)
      circle(x, y, size, size * 1.08, '#ffefb2')
      circle(x - 1, y, size * 0.51, size * 0.79, '#fffce9')
    }
    for (let i = 0; i < 9; i++) {
      const x = 74 + 141 * i,
        y = 204 + Math.abs(4 - i) * 4
      circle(x, y, 64, 87, '#694430')
      c.fillStyle = '#694430'
      c.fillRect(x - 64, y, 128, 211)
      circle(x, y, 58, 81, '#edc287')
      c.fillStyle = '#edc287'
      c.fillRect(x - 58, y, 116, 180)
      c.fillStyle = '#c0915d'
      c.fillRect(x - 2, y - 80, 4, 216)
      c.fillRect(x - 58, y, 116, 4)
      c.fillRect(x - 58, y + 63, 116, 4)
      c.fillStyle = '#78402a'
      c.fillRect(x - 62, y - 9, 124, 8)
      c.fillRect(x + 64, 71, 12, 336)
      if (i === 1 || i === 7) {
        c.fillStyle = '#3d502e'
        c.fillRect(x, y + 44, 6, 181)
        for (let j = 0; j < 24; j++)
          circle(x + rand() * 110 - 55, y + rand() * 109, 14, 38, j % 2 ? '#5c5536' : '#634f27')
      }
    }
    c.fillStyle = '#6f4833'
    c.fillRect(0, 68, 1280, 22)
    c.fillStyle = '#ae7651'
    c.fillRect(0, 349, 1280, 195)
    for (let x = -20; x < 1320; x += 25) circle(x, 404, 17, 51, x % 2 ? '#743b29' : '#853e29')
    for (let i = 0; i < 5; i++) {
      const x = 91 + 269 * i
      c.fillStyle = '#643b26'
      c.fillRect(x - 4, 0, 8, 156)
      for (let j = -3; j <= 3; j++) {
        const y = 161 - 3 * j * j,
          u = x + j * 22
        c.fillStyle = '#91542e'
        c.fillRect(u - 2, y, 4, 42)
        c.fillRect(x - 69, 174, 138, 5)
        lamp(u, y, 9)
        for (let k = 0; k < 4 - Math.abs(j); k++) circle(u, y + 43 + k * 13, 3, 6, '#f8c07e')
      }
    }
    for (const [x, y, s] of [
      [82, 451, 1],
      [339, 394, 0.71],
      [893, 394, 0.71],
      [1162, 451, 1.06],
    ]) {
      c.save()
      c.translate(x, y)
      c.scale(s, s)
      for (const side of [-1, 1]) {
        circle(108 * side, -37, 39, 83, '#3a332d')
        circle(100 * side, -115, 26, 34, '#594233')
        circle(107 * side, -130, 27, 23, '#352f2b')
      }
      c.fillStyle = '#cbad80'
      c.fillRect(-121, 0, 242, 123)
      circle(0, 0, 121, 20, '#f1d59e')
      for (let j = -2; j <= 2; j++) circle(j * 28, -5, 11, 4, '#986446')
      c.fillStyle = '#87522b'
      c.fillRect(-3, -55, 6, 49)
      lamp(0, -61, 15)
      c.restore()
    }
  })
  const pane = new T.Mesh(
    new T.PlaneGeometry(21.46, 9.39),
    new T.MeshBasicMaterial({ map, color: new T.Color().setRGB(1.84, 1.72, 1.52) })
  )
  pane.position.set(0, 4.65, 0.496)
  parent.add(pane)
}

// Shallow channels for meltwater underneath the ice run.
function drains(b) {
  for (const x of [29.55, 34.45]) {
    b.box(steel, x, -5.979, -18.22, 1.732, 0.072, 10.58)
    b.box(iron, x, -5.94, -18.22, 1.544, 0.041, 10.43)
    for (let j = 0; j < 29; j++) {
      b.box(0x586767, x, -5.904, -23.22 + j * 0.36, 1.476, 0.047, 0.113)
    }
    for (const s of [-1, 1]) b.box(steel, x + s * 0.715, -5.902, -18.12, 0.073, 0.054, 10.24)
  }
}

// Trolleys occupy the floor between islands, well below the jump surfaces.
// Each load, including the casters and the crates, is a single draw call.
function trolley(root, mat, x, z, yaw, kind) {
  const cart = group(root, x, -6, z, yaw)
  const b = workshop(cart, mat)
  const enamel = [bottle, 0x46636a, red][kind]
  for (const a of [-1, 1])
    for (const s of [-1, 1]) {
      const dx = 3.24 * a,
        dz = 1.318 * s
      b.disk(iron, dx, 0.314, dz, 0.309, 0.189)
      b.disk(steel, dx, 0.314, dz, 0.149, 0.233)
      b.box(enamel, dx, 0.72, dz, 0.246, 0.66, 0.206)
      b.rod(steel, 0.121, [dx, 0.79, dz], [dx, 3.19, dz])
    }
  for (const y of [0.82, 2.83]) {
    b.box(enamel, 0, y, 0, 6.91, 0.168, 3.09)
    b.box(steel, 0, y + 0.091, 0, 6.66, 0.067, 2.94)
    for (const s of [-1, 1]) {
      b.box(enamel, 0, y + 0.134, s * 1.514, 6.91, 0.35, 0.109)
      b.box(brass, 0, y + 0.298, s * 1.514, 6.91, 0.067, 0.138)
    }
  }
  for (const s of [-1, 1]) b.line(steel, 0.134, [3.19, 2.86, s * 1.31], [3.68, 3.9, s * 1.31])
  b.rod(cedar, 0.233, [3.68, 3.9, -1.35], [3.68, 3.9, 1.35])
  for (let i = 0; i < 5; i++) {
    b.rod(i % 2 ? bottle : stone, 1.034, [(i - 2) * 1.21, 0.892, 0], [(i - 2) * 1.21, 2.04, 0])
    b.rod(brass, 1.108, [(i - 2) * 1.21, 2.039, 0], [(i - 2) * 1.21, 2.18, 0])
  }
  for (const u of [-2.12, 0, 2.12]) {
    for (const s of [-1, 1]) {
      b.box(oak, u + s * 0.945, 3.37, 0, 0.122, 0.883, 2.49)
      for (const h of [3.19, 3.629]) b.box(oak, u, h, s * 1.192, 2.008, 0.329, 0.122)
      b.box(linen, u, 3.46, s * 1.281, 0.699, 0.473, 0.038)
      b.box(red, u, 3.47, s * 1.311, 0.442, 0.076, 0.026)
    }
    b.box(cedar, u, 3.183, 0, 1.94, 0.467, 2.37)
    if (kind === 0) {
      for (let j = 0; j < 12; j++) {
        const dx = u + ((j % 3) - 1) * 0.55,
          dz = (Math.floor(j / 3) - 1.5) * 0.538
        const c = u === 0 ? 0x61853b : u < 0 ? 0xc03919 : 0xe4a62a
        const y = 3.76 + 0.144 * sin(13.96 * j + u)
        b.fruit(c, dx, y, dz, 0.323, 0.323, 0.328)
        if (j % 2 === 0) b.fruit(0x435523, dx + 0.101, y + 0.281, dz, 0.148, 0.045, 0.182, 0.199, 0.36 * j)
      }
    } else if (kind === 1) {
      b.box(0xaecacc, u, 3.49, 0, 1.887, 0.225, 2.256)
      for (let j = 0; j < 3; j++) {
        const dx = u + 0.514 * (j - 1)
        b.fruit(0x72a0a8, dx, 3.69, 0, 0.244, 0.242, 0.772)
        b.fruit(0xb1c6b0, dx, 3.749, 0, 0.158, 0.198, 0.632)
        b.fruit(iron, dx, 3.918, 0.408, 0.062, 0.047, 0.068)
        for (const s of [-1, 1])
          b.fruit(0x638789, dx + 0.109 * s, 3.698, -0.81, 0.096, 0.063, 0.263, 0, -0.506 * s)
      }
    } else {
      for (let j = 0; j < 3; j++) {
        const dx = u + 0.562 * (j - 1)
        b.fruit(0xc67c32, dx, 3.97, 0, 0.326, 0.418, 1.221, -0.26, 0.071 * j)
        for (let n = -1; n <= 1; n++)
          b.fruit(0xf0c383, dx, 4.346 + n * 0.081, n * 0.364, 0.208, 0.052, 0.067, -0.26, 0.372)
      }
    }
  }
  b.finish()
}
