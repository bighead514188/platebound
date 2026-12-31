import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { atlasTexture } from './materials.js'
import { binRadius, surfaces, spots } from './level.js'

const { PI, sin, cos } = Math
const { smoothstep, lerp } = T.MathUtils
const V = (...v) => new T.Vector3(...v)
const iron = 0x3d4746,
  tin = 0xadb7b5,
  chrome = 0xd5dbd6,
  ink = 0x232c2a
const gold = 0xd49849,
  scarlet = 0xab3019,
  teal = 0x226966,
  bone = 0xf3dca7,
  leaf = 0x698037
// Metalness, roughness, and the source tile. The printed wrappers use a second
// sheet so they can be placed on curved, crumpled and flat surfaces alike.
const steel = [0.7, 0.42, 1],
  polished = [0.77, 0.255, 1],
  brass = [0.56, 0.32, 1]
const paint = [0.34, 0.46, 2],
  lumber = [0.03, 0.73, 0],
  paper = [0, 0.77, 1]
const skin = [0.01, 0.39, 1],
  water = [0.32, 0.105, 1]
const print = (i) => [0, 0.63, i + 3]
function randomSequence() {
  let seed = 961
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647
}

// Small, worn lithographs cut from the same imaginary neighbourhood grocer's stock.
function wrappers() {
  const cn = document.createElement('canvas')
  cn.width = 1536
  cn.height = 768
  const c = cn.getContext('2d'),
    rand = randomSequence()
  const milk = '#f5e5bb',
    green = '#214837',
    red = '#ac301d',
    blue = '#245477'
  function oval(x, y, w, h, fill, a = 0) {
    c.fillStyle = fill
    c.beginPath()
    c.ellipse(x, y, w, h, a, 0, PI * 2)
    c.fill()
  }
  function text(s, size, x, y, color, font = 'Georgia, serif') {
    c.font = 'bold ' + size + 'px ' + font
    c.fillStyle = color
    c.textAlign = 'center'
    c.fillText(s, x, y, 468)
  }
  for (let i = 0; i < 6; i++) {
    c.save()
    c.translate((i % 3) * 512, Math.floor(i / 3) * 384)
    const base = [red, milk, '#e8ad37', '#304f4a', '#eee2bd', '#ba9b64'][i]
    const accent = [milk, blue, red, milk, '#432a17', '#482d1c'][i]
    c.fillStyle = base
    c.fillRect(0, 0, 512, 384)
    c.strokeStyle = accent
    for (let j = 0; j < 2; j++) {
      c.lineWidth = j ? 3 : 12
      c.strokeRect(-20, 20 + j * 14, 560, 344 - j * 28)
    }
    if (i === 0) {
      oval(256, 219, 209, 97, milk)
      oval(256, 219, 197, 90, green)
      for (const x of [186, 326, 256]) {
        const y = x === 256 ? 242 : 198
        oval(x, y, 66, 57, '#7b1e11')
        oval(x - 4, y - 4, 61, 50, '#d84222')
        oval(x - 32, y - 24, 16, 6, '#fc9861', -0.59)
        for (const a of [-0.22, 0.17, 0.84, 1.82]) oval(x, y - 47, 34, 7, '#5a812f', a)
      }
      text('POMODORO', 66, 256, 106, milk)
      text('S A N   M A R Z A N O     •    8 0 0 g', 19, 256, 337, milk)
    } else if (i === 1) {
      oval(256, 130, 152, 73, blue)
      // A dairy cow in a blue medallion.
      oval(256, 130, 68, 54, milk)
      for (const d of [-1, 1]) {
        oval(256 + d * 70, 97, 34, 12, milk, -0.35 * d)
        oval(256 + d * 25, 123, 7, 9, blue)
        oval(256 + d * 38, 77, 7, 16, milk, -0.48 * d)
      }
      oval(256, 165, 48, 23, '#dca777')
      for (const d of [-1, 1]) oval(256 + d * 19, 164, 6, 6, blue)
      text('L A I T', 97, 256, 292, blue)
      text('E N T I E R    •    1  L I T R E', 23, 256, 334, blue)
    } else if (i === 2) {
      for (let j = 0; j < 32; j++) {
        c.save()
        c.translate(256, 193)
        c.rotate((j * PI) / 16)
        c.fillStyle = '#fff8ba48'
        c.fillRect(0, 0, 14, 140)
        c.restore()
      }
      oval(252, 146, 113, 91, '#fff19e', -0.34)
      oval(256, 146, 101, 80, '#e9a42b', -0.37)
      oval(343, 89, 69, 19, green, -0.42)
      text('CITRON', 86, 256, 282, green)
      text('C O N F I T     •     N °  6', 23, 256, 324, red)
    } else if (i === 3) {
      oval(256, 122, 76, 70, milk)
      for (const d of [-1, 1]) {
        oval(256 + d * 23, 122, 22, 43, '#512e1f', d * 0.41)
        oval(256 + d * 23, 122, 3, 32, milk, d * 0.41)
      }
      text('CAFÉ', 98, 256, 282, milk)
      text('D E   L A   G A R E', 24, 256, 327, milk)
    } else if (i === 4) {
      text('MARCHÉ', 54, 256, 96, accent)
      for (let j = 0; j < 8; j++) {
        c.fillStyle = '#6049358a'
        c.fillRect(54, 124 + j * 16, rand() * 129 + 145, 7)
        c.fillRect(381, 124 + j * 16, rand() * 41 + 35, 7)
      }
      c.fillStyle = accent
      for (let x = 85; x < 427; x += 4 + rand() * 7) c.fillRect(x, 271, rand() * 6 + 1, 56)
    } else {
      text('FRAGILE', 84, 256, 135, accent)
      text('↑  ↑  ↑', 117, 256, 255, accent)
      text('M A I S O N    •    1 9 2 4', 26, 256, 320, accent)
    }
    for (let j = 0; j < 1550; j++) {
      c.fillStyle = j % 2 ? '#45231138' : '#fff6c543'
      c.fillRect(rand() * 512, rand() * 384, 1 + 6 * rand(), rand() * 2)
    }
    for (let j = 0; j < 66; j++) {
      c.fillStyle = j % 2 ? '#653f216b' : '#fdefc760'
      c.fillRect(rand() * 512, rand() * 384, 1 + 2 * rand(), rand() ** 4 * 131)
    }
    for (let j = 0; j < 65; j++)
      oval(rand() * 512, rand() * 384, 2 + rand() * 22, 3 + rand() * 11, '#713e181c', rand())
    c.restore()
  }
  const texture = new T.CanvasTexture(cn)
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

function patina(film) {
  const atlas = atlasTexture(1)
  const stock = wrappers()
  const mat = new T.MeshStandardMaterial({ vertexColors: true, map: atlas, bumpMap: atlas, bumpScale: 0.023 })
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.stock = { value: stock }
    shader.uniforms.story = film
    shader.vertexShader =
      'attribute vec3 finish; varying vec3 coating,eye; varying vec2 paperUV;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        eye = cameraPosition - (modelMatrix * vec4(position,1.)).xyz;
        coating = finish;
        paperUV = uv;`
      )
    shader.fragmentShader =
      'uniform sampler2D stock; uniform bool story; uniform mat4 projectionMatrix; varying vec3 coating,eye; varying vec2 paperUV;\n' +
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
      // A separate sight line for each local player. The cardboard beneath
      // someone's feet stays solid even when their partner is five metres lower.
      float reach = projectionMatrix[1][1] / projectionMatrix[0][0] < .6 ? 7. : 5.25;
      float front = 1. - smoothstep(reach-.86, reach-.08, eye.z);
      float nearLens = 1.-smoothstep(1.1, 3.5, eye.z);
      float section = front*(1.-smoothstep(3.,3.45,eye.y));
      float away = smoothstep(.72, 2.08, abs(eye.x));
      float alpha = max(nearLens, section*(1.-away));
      if (!story && cameraPosition.y < 12. && alpha>.001) {
        float dither = fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711056,.00583715))));
        if(dither<alpha) discard;
      }
      vec3 brush = texture2D(map,vMapUv).rgb;
      vec3 tint = mix(vec3(1.),clamp(3.73*brush,.22,1.38),.72);
      if(coating.b<.5) tint = texture2D(map,vMapUv-vec2(.5,0.)).rgb*1.35;
      else if(coating.b>2.5) {
        float n=floor(coating.b-2.5);
        vec2 corner=vec2(mod(n,3.),1.-floor(n/3.));
        tint *= texture2D(stock,(corner+.01+.98*paperUV)/vec2(3.,2.)).rgb;
      } else if(coating.b>1.5) tint = mix(vec3(.63),texture2D(map,vMapUv-vec2(.5)).rgb*3.1,.36);
      // Soft ambient occlusion around the rounded bottom and crate footprints.
      vec3 p=cameraPosition-eye;
      float base = 1.-smoothstep(-10.4,-9.62,p.y);
      float edge = smoothstep(6.8,8.55,length(p.xz));
      float tower = length(max(abs(p.xz-vec2(-4.35,-2.15))-vec2(1.47,1.21),vec2(0.)));
      tower = min(tower,length(max(abs(p.xz-vec2(-1.25,-2.45))-vec2(1.43,1.13),vec2(0.))));
      tower = min(tower,length(max(abs(p.xz-vec2(2.76,-2.31))-vec2(1.82,1.51),vec2(0.))));
      float shade=max(1.-smoothstep(0.,.63,tower),edge);
      diffuseColor.rgb *= tint * (1.-.49*base*shade);
      diffuseColor.rgb *= mix(vec3(.63,.77,.84),vec3(1.),smoothstep(-10.,-3.,p.y));
      `
        )
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = coating.r;')
        .replace(
          '#include <roughnessmap_fragment>',
          'float roughnessFactor = clamp(coating.g + (brush.r-.26)*.47,.08,.98);'
        )
  }
  return mat
}

// Retain one mesh per moving assembly. Material properties are vertex attributes,
// keeping rivets, labels, food and timber in the same draw as their supports.
function group(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group()
  parent.add(g)
  g.position.set(x, y, z)
  return g
}
function add(parent, geo, color, finish, x, y, z) {
  const node = group(parent, x, y, z)
  node.userData = { geo, finish, color }
  return node
}
function bake(root, material, cast = true) {
  const pieces = []
  root.updateWorldMatrix(true, true)
  const inverse = new T.Matrix4().copy(root.matrixWorld).invert()
  root.traverse((o) => {
    const { geo, color, finish } = o.userData
    if (!geo) return
    geo.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse, o.matrixWorld))
    const count = geo.attributes.position.count
    const surface = new Float32Array(count * 3)
    const colors = new Float32Array(count * 3)
    const rgb = new T.Color(color)
    for (let i = 0; i < count * 3; i += 3) {
      surface.set(finish, i)
      rgb.toArray(colors, i)
    }
    geo.setAttribute('finish', new T.BufferAttribute(surface, 3))
    geo.setAttribute('color', new T.BufferAttribute(colors, 3))
    if (!geo.index) geo.setIndex(Array.from({ length: count }, (_, i) => i))
    pieces.push(geo)
  })
  root.clear()
  const obj = new T.Mesh(mergeGeometries(pieces), material)
  obj.castShadow = cast
  obj.receiveShadow = true
  root.add(obj)
  return obj
}
function box(g, c, m, x, y, z, w, h, d, r = 0) {
  return add(g, r ? new RoundedBoxGeometry(w, h, d, 1, r) : new T.BoxGeometry(w, h, d), c, m, x, y, z)
}
function cylinder(g, c, m, x, y, z, r, h, b = r, n = 32) {
  return add(g, new T.CylinderGeometry(r, b, h, n), c, m, x, y, z)
}
function hoop(g, c, m, x, y, z, r, t, n = 28) {
  return add(g, new T.TorusGeometry(r, t, 6, n), c, m, x, y, z)
}
function sphere(g, c, m, x, y, z, w, h = w, d = w, n = 8) {
  return add(g, new T.SphereGeometry(1, n, Math.max(4, n >> 1)).scale(w, h, d), c, m, x, y, z)
}
function pipe(g, c, m, r, pts) {
  const curve = new T.CatmullRomCurve3(pts.map((p) => V(...p)))
  return add(g, new T.TubeGeometry(curve, 3 * pts.length, r, 8, false), c, m, 0, 0, 0)
}
function decal(g, i, x, y, z, w, h) {
  return add(g, new T.PlaneGeometry(w, h), 0xffffff, print(i), x, y, z)
}
const floor = surfaces.bin.y
const R = binRadius

// Reverse the winding of a turned profile to see its INSIDE from both the
// shoulder camera and the opening crane shot without a camera-facing cut plane.
function bucket(g, rand) {
  const profile = [
    [R - 0.06, 0.018],
    [R - 0.15, -0.072],
    [R - 0.15, -0.18],
    [R, -0.28],
  ]
  for (const y of [-1.25, -5.21, -9.63]) {
    for (const [inset, offset] of [
      [0, 0.14],
      [0.07, 0.09],
      [0.093, 0.032],
      [0.074, -0.054],
      [0, -0.123],
    ])
      profile.push([R - inset, y + offset])
  }
  profile.push([R, floor + 0.23], [R - 0.06, floor + 0.09], [R - 0.2, floor])
  for (let j = 0; j < 6; j++) {
    const lathe = new T.LatheGeometry(
      profile.map((p) => new T.Vector2(...p)),
      24,
      (j * PI) / 3,
      PI / 3
    )
    const { uv, position } = lathe.attributes
    for (let i = 0; i < uv.count; i++) uv.setY(i, (position.getY(i) - floor) / -floor)
    add(g, lathe, 0x829998, steel, 0, 0, 0)
  }
  // Keep the top rim circular in the crane shot. Inside, the lower ribs
  // stop behind the shoulder camera, which can cross the front wall.
  for (const [color, y, w] of [
    [ink, -0.32, 0.077],
    [tin, -0.112, 0.158],
    [chrome, -0.034, 0.07],
    [tin, -5.22, 0.069],
    [iron, floor + 0.09, 0.142],
  ]) {
    const ring = new T.TorusGeometry(R - 0.073, w, 9, 104, PI * (y > -0.5 ? 2 : 1.58))
    add(g, ring, color, steel, 0, y, 0).rotation.set(PI / 2, 0, PI * 0.71)
  }
  for (let j = -14; j <= 14; j++) {
    const a = (j * PI) / 18
    const rail = group(g, R * sin(a), floor, -R * cos(a))
    rail.rotation.y = -a
    for (const [y, h] of [
      [2.96, 3.86],
      [7.7, 3.52],
    ]) {
      box(rail, iron, steel, 0, y, 0.007, 0.41, h, 0.076)
      box(rail, 0x91a29e, steel, 0, y, 0.052, 0.306, h - 0.087, 0.107, 0.053)
      box(rail, tin, steel, -0.078, y, 0.1, 0.059, h - 0.36, 0.015)
    }
    for (const y of [0.49, 5.48, 9.73]) {
      sphere(rail, ink, steel, 0, y, 0.021, 0.118, 0.118, 0.041)
      sphere(rail, tin, polished, 0, y, 0.055, 0.083, 0.083, 0.059)
    }
    if (j % 3 === 0) {
      for (let k = 0; k < 3; k++) {
        const h = 0.24 + rand() ** 2 * 1.83
        sphere(
          rail,
          0x645139,
          paper,
          0.27 + rand() * 0.18,
          5.17 - h / 2,
          0.035,
          0.019 + rand() * 0.063,
          h / 2,
          0.015
        )
      }
    }
  }
  for (let j = 0; j < 82; j++) {
    const a = (rand() - 0.5) * PI * 1.27,
      y = floor + 0.25 + rand() * 9
    const drop = group(g, (R - 0.016) * sin(a), y, -(R - 0.016) * cos(a))
    drop.rotation.y = -a
    const r = 0.021 + rand() ** 3 * 0.051
    sphere(drop, 0xabbdba, water, 0, 0, 0, r, r * 1.59, r * 0.76)
    sphere(drop, 0xe4e6c5, polished, -r * 0.23, r * 0.45, r * 0.7, r * 0.22)
  }
  const deck = group(g, 0, floor, 0)
  cylinder(deck, 0x95998c, steel, 0, -0.14, 0, R, 0.28, R, 112)
  for (const r of [7.96, 7.7, 6.65, 5.84, 2.1])
    hoop(deck, r === 7.7 ? ink : 0x687268, steel, 0, -0.018, 0, r, 0.034, 112).rotation.x = -PI / 2
  for (let j = 0; j < 24; j++) {
    const pivot = group(deck)
    pivot.rotation.y = (j * PI) / 12
    box(pivot, 0x697469, steel, 0, -0.006, 4.03, 0.17, 0.04, 3.18, 0.02)
    cylinder(pivot, tin, polished, 0, 0.016, 7.29, 0.073, 0.025, 0.083, 7)
  }
  for (let j = 0; j < 18; j++) {
    const a = rand() * PI * 2,
      r = rand() * 6.78
    const spot = group(deck, r * sin(a), 0.012, r * cos(a))
    spot.rotation.y = a
    for (let k = 0; k < 5; k++)
      sphere(
        spot,
        j % 4 ? 0x505254 : 0x7f4624,
        water,
        rand() - 0.5,
        rand() * 0.005,
        rand() - 0.5,
        0.11 + rand() * 0.89,
        0.009,
        0.076 + rand() * 0.54,
        16
      )
  }
  // A torn receipt clinging to the wet wall.
  for (const [x, y, a] of [
    [-6.34, -4.26, 0.28],
    [5.7, -6.36, -0.46],
    [0.83, -8.25, 0.31],
  ]) {
    const patch = group(g, x, y, -Math.sqrt(R * R - x * x) + 0.12)
    patch.rotation.y = -Math.asin(x / R)
    patch.rotation.z = a
    decal(patch, 4, 0, 0, 0, 1.1, 1.88)
    box(patch, 0xd5b07f, paper, 0.12, 0.9, 0.014, 0.47, 0.24, 0.013).rotation.z = -0.23
  }
}

function apple(g, x, y, z, angle) {
  const p = group(g, x, y, z)
  p.rotation.set(0.16, 0.3, angle)
  const profile = [
    [0, -1.01],
    [0.42, -1.08],
    [0.75, -1.03],
    [0.92, -0.89],
    [0.7, -0.72],
    [0.53, -0.67],
    [0.43, -0.59],
    [0.29, -0.32],
    [0.24, 0.16],
    [0.39, 0.6],
    [0.73, 0.74],
    [0.85, 0.83],
    [0.67, 1.01],
    [0.31, 1.1],
    [0, 0.96],
  ]
  for (const [start, end, c] of [
    [0, 4, 0x9e2514],
    [4, 10, 0xefce8d],
    [10, 14, 0xb9341c],
  ]) {
    const geo = new T.LatheGeometry(
      profile.slice(start, end + 1).map((p) => new T.Vector2(...p)),
      26
    )
    const pos = geo.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const a = Math.atan2(pos.getZ(i), pos.getX(i))
      const r = 1 + 0.046 * sin(a * 5 + 0.31) + 0.021 * sin(a * 9)
      pos.setXYZ(i, pos.getX(i) * r, pos.getY(i) + 0.039 * cos(5 * a), pos.getZ(i) * r)
    }
    geo.computeVertexNormals()
    add(p, geo, c, skin, 0, 0, 0)
  }
  for (const side of [-1, 1])
    sphere(p, 0x452615, skin, 0.11 * side, 0.071, 0.23, 0.052, 0.14, 0.04).rotation.z = -0.44 * side
  pipe(p, 0x4a2e19, paper, 0.058, [
    [0, 0.97, 0],
    [0.04, 1.25, 0],
    [0.24, 1.46, 0],
  ])
  sphere(p, leaf, skin, -0.24, 1.32, 0, 0.43, 0.088, 0.2, 14).rotation.z = -0.28
}

function cup(g, x, y, z, yaw) {
  const p = group(g, x, y, z)
  p.rotation.y = yaw
  const o = group(p)
  o.rotation.x = 1.39
  const profile = [
    [0, -1],
    [0.61, -1],
    [0.79, 1],
    [0.75, 1],
    [0.58, -0.95],
    [0, -0.95],
  ]
  add(
    o,
    new T.LatheGeometry(
      profile.map((v) => new T.Vector2(...v)),
      36
    ),
    bone,
    paper,
    0,
    0,
    0
  )
  for (const s of [-1, 1]) hoop(o, 0xffecd1, paper, 0, s, 0, s === 1 ? 0.79 : 0.61, 0.049).rotation.x = PI / 2
  const band = new T.CylinderGeometry(0.774, 0.654, 1.35, 32, 1, true)
  add(o, band, 0x244941, paper, 0, 0, 0)
  const label = new T.CylinderGeometry(0.782, 0.683, 1.1, 14, 1, true, PI - 0.91, 1.82)
  add(o, label, 0xffffff, print(3), 0, 0, 0)
  cylinder(o, 0x4d2914, water, 0, -0.85, 0, 0.59, 0.033)
  hoop(o, 0x834e29, water, 0, 0.36, 0, 0.69, 0.019).rotation.x = PI / 2
}

function scraps(g, rand) {
  apple(g, -6.4, floor + 0.98, 1.37, -0.71)
  apple(g, 5.54, floor + 0.91, -2.35, 1.22)
  cup(g, 4.51, floor + 0.76, 1.03, 0.21)
  cup(g, -4.49, floor + 0.76, -4.84, -1.51)
  const peel = group(g, -0.16, floor + 0.19, -0.12)
  for (let i = 0; i < 3; i++) {
    const arc = group(peel)
    arc.rotation.y = i * 2.04 + 0.69
    pipe(arc, 0xdca32b, skin, 0.113, [
      [0, 1.01, 0],
      [0.02, 0.59, 0.14],
      [0, 0.03, 0.32],
      [0.12, -0.07, 0.99],
      [0.21, 0.07, 1.29],
    ]).scale.x = 1.72
    pipe(arc, 0xffe6a5, paper, 0.064, [
      [0, 0.73, 0.12],
      [0, 0.07, 0.4],
      [0.22, 0.015, 1.03],
      [0.36, 0.13, 1.26],
    ]).scale.x = 1.04
    sphere(arc, 0x5d361d, paper, 0.38, 0.067, 1.31, 0.109, 0.056, 0.12)
  }
  cylinder(peel, 0x674723, paper, 0, 1.14, 0, 0.093, 0.19, 0.14, 10)
  for (let i = 0; i < 49; i++) {
    const a = (rand() - 0.5) * PI * 1.61,
      r = 6.36 + rand() * 1.23
    const o = group(g, r * sin(a), floor + 0.23, -r * cos(a))
    o.rotation.set(rand() * 0.6, a, rand() * 0.44)
    if (i % 4 === 0) {
      const size = 0.26 + rand() * 0.49
      const sheet = new T.DodecahedronGeometry(size, 0)
      sheet.scale(1.23, 0.83, 1.41)
      add(o, sheet, i % 3 ? 0xb6a384 : 0xb9ab91, paper, 0, 0.04, 0)
      box(o, 0x8a6747, paper, 0.18, 0.15, 0, 0.12, 0.74, 0.72).rotation.z = -0.33
    } else if (i % 4 === 1) {
      const color = i % 3 ? 0x982714 : 0xb68c30
      sphere(o, color, skin, 0, 0.07, 0, 0.412, 0.379, 0.416, 16)
      for (let k = 0; k < 4; k++)
        sphere(o, 0x535731, paper, 0, 0.42, 0, 0.202, 0.043, 0.073).rotation.y = k * 0.724
    } else {
      for (let j = 0; j < 3; j++)
        sphere(o, [leaf, 0x849435, 0x3a4b28][j], skin, 0, 0.11 * j, 0, 0.28, 0.11, 0.76).rotation.set(
          0.26 + j * 0.14,
          j * 1.19,
          0
        )
    }
  }
  for (let j = 0; j < 109; j++) {
    const a = rand() * PI * 2,
      r = rand() * 7.79
    const size = 0.012 + rand() ** 2 * 0.09
    add(
      g,
      new T.IcosahedronGeometry(size),
      [0xd7af72, 0x704b22, 0x4a4127, leaf][j % 4],
      paper,
      r * sin(a),
      floor + size * 0.7,
      r * cos(a)
    )
  }
  for (const [x, z, a] of [
    [-4.76, 3.32, -0.34],
    [3.65, -0.69, 0.68],
    [-0.73, 1.16, -0.87],
    [5, -4.23, -0.63],
  ]) {
    const slip = decal(g, 4, x, floor + 0.044, z, 0.91, 1.47)
    slip.rotation.set(-PI / 2, 0, a)
  }
}

// Fixed steps. The can is a wide sardine-style tin, the carton has a folded
// seam, and the two enamel dishes are wedged on top of a crushed fruit crate.
function tower(g) {
  const at = (id) => {
    const { x, y, z } = surfaces[id]
    return group(g, x, y, z)
  }
  const can = at('tin')
  box(can, scarlet, paper, 0, -1.282, 0, 3.18, 2.5, 2.46, 0.43)
  for (const y of [-0.09, -2.47]) {
    box(can, tin, steel, 0, y, 0, 3.22, 0.16, 2.5, 0.077)
    box(can, chrome, polished, 0, y - 0.04, 0, 3.25, 0.062, 2.54, 0.028)
  }
  for (const y of [-0.23, -0.315, -2.26, -2.35]) box(can, gold, brass, 0, y, 0, 3.176, 0.056, 2.453, 0.02)
  decal(can, 0, 0, -1.26, 1.251, 2.33, 1.87)
  for (const s of [-1, 1]) decal(can, 0, s * 1.599, -1.27, 0, 1.84, 1.7).rotation.y = (s * PI) / 2
  for (const r of [0.83, 0.75, 0.5]) {
    const ring = hoop(can, 0x717471, steel, 0, -0.009, 0, r, 0.025, 46)
    ring.scale.x = 1.34
    ring.rotation.x = PI / 2
  }
  const tab = group(can, 0.43, 0.03, 0.44)
  tab.rotation.y = 0.44
  hoop(tab, chrome, polished, 0, 0.019, 0, 0.23, 0.049).rotation.x = PI / 2
  box(tab, tin, steel, 0, 0.024, -0.31, 0.29, 0.067, 0.24, 0.033)
  cylinder(tab, ink, steel, 0, 0.052, -0.34, 0.061, 0.038)
  const milk = at('carton')
  box(milk, 0xe9cd93, paper, 0, -1.97, 0, 2.95, 3.93, 2.34, 0.09)
  box(milk, 0x304951, paint, 0, -3.68, 0, 2.957, 0.416, 2.352, 0.044)
  decal(milk, 1, 0, -1.73, 1.181, 2.882, 2.934)
  decal(milk, 1, 1.48, -1.84, 0, 2.27, 2.98).rotation.y = PI / 2
  decal(milk, 4, -1.479, -1.95, 0, 1.65, 2.24).rotation.y = -PI / 2
  for (const s of [-1, 1]) {
    box(milk, 0xffebbb, paper, 0, 0.003, s * 0.56, 2.931, 0.024, 1.076)
    for (let j = 0; j < 2; j++)
      box(milk, 0xc5af7d, paper, 1.12 * s, 0.021, j ? 0.53 : -0.53, 0.026, 0.013, 1.23).rotation.y =
        (j ? 0.54 : -0.54) * s
  }
  box(milk, 0x345876, paper, 0, 0.027, 0, 2.925, 0.028, 0.145)
  const tray = at('tray')
  const crate = group(tray, 0.21, -0.54, -0.26)
  crate.rotation.y = 0.085
  box(crate, 0x8f724a, paper, 0, -2.34, 0, 3.77, 4.62, 2.87, 0.12)
  for (let j = 0; j < 6; j++) {
    const row = group(crate, 0, -0.4 - j * 0.76, 0)
    row.rotation.z = 0.022 * cos(j * 4)
    box(row, 0xecce96, lumber, 0, 0, 1.45, 3.83, 0.655, 0.136, 0.043)
    for (const s of [-1, 1]) {
      box(row, 0xd8b076, lumber, 1.82 * s, 0, 0, 0.16, 0.66, 2.86, 0.038)
      cylinder(row, ink, steel, 1.6 * s, 0.042, 1.523, 0.047, 0.02, 0.051, 7).rotation.x = PI / 2
    }
  }
  for (const s of [-1, 1]) box(crate, 0xeebc84, lumber, 1.67 * s, -2.31, 1.37, 0.298, 4.641, 0.22, 0.038)
  decal(crate, 5, -0.18, -2.68, 1.546, 2.33, 1.526).rotation.z = -0.06
  for (let j = 0; j < 2; j++) {
    const dish = group(tray, 0, -0.136 - 0.266 * j, 0)
    dish.rotation.y = -j * 0.065
    box(dish, teal, paint, 0, 0, 0, 4.3, 0.26, 2.8, 0.125)
    box(dish, j ? tin : bone, steel, 0, 0.076, 0, 4.36, 0.078, 2.85, 0.039)
  }
  box(tray, iron, steel, 0, -0.019, 0, 4.14, 0.045, 2.59, 0.021)
  for (const s of [-1, 1]) {
    pipe(tray, chrome, polished, 0.055, [
      [2.11 * s, -0.119, -0.66],
      [2.52 * s, -0.108, -0.48],
      [2.52 * s, -0.108, 0.48],
      [2.11 * s, -0.119, 0.66],
    ])
  }
  pipe(g, gold, brass, 0.068, [
    [3.88, -5.22, -2.64],
    [4.06, -5.34, -3.63],
    [4.65, -5.12, -4.84],
    [4.08, -4.74, -6.96],
    [1, -3.01, -8.274],
    [-1.79, -1.56, -8.19],
  ])
}

// A concertina spring lifts a baking-tin lid, showing the travel of both latches.
function lifter(root, g, mat) {
  const { x, y, z, w, d } = surfaces.lid
  const lid = group(root, x, y, z)
  box(lid, teal, paint, 0, -0.12, 0, w, 0.24, d, 0.12)
  box(lid, chrome, polished, 0, -0.068, 0, w + 0.02, 0.06, d + 0.02, 0.028)
  box(lid, 0x658579, paint, 0, -0.016, 0, w - 0.22, 0.06, d - 0.22, 0.024)
  for (const s of [-1, 1]) {
    for (let j = 0; j < 4; j++)
      box(lid, teal, steel, (j - 1.5) * 0.62, 0.018, s * 0.64, 0.443, 0.04, 0.49, 0.018)
    box(g, iron, steel, x + s * 1.19, floor + 0.048, z, 0.31, 0.11, 2.26, 0.05)
  }
  box(lid, gold, brass, 0, 0.036, 0, 1.25, 0.075, 0.2, 0.036)
  bake(lid, mat)
  const spring = group(root, x, floor + 0.036, z)
  for (const dx of [-1.15, 1.15]) {
    const pts = []
    for (let j = 0; j <= 76; j++) {
      const a = (j * PI) / 8
      pts.push([dx + 0.26 * cos(a), j / 76, 0.26 * sin(a)])
    }
    pipe(spring, tin, steel, 0.049, pts)
    cylinder(spring, iron, steel, dx, 0.51, 0, 0.089, 1)
  }
  bake(spring, mat)
  return (u) => {
    const lift = 1.041 * (u + 0.115 * sin(PI * u) * sin(2 * PI * u))
    lid.position.y = floor + 0.259 + lift
    spring.scale.y = 0.028 + lift
  }
}

// Three separate hinge axes fold against the curved sheet metal when latched.
function steps(root, g, mat) {
  return ['foldout', 'wrap', 'crate'].map((id, i) => {
    const { x, y, z, w, d } = surfaces[id]
    const pivot = group(root, x, y, z - d * 0.5)
    const o = group(pivot, 0, 0, d * 0.5)
    const end = -Math.sqrt(R * R - x * x)
    const stays = []
    box(g, iron, steel, x, y - 0.23, (z - d * 0.5 + end) / 2, w * 0.7, 0.25, z - d * 0.5 - end + 0.2, 0.079)
    cylinder(g, tin, polished, x, y - 0.133, z - d * 0.49, 0.094, w + 0.22).rotation.z = PI / 2
    for (const s of [-1, 1]) {
      const xx = x + s * w * 0.315
      pipe(g, 0x888778, steel, 0.084, [
        [xx, y - 0.155, z - d * 0.5],
        [xx, y - 0.716, z - d * 0.56],
        [xx, y - 1.26, -Math.sqrt(R * R - xx * xx) + 0.057],
      ])
      cylinder(g, gold, brass, x + s * w * 0.486, y - 0.133, z - d * 0.5, 0.127, 0.164, 0.127, 8).rotation.z =
        PI / 2
      // A tension stay runs from each front corner to a small wall-mounted
      // take-up drum. The moving end follows the hinge in its own local frame.
      const dx = s * (w / 2 - 0.061)
      const pin = V(dx, -0.093, d - 0.175)
      const ax = x + dx
      const az = -Math.sqrt(R * R - ax * ax) + 0.18
      const anchor = V(ax, y + 0.824, az)
      box(g, iron, steel, ax, anchor.y, az - 0.097, 0.379, 0.51, 0.321, 0.054)
      cylinder(g, gold, brass, ax, anchor.y, az, 0.153, 0.311).rotation.z = PI / 2
      hoop(g, ink, polished, ax, anchor.y, az, 0.149, 0.025).rotation.y = PI / 2
      box(o, iron, steel, dx, pin.y, pin.z - d / 2, 0.18, 0.24, 0.39, 0.027)
      cylinder(o, gold, brass, dx, pin.y, pin.z - d / 2, 0.081, 0.218, 0.081, 8).rotation.z = PI / 2
      const stay = group(root, ax, anchor.y, az)
      cylinder(stay, 0xb98b56, steel, 0, 0.5, 0, 0.025, 1, 0.025, 6)
      bake(stay, mat, false)
      const up = V(0, 1, 0),
        line = V()
      stays.push(() => {
        line.copy(pin).applyQuaternion(pivot.quaternion).add(pivot.position).sub(anchor)
        stay.scale.y = line.length()
        stay.quaternion.setFromUnitVectors(up, line.normalize())
      })
    }
    if (i === 0) {
      box(o, 0x7b381c, paint, 0, -0.137, 0, w, 0.27, d, 0.12)
      for (let j = -3; j <= 3; j++) box(o, 0xce8944, brass, j * 0.34, -0.014, 0, 0.162, 0.073, d * 0.78, 0.033)
      box(o, gold, brass, 0, -0.055, 0, w + 0.02, 0.059, d + 0.012, 0.028)
      box(o, 0x7f4625, paint, 0, -0.009, 0, w - 0.135, 0.025, d - 0.12, 0.01)
    } else if (i === 1) {
      box(o, 0xc58028, paper, 0, -0.278, 0, w, 0.52, d, 0.15)
      decal(o, 2, 0, -0.003, 0, w - 0.195, d - 0.176).rotation.x = -PI / 2
      for (const s of [-1, 1]) {
        box(o, 0xdb6830, paper, s * 1.03, -0.27, 0, 0.18, 0.557, d + 0.021, 0.067)
        for (let j = 0; j < 3; j++) box(o, gold, paper, s * 1.38, -0.207 + j * 0.058, 0, 0.14, 0.022, d - 0.14)
      }
    } else {
      for (let j = 0; j < 6; j++) {
        const z = ((j - 2.5) * d) / 6
        box(o, 0xffd595, lumber, 0, -0.083, z, w, 0.164, d / 6 - 0.029, 0.021)
        for (const s of [-1, 1]) cylinder(o, iron, steel, 1.21 * s, 0.002, z, 0.036, 0.018, 0.039, 8)
      }
      for (const s of [-1, 1]) box(o, 0xdda566, lumber, 1.216 * s, -0.289, 0, 0.259, 0.348, d, 0.032)
      box(o, 0xe4ad69, lumber, 0, -0.338, 0.95, w, 0.275, 0.156, 0.04)
    }
    bake(pivot, mat)
    return (u) => {
      pivot.rotation.x = lerp([1.24, 1.368, 1.309][i], 0.009, u) - 0.11 * sin(u * PI)
      for (const tighten of stays) tighten()
    }
  })
}

function fitting(root, g, mat, id) {
  const { x, y, z, role } = spots[id]
  const base = group(g, x, y, z),
    handle = group(root, x, y, z)
  const c = role ? teal : scarlet
  const high = id === 'socket' || id === 'pin'
  const r = high ? 0.67 : 0.844
  cylinder(base, ink, steel, 0, 0.019, 0, r, 0.059, r + 0.071, 42)
  cylinder(base, iron, paint, 0, 0.055, 0, r - 0.067, 0.059, r + 0.021, 42)
  hoop(base, gold, brass, 0, 0.076, 0, r - 0.073, 0.041).rotation.x = PI / 2
  for (let j = 0; j < 8; j++) {
    const a = ((j + 0.5) * PI) / 4
    cylinder(base, tin, polished, r * 0.77 * sin(a), 0.084, r * 0.77 * cos(a), 0.034, 0.032, 0.038, 6)
  }
  if (id === 'slot') {
    handle.position.z -= 0.39
    handle.position.y += 0.211
    for (const s of [-1, 1]) {
      box(base, iron, paint, 0.497 * s, 0.16, -0.36, 0.22, 0.258, 0.34, 0.076)
      cylinder(base, gold, brass, 0.478 * s, 0.201, -0.39, 0.087, 0.319).rotation.z = PI / 2
      box(handle, gold, brass, 0.33 * s, 0, 0.336, 0.106, 0.137, 0.81, 0.052)
    }
    box(handle, c, paint, 0, 0, 0.797, 1.13, 0.186, 0.293, 0.082)
    for (let j = -2; j <= 2; j++)
      box(handle, 0xcb6436, paint, 0.173 * j, 0.086, 0.797, 0.042, 0.026, 0.184, 0.012)
    box(base, ink, steel, 0, 0.106, 0, 0.481, 0.051, 0.824, 0.024)
  } else if (id === 'fork') {
    handle.position.y += 0.205
    cylinder(base, gold, brass, 0, 0.169, 0, 0.135, 0.931).rotation.z = PI / 2
    box(handle, chrome, polished, 0, 0, 0.448, 0.205, 0.111, 1.35, 0.055)
    box(handle, chrome, polished, 0, 0, -0.341, 0.922, 0.117, 0.39, 0.058)
    for (let i = 0; i < 4; i++) {
      const dx = (i - 1.5) * 0.248
      pipe(handle, chrome, polished, 0.058, [
        [dx, 0, -0.486],
        [dx, 0.014, -0.771],
        [dx, 0.12, -1.158],
      ])
    }
    box(handle, c, paint, 0, 0, 0.911, 0.357, 0.192, 0.924, 0.096)
    for (const dz of [0.621, 1.223]) box(handle, gold, brass, 0, 0, dz, 0.371, 0.221, 0.065, 0.032)
  } else if (id === 'socket') {
    cylinder(handle, c, paint, 0, 0.12, 0, 0.464, 0.199, 0.481, 40)
    for (const r of [0.19, 0.368]) hoop(handle, gold, brass, 0, 0.227, 0, r, 0.023).rotation.x = PI / 2
    cylinder(handle, iron, steel, 0, 0.211, 0, 0.133, 0.072, 0.156)
  } else {
    for (const s of [-1, 1]) box(base, tin, steel, 0.294 * s, 0.222, 0, 0.149, 0.327, 0.349, 0.051)
    cylinder(handle, chrome, polished, -0.052, 0.269, 0, 0.106, 1.24).rotation.z = PI / 2
    hoop(handle, gold, brass, 0.486, 0.436, 0, 0.245, 0.059).rotation.y = PI / 2
    box(handle, c, paint, 0, 0.257, 0, 0.356, 0.269, 0.267, 0.128)
  }
  bake(handle, mat)
  // A little inset lamp under a frosted brass bezel, not a floating waypoint.
  const light = new T.MeshStandardMaterial({ color: 0x9e6336, roughness: 0.34, metalness: 0.4 })
  const bulb = new T.Mesh(new T.TorusGeometry(r - 0.158, 0.037, 7, 48), light)
  root.add(bulb)
  bulb.rotation.x = PI / 2
  bulb.position.set(x, y + 0.085, z)
  return (u, t, active, player) => {
    const hit =
      player.action === 'rattle' && Math.hypot(x - player.x, z - player.z) < 1.5 && Math.abs(y - player.y) < 0.5
    const rebound = hit ? player.actionTime : 0
    const kick = sin(49 * rebound) * rebound
    const glow = active ? 1.55 + 0.53 * sin(4.13 * t) : 0.21
    light.emissive.setHex(u > 0.7 ? 0x44c9ab : 0xffa03a).multiplyScalar(u > 0.7 ? 0.57 : glow)
    if (hit) light.emissive.setHex(0xff2b08).multiplyScalar(0.52 + rebound * 6)
    if (id === 'slot') handle.rotation.x = -0.091 - u * 1.58 + kick * 0.8
    if (id === 'fork') handle.rotation.x = 0.131 - u * 0.66
    if (id === 'socket') handle.position.y = y - u * 0.144 + kick * 0.1
    if (id === 'pin') handle.position.x = x + u * 0.846 + kick * 0.37
  }
}

function skylight(root, rand) {
  // Soft-edged shafts between slats and a single points draw for drifting motes.
  const geo = new T.PlaneGeometry(1, 1)
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) pos.setX(i, pos.getX(i) * (1 - pos.getY(i) * 0.63) - pos.getY(i) * 1.85)
  const beams = []
  for (const [x, z, w] of [
    [-1.82, 2, 2.45],
    [0.13, 2, 1.09],
    [3, -1.43, 2.92],
  ]) {
    beams.push(
      geo
        .clone()
        .scale(w, -floor, 1)
        .translate(x, floor / 2, z)
    )
  }
  const beam = new T.Mesh(
    mergeGeometries(beams),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `varying vec2 v;
      void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `varying vec2 v;
      void main(){
        float side = smoothstep(0.,.42,min(v.x,1.-v.x));
        float fade = smoothstep(0.,.34,v.y)*(1.-smoothstep(.88,1.,v.y));
        gl_FragColor = vec4(1.,.7,.37,side*fade*(.031+.058*v.y));
      }`,
    })
  )
  root.add(beam)
  const particles = new T.BufferGeometry()
  const points = []
  for (let i = 0; i < 131; i++) points.push(rand() * 12 - 6, rand() * 10 - 10, rand() * 9.6 - 5)
  particles.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  const time = { value: 0 }
  const motes = new T.Points(
    particles,
    new T.ShaderMaterial({
      uniforms: { time },
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `uniform float time;
      varying float fade;
      void main(){
        float a=position.x*81.+position.y;
        vec3 p=position+vec3(.26*sin(a+time*.38),.34*cos(a+time*.6),.21*cos(time*.33+a));
        vec4 mv=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp((18.+11.*sin(a))/(-mv.z),1.,8.);
        fade=(.34+.27*sin(time*1.3+a))*smoothstep(.8,4.,-mv.z);
      }`,
      fragmentShader: `varying float fade;
      void main(){
        gl_FragColor=vec4(1.,.75,.39,fade*(1.-smoothstep(.07,.5,length(gl_PointCoord-.5))));
      }`,
    })
  )
  root.add(motes)
  return (t) => {
    time.value = t
  }
}

export function createBin(scene) {
  const root = group(scene),
    rand = randomSequence()
  const film = { value: false }
  const mat = patina(film)
  const walls = group(root),
    g = group(root)
  bucket(walls, rand)
  bake(walls, mat, false)
  scraps(g, rand)
  tower(g)
  const lift = lifter(root, g, mat)
  const ladder = steps(root, g, mat)
  const ids = ['slot', 'fork', 'socket', 'pin']
  const triggers = ids.map((id) => fitting(root, g, mat, id))
  for (const s of [-1, 1])
    pipe(g, s === 1 ? teal : scarlet, paint, 0.052, [
      [2.6 * s, floor + 0.079, 2.26],
      [1.77 * s, floor + 0.066, 1.99],
      [-1.92, floor + 0.06, 1.71 + s * 0.112],
      [-2.71, floor + 0.076, 1.45],
    ])
  bake(g, mat)
  const air = skylight(root, rand)
  const start = {}
  let last = -1
  return (s, t, movieMode = false) => {
    root.visible = movieMode || s.players.some((p) => p.z > -16)
    if (!root.visible) return
    film.value = movieMode
    const flags = movieMode ? {} : s.flags
    const phase = (key, duration, delay = 0) => {
      if (!flags[key]) {
        delete start[key]
        return 0
      }
      if (start[key] === undefined || last > t) start[key] = last < 0 || s.cp > 0 ? t - 2 : t
      return smoothstep(t - start[key], delay, duration + delay)
    }
    lift(phase('open', 0.44))
    ladder.forEach((step, i) => step(phase('ladder', 0.32, 0.092 * i)))
    triggers.forEach((trigger, i) =>
      trigger(phase(i === 3 ? 'ladder' : ids[i], 0.21), t, i < 2 || flags.open, s.players[i % 2])
    )
    air(t)
    last = t
  }
}
