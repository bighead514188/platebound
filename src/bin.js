import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { atlasTexture } from './materials.js'
import { binClimb, binObstacles, binRadius, binStations } from './bin-level.js'
const surfaces = Object.fromEntries(binClimb.map((q) => [q.id, q]))
const spots = Object.fromEntries(binStations.map((q) => [q.id, q]))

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
  const subject = { value: V() }
  mat.onBeforeRender = (_, scene, camera) => {
    const focus = camera.userData.binTarget
    if (focus) subject.value.copy(focus)
    else subject.value.copy(camera.position).sub(V(0, 4, 5.25))
  }
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.subject = subject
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
      'uniform sampler2D stock; uniform bool story; uniform vec3 subject; varying vec3 coating,eye; varying vec2 paperUV;\n' +
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
      // A separate sight line for each local player. The cardboard beneath
      // someone's feet stays solid even when their partner is five metres lower.
      vec3 sight = cameraPosition-subject-vec3(0.,.88,0.);
      vec3 dir = normalize(sight);
      float along = dot(dir,eye);
      float radius = length(eye-dir*along);
      float gap = length(sight)-along;
      float overlap = smoothstep(.36,1.4,gap);
      float region = 1.-smoothstep(1.06,2.4,radius);
      float alpha = max(1.-smoothstep(1.32,2.4,along),overlap*region);
      alpha *= smoothstep(.13,.39,cameraPosition.y-eye.y-subject.y);
      // During the drop the narrow portrait lens passes the near lip.
      // Keep the opposite rim and every part of the crane shot intact.
      vec3 p=cameraPosition-eye;
      if (story && cameraPosition.y < 3. && p.z > 6.5 && p.y > -.49) discard;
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
      float base = 1.-smoothstep(-10.4,-9.62,p.y);
      float edge = smoothstep(6.8,8.55,length(p.xz));
      vec2 stack = vec2(abs(p.x),p.z);
      float tower=length(max(abs(stack-vec2(4.8,-2.75))-vec2(1.74,1.38),vec2(0.)));
      tower=min(tower,length(max(abs(stack-vec2(0.,-2.75))-vec2(1.89,1.42),vec2(0.))));
      tower=min(tower,length(max(abs(stack-vec2(4.9,1.05))-vec2(1.54,1.22),vec2(0.))));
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
  const [l, r, a, b, c] = binObstacles
  for (const q of [l, r]) {
    const core = group(g, q.x, q.y + 0.78, q.z)
    core.scale.setScalar(0.72)
    apple(core, 0, 0, 0, q.x > 0 ? 0.28 : -0.21)
  }
  for (const q of [a, b]) cup(g, q.x, q.y + 0.76, q.z, q.x > 0 ? -0.8 : 1.2)
  const peel = group(g, c.x, c.y + 0.19, c.z)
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
      r = 7.87 + rand() * 0.32
    const x = r * sin(a),
      z = -r * cos(a)
    if (binObstacles.some((q) => Math.hypot(q.x - x, q.z - z) < q.r + 0.46)) continue
    const o = group(g, x, floor + 0.1, z)
    o.scale.setScalar(0.43)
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
    [2.63, -0.49, 0.68],
    [-0.73, 1.16, -0.87],
    [2.3, -4.74, -0.63],
  ]) {
    const slip = decal(g, 4, x, floor + 0.044, z, 0.91, 1.47)
    slip.rotation.set(-PI / 2, 0, a)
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

// Bent brass, pressed sheet and lacquer are shared across the three assemblies.
// Every moving piece is baked once and driven from the replicated apparatus.
const sides = [-1, 1]
const sideId = (id, side) => id + (side > 0 ? 'R' : '')
const enamel = (side) => (side > 0 ? teal : scarlet)
function chevron(g, x, y, z, angle, size, c = bone) {
  const mark = group(g, x, y, z)
  mark.rotation.y = angle
  for (const s of sides)
    box(mark, c, paint, 0.29 * size * s, 0, 0, 0.76 * size, 0.022, 0.174 * size).rotation.y = -s * 0.6
}
function bolt(g, x, y, z, r = 0.05) {
  cylinder(g, ink, steel, x, y, z, r * 1.27, 0.023, r * 1.27, 9)
  cylinder(g, chrome, polished, x, y + 0.017, z, r, 0.029, r, 6)
}
function halo(g, x, y, z, r) {
  const light = new T.MeshStandardMaterial({ color: 0xb8723a, roughness: 0.3, metalness: 0.5 })
  const bulb = new T.Mesh(new T.TorusGeometry(r, 0.04, 7, 48), light)
  g.add(bulb)
  bulb.rotation.x = PI / 2
  bulb.position.set(x, y, z)
  return (t, active, powered = 0, error = 0) => {
    bulb.visible = !!active
    if (!active) return
    const glow = 1.58 + 0.61 * sin(t * 4)
    light.emissive
      .setHex(powered > 0.01 ? 0x51ffd1 : 0xff8b24)
      .multiplyScalar(powered > 0.01 ? 0.31 + 1.25 * powered : glow)
    if (error > 0) light.emissive.setHex(0xff360c).multiplyScalar(0.52 + error * 6)
  }
}
function basePlate(g, c, r) {
  cylinder(g, ink, steel, 0, 0.012, 0, r + 0.04, 0.049, r + 0.07, 42)
  cylinder(g, c, paint, 0, 0.04, 0, r, 0.028, r + 0.023, 42)
  hoop(g, gold, brass, 0, 0.055, 0, r - 0.02, 0.024, 42).rotation.x = PI / 2
  for (let j = 0; j < 8; j++) {
    const a = ((j + 0.5) * PI) / 4
    bolt(g, r * 0.925 * sin(a), 0.053, r * 0.925 * cos(a), 0.031)
  }
}
function backlash(p, q) {
  return p.action === 'rattle' && Math.hypot(q.x - p.x, q.z - p.z) < 1.52 && Math.abs(q.y - p.y) < 0.5
    ? p.actionTime
    : 0
}
function coil(g, x, z, r, turns, wire) {
  const points = []
  const steps = 12 * turns
  for (let j = 0; j <= steps; j++) {
    const a = (2 * PI * j) / 12
    points.push([x + r * cos(a), j / steps, z + r * sin(a)])
  }
  pipe(g, tin, polished, wire, points)
  cylinder(g, iron, steel, x, 0.5, z, 0.32 * r, 1)
}
function lidLift(root, g, mat, side) {
  const { x, y, z, w, d } = surfaces[sideId('lid', side)]
  const lid = group(root, x, y, z)
  const color = enamel(side)
  box(lid, color, paint, 0, -0.12, 0, w, 0.24, d, 0.12)
  box(lid, chrome, polished, 0, -0.063, 0, w, 0.056, d, 0.026)
  box(lid, color, paint, 0, -0.025, 0, w - 0.18, 0.052, d - 0.18, 0.025)
  for (const s of sides) {
    box(g, iron, steel, x + 1.09 * s, floor + 0.04, z, 0.6, 0.1, 2.25, 0.04)
    for (const b of sides) {
      bolt(lid, 1.22 * s, 0, 0.89 * b, 0.066)
      cylinder(g, gold, brass, x + 1.09 * s, floor + 0.084, z + b * 0.73, 0.276, 0.07)
    }
    for (let j = -3; j <= 3; j++) box(lid, iron, steel, s * 0.996, 0.001, j * 0.211, 0.43, 0.036, 0.103, 0.017)
  }
  chevron(lid, 0, 0.021, -0.32, 0, 0.82)
  chevron(lid, 0, 0.021, 0.15, 0, 0.82)
  bake(lid, mat)
  const spring = group(root, x, floor + 0.087, z)
  for (const s of sides) for (const j of sides) coil(spring, s * 1.09, j * 0.73, 0.213, 4, 0.048)
  // A folded accordion skirt occupies the solid volume between the guides.
  for (let k = 0; k < 6; k++) {
    box(
      spring,
      k % 2 ? 0x625a46 : 0xad9674,
      paper,
      0,
      (k + 0.5) / 6,
      0,
      k % 2 ? 2.5 : 2.6,
      1 / 6,
      k % 2 ? 1.86 : 1.96,
      0.067
    )
  }
  bake(spring, mat)
  return (u) => {
    const travel = u + 0.087 * sin(PI * u) * sin(PI * u * 2)
    lid.position.y = lerp(floor + 0.25, y, travel)
    spring.scale.y = Math.max(0.012, lid.position.y - floor - 0.31)
  }
}
function clasp(root, g, mat, side) {
  const id = side < 0 ? 'slot' : 'fork'
  const q = spots[id],
    { x, y, z, r } = q
  const base = group(g, x, y, z)
  basePlate(base, enamel(side), r + 0.053)
  const lamp = halo(root, x, y + 0.063, z, r - 0.108)
  const arm = group(root, x, y + 0.08, z)
  if (side < 0) {
    // Matching V-shaped lips accept the folded bread. The sliding cheek
    // retracts as soon as pressure leaves, unless the second catch has gone.
    box(base, ink, steel, 0, 0.068, 0, 0.82, 0.043, 1.17, 0.021)
    for (const k of sides) {
      const jaw = group(k < 0 ? base : arm, k * 0.564, k < 0 ? 0.074 : 0, 0)
      box(jaw, gold, brass, 0, 0, 0, 0.207, 0.147, 1.099, 0.064)
      for (let j = -2; j <= 2; j++) box(jaw, iron, steel, 0, 0.068, 0.19 * j, 0.142, 0.033, 0.046)
      box(jaw, bone, paint, -k * 0.13, 0.032, 0, 0.063, 0.06, 1.06, 0.027)
      box(base, scarlet, paint, k * 0.155, 0.092, -0.014, 0.15, 0.032, 0.86, 0.015).rotation.y = -0.265 * k
      box(base, bone, paper, k * 0.145, 0.114, -0.013, 0.045, 0.016, 0.84).rotation.y = -0.265 * k
    }
  } else {
    arm.position.z -= 0.515
    arm.position.y += 0.057
    cylinder(base, gold, brass, 0, 0.117, -0.515, 0.104, 0.971).rotation.z = PI / 2
    box(arm, chrome, polished, 0, 0, 0.472, 0.21, 0.107, 1.005, 0.051)
    box(arm, chrome, polished, 0, 0, -0.226, 0.858, 0.135, 0.463, 0.066)
    for (let i = 0; i < 4; i++) {
      const dx = (i - 1.5) * 0.238
      pipe(arm, chrome, polished, 0.06, [
        [dx, 0, -0.34],
        [dx, 0.008, -0.724],
        [dx, 0.125, -1.155],
      ])
    }
    box(arm, teal, paint, 0, 0, 0.755, 0.327, 0.127, 0.862, 0.062)
    for (const dz of [0.345, 1.105]) box(arm, gold, brass, 0, 0, dz, 0.342, 0.145, 0.048, 0.018)
    box(arm, ink, steel, 0, 0.055, 0.725, 0.152, 0.023, 0.621, 0.011)
  }
  bake(arm, mat)
  const lid = surfaces[sideId('lid', side)]
  pipe(g, enamel(side), paint, 0.058, [
    [x + side * 0.411, y + 0.043, z - 0.48],
    [x + side * 0.806, y + 0.089, z - 0.571],
    [lid.x - side * 0.762, y + 0.093, lid.z + 0.9],
    [lid.x, y + 0.067, lid.z],
  ])
  for (const zz of [1.38, 1.537])
    pipe(g, zz === 1.38 ? iron : gold, brass, 0.051, [
      [x, y + 0.04, z - 1.06],
      [x - side * 0.332, y + 0.05, zz + 0.067],
      [0, y + 0.05, zz],
    ])
  return (t, p, f, u) => {
    const hit = backlash(p, q)
    lamp(t, !f.open, +!!f[id], hit)
    const kick = sin(49 * hit) * hit
    if (side < 0) arm.position.x = x - 0.093 * u + 0.24 * kick
    else arm.rotation.x = -0.052 + 0.117 * u + 0.084 * (f.pry || 0) + 0.35 * kick
  }
}

function can(g, side) {
  const { x, y, z, w, d } = surfaces[sideId('tin', side)]
  const o = group(g, x, y, z)
  o.scale.set(w / 3.25, 2.6 / 2.56, d / 2.54)
  const label = side < 0 ? 0 : 2
  box(o, side < 0 ? scarlet : 0xe7a12c, paper, 0, -1.282, 0, 3.18, 2.5, 2.46, 0.395)
  for (const y of [-0.09, -2.47]) {
    box(o, tin, steel, 0, y, 0, 3.22, 0.16, 2.5, 0.077)
    box(o, chrome, polished, 0, y - 0.04, 0, 3.25, 0.062, 2.54, 0.028)
  }
  for (const y of [-0.23, -0.315, -2.26, -2.35]) box(o, gold, brass, 0, y, 0, 3.176, 0.056, 2.453, 0.02)
  decal(o, label, 0, -1.26, 1.251, 2.33, 1.87)
  for (const s of sides) decal(o, label, s * 1.599, -1.27, 0, 1.84, 1.7).rotation.y = (s * PI) / 2
  for (const r of [0.83, 0.75, 0.5]) {
    const ring = hoop(o, 0x717471, steel, 0, -0.009, 0, r, 0.025, 46)
    ring.scale.x = 1.34
    ring.rotation.x = PI / 2
  }
  for (const s of sides) for (const k of sides) bolt(o, s * 1.36, -0.003, k * 0.942)
}

function gear(g, r, depth, teeth) {
  cylinder(g, gold, brass, 0, 0, 0, r, depth, r, teeth * 2)
  for (let j = 0; j < teeth; j++) {
    const tooth = group(g)
    tooth.rotation.y = (j * 2 * PI) / teeth
    box(tooth, gold, brass, 0, 0, r, (r * PI) / teeth, depth, 0.246 * r, 0.01)
  }
  cylinder(g, iron, steel, 0, depth * 0.42, 0, r * 0.75, depth * 0.43)
  cylinder(g, gold, brass, 0, depth * 0.55, 0, r * 0.34, 0.52 * depth)
  for (let i = 0; i < 5; i++) {
    const spoke = group(g)
    spoke.rotation.y = (2 * PI * i) / 5
    box(spoke, gold, brass, 0, 0.58 * depth, 0.5 * r, 0.17 * r, 0.325 * depth, 0.64 * r)
    bolt(spoke, 0, depth * 0.738, r * 0.622, 0.061 * r)
  }
}
// An old tin key drives a ratchet on the opposite can. The tread, axle,
// hoist lines and unfolded milk carton share the exact same travel.
function ratchet(root, g, mat) {
  for (const side of sides) can(g, side)
  const tinL = surfaces.tin,
    pin = spots.pin
  const wheel = group(root, pin.x, pin.y + 0.032, pin.z)
  const casing = group(g, pin.x, pin.y, pin.z)
  basePlate(casing, teal, pin.r + 0.07)
  gear(wheel, 0.555, 0.071, 15)
  cylinder(wheel, ink, steel, 0, 0.074, 0, 0.117, 0.04)
  bake(wheel, mat)
  const latch = group(root, pin.x + 0.03, pin.y + 0.097, pin.z - 0.937)
  box(latch, chrome, polished, 0, 0, 0.046, 0.148, 0.109, 0.622, 0.04)
  hoop(latch, gold, brass, 0, 0, -0.174, 0.207, 0.042).rotation.x = PI / 2
  box(latch, teal, paint, 0, 0.05, 0.044, 0.159, 0.038, 0.361, 0.019)
  bake(latch, mat)
  for (const s of sides) box(casing, iron, steel, s * 0.139, 0.051, -0.76, 0.132, 0.159, 0.295, 0.039)
  const keyLight = halo(root, pin.x, pin.y + 0.076, pin.z, 0.765)
  const track = group(g, tinL.x, tinL.y, tinL.z)
  const travel = spots.drumEnd.x - spots.drumStart.x
  box(track, scarlet, paint, 0, 0.005, 0, 3.11, 0.059, 1.691, 0.03)
  box(track, ink, steel, 0, 0.025, 0, 2.84, 0.029, 1.206, 0.013)
  for (let i = -5; i <= 5; i++) {
    cylinder(track, i % 2 ? 0xa7845a : gold, brass, i * 0.245, -0.059, 0, 0.111, 1.145, 0.111, 12).rotation.x =
      PI / 2
  }
  for (const side of sides) {
    box(track, gold, brass, 0, 0.043, side * 0.737, 3.01, 0.045, 0.048, 0.021)
    for (let j = 0; j < 6; j++) bolt(track, (j - 2.5) * 0.534, 0.032, side * 0.64, 0.032)
  }
  // Rolled edge embossed in the tin, followed by two stamped teeth.
  const spiral = []
  for (let j = 0; j <= 44; j++) {
    const angle = j * 0.27,
      r = 0.067 + 0.0073 * j
    spiral.push([-0.949 + r * cos(angle), 0.067, r * sin(angle)])
  }
  pipe(track, bone, paint, 0.044, spiral)
  for (let i = 0; i < 3; i++) chevron(track, -0.226 + i * 0.507, 0.07, 0, -PI / 2, 0.633)
  const wheelLight = halo(root, spots.drumStart.x, tinL.y + 0.067, tinL.z, 0.493)
  const indicator = group(root, spots.drumStart.x, tinL.y + 0.062, tinL.z)
  for (const s of sides) {
    box(indicator, teal, paint, 0, 0, 0.71 * s, 0.21, 0.076, 0.198, 0.036)
    box(indicator, bone, paint, 0, 0.044, 0.71 * s, 0.054, 0.026, 0.175, 0.012)
  }
  bake(indicator, mat)

  const q = surfaces.carton
  const shaftZ = tinL.z - tinL.d / 2 - 0.26,
    shaftY = tinL.y - 0.405
  const shaft = group(root, 0, shaftY, shaftZ)
  cylinder(shaft, iron, steel, 0, 0, 0, 0.111, 11.3).rotation.z = PI / 2
  const cords = []
  for (const side of sides) {
    const x = side * (q.w / 2 - 0.256)
    const high = q.y + 0.323
    box(g, iron, steel, x, (high + floor) / 2, shaftZ, 0.163, high - floor, 0.167, 0.04)
    for (const yy of [floor + 0.22, shaftY, high]) {
      box(g, chrome, steel, x, yy, shaftZ, 0.334, 0.276, 0.237, 0.028)
      cylinder(g, gold, brass, x, yy, shaftZ, 0.156, 0.47).rotation.z = PI / 2
    }
    // The cord exits the rear key, wraps around a delivery pulley and
    // comes back down to the crimped rear seam of the empty carton.
    const cZ = shaftZ + 0.191
    cylinder(g, 0xcba263, paper, x, (high + shaftY) / 2, shaftZ - 0.177, 0.034, high - shaftY)
    cylinder(g, iron, steel, x, high, shaftZ, 0.176, 0.183).rotation.z = PI / 2
    hoop(g, 0xcba263, paper, x, high, shaftZ, 0.185, 0.032).rotation.y = PI / 2
    const cord = group(root, x, high, cZ)
    cylinder(cord, 0xcba263, paper, 0, -0.5, 0, 0.034, 1)
    bake(cord, mat, false)
    cords.push(cord)
    for (const hub of [x, side * 4.79]) {
      for (const edge of sides)
        cylinder(shaft, chrome, polished, hub + edge * 0.19, 0, 0, 0.29, 0.052).rotation.z = PI / 2
      for (let k = -3; k <= 3; k++)
        hoop(shaft, 0xc99451, paper, hub + k * 0.047, 0, 0, 0.201, 0.027).rotation.y = PI / 2
      box(shaft, scarlet, paint, hub, 0, 0.223, 0.312, 0.071, 0.04)
    }
    const end = group(shaft, side * 5.33, 0, 0)
    end.rotation.z = (-PI / 2) * side
    gear(end, 0.392, 0.131, 12)
    const drive = side * 4.8
    box(g, iron, steel, drive, shaftY, -4.139, 1.42, 0.446, 0.492, 0.081)
    cylinder(g, gold, brass, drive, shaftY + 0.189, -4.104, 0.133, 0.448)
    box(g, iron, steel, drive, tinL.y - 0.034, -3.914, 0.376, 0.135, 0.866, 0.054)
    for (const s of sides) bolt(g, drive + s * 0.113, tinL.y + 0.026, -4.095, 0.037)
  }
  bake(shaft, mat)
  const milk = group(root, q.x, floor, q.z)
  const o = group(milk, 0, q.thickness, 0)
  o.scale.set(q.w / 2.957, q.thickness / 3.93, q.d / 2.352)
  box(o, 0xe9cd93, paper, 0, -1.97, 0, 2.95, 3.93, 2.34, 0.09)
  box(o, 0x304951, paint, 0, -3.68, 0, 2.957, 0.416, 2.352, 0.044)
  decal(o, 1, 0, -1.73, 1.181, 2.882, 2.934)
  decal(o, 1, 1.48, -1.84, 0, 2.27, 2.98).rotation.y = PI / 2
  decal(o, 4, -1.479, -1.95, 0, 1.65, 2.24).rotation.y = -PI / 2
  for (const s of sides) {
    box(o, 0xffebbb, paper, 0, 0.003, s * 0.56, 2.931, 0.024, 1.076)
    for (let j = 0; j < 2; j++)
      box(o, 0xc5af7d, paper, 1.12 * s, 0.021, j ? 0.53 : -0.53, 0.026, 0.013, 1.23).rotation.y =
        (j ? 0.54 : -0.54) * s
    box(o, gold, brass, 1.28 * s, -0.058, -1.16, 0.236, 0.158, 0.139, 0.032)
    for (let j = 0; j < 6; j++) box(o, 0xe4c58e, paper, 1.48 * s, -0.58 - j * 0.533, 0, 0.046, 0.04, 2.29)
    // Orient the pressed flaps toward the next jump, behind the camera.
    chevron(o, 0.575 * s, 0.035, 0.504, PI, 0.51, 0x355b77)
  }
  box(o, 0x345876, paper, 0, 0.027, 0, 2.925, 0.028, 0.145)
  bake(milk, mat)
  return (t, s, f, u) => {
    const wind = f.wind || 0
    const b = s.players[0]
    // Without the pin the pawl skips teeth. The dial falls back to its
    // zero stop, and neither the cable nor the carton gains height.
    const free = !f.pin && b.floor === 'tin' && b.form === 'roll' && Math.abs(b.z - tinL.z) < 0.78
    const slip = free ? Math.min(1, Math.max(0, b.vx) / 4) * Math.abs(sin(20 * t)) : 0
    keyLight(t, f.open && !f.wound, +!!f.pin, backlash(s.players[1], pin) + slip * 0.26)
    wheelLight(t, f.open && !f.wound, wind, backlash(b, spots.drumStart) + slip * 0.26)
    latch.position.z = pin.z - 1.127 + 0.223 * u - 0.066 * slip
    wheel.rotation.y = -wind * 5.87 - slip * 0.172
    indicator.position.x = spots.drumStart.x + travel * wind + 0.092 * slip
    shaft.rotation.x = -wind * 15 - slip * 0.35
    const rise = lerp(0.45, q.thickness, wind)
    milk.scale.y = rise / q.thickness
    for (const cord of cords) cord.scale.y = cord.position.y - floor - rise
  }
}
// The spring tray hangs from two stays above the twin catches. A failed
// impulse runs out on the brass arc, so the partner can see its timing.
function pressureTray(root, g, mat) {
  const { x, y, z, w, d } = surfaces.tray
  // A carriage hinged to the front rim leaves the opening clear while
  // ingredients fall. It travels on twin runners as the ratchet turns.
  const frame = group(root, x, y, z + d / 2)
  const tray = group(frame, 0, 0, -d / 2)
  box(tray, teal, paint, 0, -0.181, 0, w, 0.354, d, 0.161)
  box(tray, chrome, polished, 0, -0.078, 0, w, 0.068, d, 0.033)
  box(tray, iron, steel, 0, -0.03, 0, w - 0.179, 0.046, d - 0.172, 0.023)
  box(tray, gold, brass, 0, -0.219, d / 2, 0.482, 0.197, 0.094, 0.04)
  for (let j = -3; j <= 3; j++) box(tray, ink, steel, j * 0.061, -0.214, d / 2 + 0.046, 0.024, 0.109, 0.015)
  const feet = []
  for (const side of sides) {
    const plate = spots[sideId('socket', side)]
    const color = enamel(side)
    const start = side * (w / 2 - 0.14)
    const rx = side * (w / 2 - 0.104)
    const stop = Math.sqrt(R * R - rx * rx) - 0.19
    const n = z + d / 2
    const span = stop - n
    cylinder(g, chrome, polished, rx, y - 0.238, n + 0.5 * span, 0.076, span + 0.2).rotation.x = PI / 2
    for (const dz of [0.07, span - 0.09]) {
      box(g, iron, steel, rx, y - 0.239, n + dz, 0.31, 0.371, 0.212, 0.093)
      cylinder(g, gold, brass, rx, y - 0.243, n + dz, 0.139, 0.313).rotation.x = PI / 2
    }
    pipe(g, 0xc29758, brass, 0.044, [
      [rx, y - 0.16, n + 0.062],
      [side * 4.94, y + 0.141, z + 2.993],
      [side * 6.11, y + 0.823, z + 4.55],
    ])
    box(g, iron, steel, side * 6.11, y + 0.823, z + 4.55, 0.34, 0.51, 0.347, 0.044)
    cylinder(g, gold, brass, side * 6.11, y + 0.823, z + 4.55, 0.132, 0.426).rotation.x = PI / 2
    cylinder(tray, chrome, polished, rx, -0.193, d / 2, 0.144, 0.308).rotation.z = PI / 2
    for (const k of sides) bolt(tray, start, 0.003, 1.14 * k, 0.054)
    const detent = group(frame, side * 2.747, 0.024, -d / 2)
    for (const k of sides) chevron(detent, 0, 0, k * 0.336, (-side * PI) / 2, 0.511)
    bake(detent, mat)
    const base = group(tray, plate.x, 0, 0)
    cylinder(base, ink, steel, 0, -0.02, 0, 1.128, 0.056, 1.172, 48)
    hoop(base, gold, brass, 0, 0.016, 0, 1.092, 0.04, 42).rotation.x = PI / 2
    for (let j = 0; j < 18; j++) {
      const tick = group(base)
      tick.rotation.y = (j * PI) / 9
      box(tick, j % 3 ? tin : bone, steel, 0, 0.029, 1.012, j % 3 ? 0.024 : 0.041, 0.043, j % 3 ? 0.086 : 0.124)
    }
    const cap = group(frame, plate.x, 0, -d / 2)
    cylinder(cap, color, paint, 0, 0.018, 0, 0.896, 0.103, 0.928, 46)
    hoop(cap, bone, paint, 0, 0.073, 0, 0.764, 0.028, 38).rotation.x = PI / 2
    for (const k of sides) {
      bolt(cap, 0.552 * k, 0.073, 0.341, 0.035)
      bolt(cap, 0.552 * k, 0.073, -0.341, 0.035)
    }
    // Opposing chevrons and a compressed spring embossed into the enamel.
    chevron(cap, 0, 0.081, -0.414, 0, 0.519)
    chevron(cap, 0, 0.081, 0.414, PI, 0.519)
    const wire = []
    for (let i = 0; i < 6; i++) wire.push([(i % 2 ? 1 : -1) * 0.257, 0.087, (i - 2.5) * 0.078])
    pipe(cap, bone, paint, 0.031, wire)
    bake(cap, mat)
    const lamp = halo(frame, plate.x, 0.064, -d / 2, 0.934)
    const meter = group(frame, plate.x, 0.071, -d / 2)
    const meterMat = new T.MeshStandardMaterial({ color: 0xfff5cd, emissive: 0x65ffd4, emissiveIntensity: 1.4 })
    // The ring has one strip of 48 quads, so the draw range is a genuine
    // countdown around the rim rather than a change to its cross-section.
    const arc = new T.Mesh(new T.RingGeometry(1.135, 1.211, 48), meterMat)
    meter.add(arc)
    arc.rotation.x = -PI / 2
    arc.rotation.z = PI / 2
    feet.push((s, t, f) => {
      const duration = (side < 0 ? f.springL : f.springR) || 0
      const pressure = f.socket ? 1 : duration / 1.12
      const active = f.wound && !f.ladder
      detent.visible = !!f.ladder
      const error = backlash(s.players[plate.role], plate)
      lamp(t, active, pressure, error)
      arc.visible = !!active && pressure > 0
      arc.geometry.setDrawRange(0, Math.floor(48 * pressure) * 6)
      cap.position.y = -(f.socket ? 0.049 : 0.055 * pressure) + sin(49 * error) * error * 0.07
    })
  }
  bake(tray, mat)
  return (s, t, f, movieMode) => {
    frame.visible = !movieMode
    const wind = f.wind || 0
    frame.position.z = lerp(7.445, z + d / 2, smoothstep(wind, 0, 1))
    frame.rotation.x = lerp(1.53, 0, smoothstep(wind, 0.14, 0.97))
    for (const update of feet) update(s, t, f)
  }
}

// A second run wraps around BOTH sides of the bin. Each first pair swings
// inward from the side walls. The last pair faces the counter over the rim.
function linkage(g, side) {
  // One release cable from each pressure plate to the shelf hinges.
  // The clips follow the rounded wall, keeping the rope off the footholds.
  const radius = R - 0.28
  const cable = []
  for (let j = 0; j <= 21; j++) {
    const a = lerp(2.34, 0.351, j / 21)
    const x = side * radius * sin(a),
      z = -radius * cos(a)
    const y = lerp(-4.38, -1.47, j / 21) + 0.071 * sin(j * 1.8)
    cable.push([x, y, z])
    if (j % 3 === 0) {
      const saddle = group(g, x, y, z)
      saddle.rotation.y = -a * side
      box(saddle, iron, steel, 0, 0, -0.139, 0.188, 0.313, 0.305, 0.038)
      box(saddle, gold, brass, 0, 0, 0.037, 0.151, 0.233, 0.059, 0.028)
      for (const sign of sides)
        cylinder(saddle, ink, steel, 0, 0.082 * sign, 0.066, 0.02, 0.023, 0.021, 7).rotation.x = PI / 2
    }
  }
  pipe(g, enamel(side), paint, 0.063, cable)
  for (const [n, id] of [
    [6, 'foldout'],
    [12, 'wrap'],
    [20, 'crate'],
  ]) {
    const q = surfaces[sideId(id, side)]
    const { x, y, z, w, d } = q
    const end = id === 'crate' ? [x, y - 0.127, z - d / 2] : [x + (w / 2) * side, y - 0.136, z]
    const a = cable[n]
    const m = a.map((v, i) => 0.5 * (v + end[i]))
    m[1] -= 0.15
    pipe(g, gold, brass, 0.05, [a, m, end])
    sphere(g, gold, brass, ...a, 0.149)
    cylinder(g, iron, steel, ...end, 0.179, 0.288).rotation[id === 'crate' ? 'z' : 'x'] = PI / 2
  }
}
function step(root, g, mat, id, index, side) {
  const { x, y, z, w, d } = surfaces[sideId(id, side)]
  const back = index === 2
  const px = back ? x : x + (side * w) / 2,
    pz = back ? z - d / 2 : z
  const pivot = group(root, px, y, pz)
  const o = group(pivot, x - px, 0, z - pz)
  if (index === 0) {
    box(o, 0x7b381c, paint, 0, -0.14, 0, w, 0.28, d, 0.12)
    box(o, gold, brass, 0, -0.051, 0, w, 0.059, d, 0.028)
    box(o, 0x7f4625, paint, 0, -0.009, 0, w - 0.135, 0.025, d - 0.12, 0.01)
    for (let j = -3; j <= 3; j++) box(o, 0xce8944, brass, j * 0.323, -0.014, 0, 0.167, 0.073, d * 0.765, 0.033)
    // Fine raised enamel cleats point toward the next parcel.
    for (const a of [-0.354, 0.129]) chevron(o, 0, 0.039, a, 0.082 * side, 0.817)
  } else if (index === 1) {
    box(o, 0xc58028, paper, 0, -0.233, 0, w, 0.446, d, 0.15)
    decal(o, 2, 0, -0.003, 0, w - 0.195, d - 0.176).rotation.x = -PI / 2
    for (const s of sides) {
      box(o, 0xb54c22, paper, s * 1.03, -0.22, 0, 0.18, 0.472, d + 0.012, 0.061)
      for (let j = 0; j < 3; j++) box(o, gold, paper, s * 1.287, -0.156 + j * 0.054, 0, 0.067, 0.022, d - 0.254)
    }
  } else {
    for (let j = 0; j < 6; j++) {
      const dz = ((j - 2.5) * d) / 6
      box(o, 0xffd595, lumber, 0, -0.083, dz, w, 0.164, d / 6 - 0.029, 0.021)
      for (const s of sides) cylinder(o, iron, steel, 1.123 * s, 0.002, dz, 0.036, 0.018, 0.039, 8)
    }
    for (const s of sides) {
      box(o, 0xdda566, lumber, 1.119 * s, -0.273, 0, 0.262, 0.248, d, 0.032)
      box(o, 0xe4ad69, lumber, 0, -0.282, 0.945 * s, w - 0.08, 0.221, 0.171, 0.04)
    }
    decal(o, 5, 0, 0.011, -0.084, 1.545, 1.345).rotation.x = -PI / 2
  }
  // Small steel clevises, pivot pin and diagonal struts stiffen the hinge.
  const length = back ? w : d
  const axle = cylinder(g, chrome, polished, px, y - 0.139, pz, 0.104, length + 0.144)
  if (back) axle.rotation.z = PI / 2
  else axle.rotation.x = PI / 2
  for (const k of sides) {
    const xx = px + (back ? k * w * 0.343 : 0),
      zz = pz + (back ? 0 : k * d * 0.343)
    const wx = back ? xx : side * (Math.sqrt(R * R - zz * zz) - 0.143)
    const wz = back ? -Math.sqrt(R * R - xx * xx) + 0.143 : zz
    box(g, iron, steel, wx, y - 0.52, wz, 0.315, 1.114, 0.317, 0.06)
    for (const offset of [-0.953, -0.183]) {
      pipe(g, offset < -0.4 ? iron : tin, steel, 0.065, [
        [wx, y + offset, wz],
        [(xx + wx) / 2, y + (offset - 0.26) / 2, (zz + wz) / 2],
        [xx, y - 0.154, zz],
      ])
    }
    const bearing = cylinder(g, gold, brass, xx, y - 0.138, zz, 0.154, 0.261, 0.154, 9)
    if (back) bearing.rotation.z = PI / 2
    else bearing.rotation.x = PI / 2
    const frontX = back ? k * w * 0.383 : -side * (w / 2 - 0.124)
    const frontZ = back ? d / 2 - 0.114 : k * d * 0.367
    bolt(o, frontX, 0.006, frontZ, 0.047)
  }
  bake(pivot, mat)
  return (u) => {
    // Park the last shelves *down* inside the bin instead of protruding
    // through the kitchen floor. Side panels store in the opposite direction.
    const angle = lerp(1.529, 0, u) - 0.042 * sin(PI * u)
    if (back) pivot.rotation.x = angle
    else pivot.rotation.z = -side * angle
  }
}

export function createBin(scene) {
  const root = group(scene),
    rand = randomSequence()
  const film = { value: false },
    mat = patina(film)
  const walls = group(root),
    g = group(root)
  bucket(walls, rand)
  bake(walls, mat, false)
  scraps(g, rand)
  const arms = sides.map((side) => clasp(root, g, mat, side))
  const lifts = sides.map((side) => lidLift(root, g, mat, side))
  const hoist = ratchet(root, g, mat)
  const springs = pressureTray(root, g, mat)
  for (const side of sides) linkage(g, side)
  const stages = ['foldout', 'wrap', 'crate'].map((id, i) =>
    sides.map((side) => step(root, g, mat, id, i, side))
  )
  bake(g, mat)
  const air = skylight(root, rand)
  const start = {}
  let last = -1
  return (s, t, movieMode = false) => {
    root.visible = movieMode || s.players.some((p) => Math.hypot(p.x, p.z) < 19)
    if (!root.visible) return
    film.value = movieMode
    const f = movieMode ? {} : s.flags
    const phase = (key, duration) => {
      if (!f[key]) {
        delete start[key]
        return 0
      }
      if (start[key] === undefined || last > t) start[key] = last < 0 || s.cp > 0 ? t - 2 : t
      return smoothstep(t - start[key], 0, duration)
    }
    arms[0](t, s.players[0], f, phase('slot', 0.15))
    arms[1](t, s.players[1], f, phase('fork', 0.18))
    for (const lift of lifts) lift(f.pry || 0)
    hoist(t, s, f, phase('pin', 0.163))
    springs(s, t, f, movieMode)
    stages.forEach((pair, i) => {
      const u = smoothstep(f.compression || 0, 0.12 * i, 0.76 + 0.12 * i)
      for (const move of pair) move(u)
    })
    air(t)
    last = t
  }
}
