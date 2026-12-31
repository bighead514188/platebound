import * as T from 'three'
import { atlasTexture } from './materials.js'
import { buildHall } from './hall.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

const { PI, sin, cos } = Math
const navy = 0x202a2a,
  enamel = 0x31514c,
  turquoise = 0x51665c,
  tile = 0xcabda2,
  edge = 0xa3855b
const red = 0x7f3325,
  white = 0xf1e9da,
  walnut = 0x754c31,
  oak = 0xab8052,
  brass = 0xe6ae65,
  copper = 0xcb7443
const black = 0x1c2422,
  steel = 0xbac4c2
const smallBall = new T.SphereGeometry(0.5, 9, 6)
const tube = new T.CylinderGeometry(0.5, 0.5, 1, 12)
const drum = new T.CylinderGeometry(0.5, 0.5, 1, 26)
const jar = new T.CylinderGeometry(0.5, 0.5, 1, 18)
const band = new T.CylinderGeometry(0.5, 0.5, 1, 18, 1, true)
const dome = new T.SphereGeometry(0.5, 24, 12)
const ring = new T.TorusGeometry(0.41, 0.085, 6, 14)
const box = new T.BoxGeometry()
const bevel = new RoundedBoxGeometry(1, 1, 1, 1, 0.109)
const shade = new T.CylinderGeometry(0.168, 0.5, 1, 18)
const bowl = new T.CylinderGeometry(0.5, 0.29, 1, 26)
// Turned pottery. The lower plates only need their exposed edge; reserve
// the broad dished well and the fine glaze stripe for the top of the stack.
const turned = (profile, sides) =>
  new T.LatheGeometry(
    profile.map(([x, y]) => new T.Vector2(x, y)),
    sides
  )
const edgeProfile = [
  [0.261, 0],
  [0.358, 0.047],
  [0.485, 0.197],
  [0.501, 0.238],
  [0.481, 0.264],
]
const dishProfile = [...edgeProfile, [0.399, 0.214], [0.311, 0.136], [0.268, 0.119], [0, 0.119]]
const plate = turned(dishProfile, 30)
const lip = turned(edgeProfile, 22)
const fillet = turned(
  [
    [0.462, 0.252],
    [0.437, 0.237],
  ],
  30
)
const stripe = turned(
  [
    [0.458, 0.158],
    [0.476, 0.177],
  ],
  26
)
const leaf = new T.PlaneGeometry(1, 1, 2, 5)
for (let i = 0; i < leaf.attributes.position.count; i++) {
  const p = leaf.attributes.position
  const u = p.getX(i) * 2,
    v = p.getY(i) + 0.5,
    curve = sin(v * PI)
  p.setXYZ(
    i,
    0.52 * u * (0.025 + curve ** 0.68),
    0.18 * curve - 0.08 * v * v - 0.074 * Math.abs(u) * curve,
    0.5 - v
  )
}
leaf.computeVertexNormals()
const materials = [
  new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.49, metalness: 0.07 }),
  new T.MeshBasicMaterial({ vertexColors: true, color: new T.Color().setRGB(4.4, 3.9, 3.48) }),
  new T.MeshLambertMaterial({ vertexColors: true }),
  new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.31, metalness: 0.69 }),
  new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.68, metalness: 0.03 }),
  new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.48, metalness: 0.36 }),
]
function applyFinishes() {
  if (typeof document === 'undefined' || materials[3].map) return
  // The distant mesh shares its texture across every surface. The UVs
  // select wood, steel, or painted enamel without splitting the draw.
  const far = materials[2]
  far.map = atlasTexture(1)
  far.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `
      if(vMapUv.x<1.) diffuseColor.rgb*=texture2D(map,vMapUv).rgb;
    `
    )
  }
  for (const [i, id] of [
    [3, 1],
    [4, 0],
    [5, 2],
  ]) {
    const m = materials[i]
    m.map = atlasTexture(id)
    m.bumpMap = m.map
    m.bumpScale = i === 4 ? 0.029 : 0.015
  }
}
const finishes = new Map([
  [copper, 3],
  [brass, 3],
  [steel, 3],
  [edge, 3],
  [0x8c7962, 3],
  [walnut, 4],
  [oak, 4],
  [enamel, 5],
  [0x1d3632, 5],
  [0x2e4342, 5],
])
const colors = new Map()
const proxies = new Map([
  [smallBall, new T.SphereGeometry(0.5, 6, 4)],
  [tube, new T.CylinderGeometry(0.5, 0.5, 1, 8)],
  [shade, new T.CylinderGeometry(0.168, 0.5, 1, 8)],
  [bowl, new T.CylinderGeometry(0.5, 0.29, 1, 16)],
  [drum, new T.CylinderGeometry(0.5, 0.5, 1, 14)],
  [jar, tube],
  [dome, new T.SphereGeometry(0.5, 16, 8)],
  [plate, turned(dishProfile, 18)],
  [
    lip,
    turned(
      [
        [0.279, 0],
        [0.492, 0.193],
        [0.492, 0.259],
      ],
      14
    ),
  ],
  [bevel, box],
])

// Bake the set dressing at construction, in short runs along the counter.
// This keeps occluded rooms out of the draw list and avoids one draw per utensil.
class IslandDetail extends T.LOD {
  update(camera) {
    // A high establishing shot can be farther than the haze cutoff while
    // still looking directly at an island. Keep its distant silhouette.
    this.levels.at(-1).distance = camera.position.y > 29 ? 500 : 64
    super.update(camera)
  }
}
function scenery(scene, contacts, distance = 24) {
  const passes = Array.from({ length: 6 }, () => ({ pos: [], nrm: [], rgb: [], indices: [], uv: [] }))
  const v = new T.Vector3(),
    e = new T.Euler(),
    q = new T.Quaternion()
  let pass = 0
  function add(geometry, hex, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) {
    // At distance retain only the silhouette, large patches of colour and lights.
    if (
      distance > 0 &&
      pass === 0 &&
      geometry !== ring &&
      geometry !== stripe &&
      geometry !== fillet &&
      geometry !== band &&
      (Math.max(w, h, d) > 0.89 || geometry === shade || geometry === jar)
    ) {
      pass = 2
      add(proxies.get(geometry) || geometry, hex, x, y, z, w, h, d, rx, ry, rz)
      pass = 0
    }
    if (!colors.has(hex)) colors.set(hex, new T.Color(hex))
    const c = colors.get(hex)
    const finish = finishes.get(hex) || 0
    const type = pass || finish
    const { pos, nrm, rgb, indices, uv } = passes[type]
    const { position, normal } = geometry.attributes
    const start = pos.length / 3
    q.setFromEuler(e.set(rx, ry, rz, geometry === leaf ? 'YXZ' : 'XYZ'))
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i)
      v.set(v.x * w, v.y * h, v.z * d).applyQuaternion(q)
      pos.push(x + v.x, y + v.y, z + v.z)
      v.fromBufferAttribute(normal, i)
      v.set(v.x / w, v.y / h, v.z / d)
        .normalize()
        .applyQuaternion(q)
      nrm.push(v.x, v.y, v.z)
      const ambient = pass === 1 ? 1 : (0.779 + 0.221 * v.y) * (0.88 + 0.12 * (position.getY(i) + 0.5))
      if (type >= 2) {
        if (geometry === bevel || geometry === box) {
          const nx = Math.abs(normal.getX(i)),
            ny = Math.abs(normal.getY(i))
          const u = nx > 0.54 || ny > 0.54 ? position.getZ(i) : position.getX(i)
          const t = ny > 0.54 ? position.getX(i) : position.getY(i)
          uv.push(0.5 + u, 0.5 + t)
        } else {
          uv.push(geometry.attributes.uv.getX(i), geometry.attributes.uv.getY(i))
        }
        if (type === 2) {
          if (!finish) uv[uv.length - 2] = 2
          if (finish === 4 || finish === 5) uv[uv.length - 2] -= 0.5 / (materials[2].map?.repeat.x || 0.488)
          if (finish === 5) uv[uv.length - 1] -= 0.5 / (materials[2].map?.repeat.y || 0.488)
        }
      }
      if (finish === 4) {
        const lift = hex === walnut ? 0.586 : 1.33
        rgb.push(lift * ambient, lift * ambient, lift * ambient)
      } else if (finish === 5) rgb.push(1.8 * ambient, 1.53 * ambient, 1.22 * ambient)
      else {
        const gain = finish === 3 ? 4.051 : 1
        rgb.push(c.r * ambient * gain, c.g * ambient * gain, c.b * ambient * gain)
      }
    }
    if (geometry.index) {
      const array = geometry.index.array
      for (let i = 0; i < array.length; i++) indices.push(array[i] + start)
    } else {
      for (let i = 0; i < position.count; i++) indices.push(i + start)
    }
  }
  function finish() {
    const lod = distance > 0 ? new IslandDetail() : null
    const close = new T.Group()
    if (lod) {
      lod.addLevel(close, 0)
      scene.add(lod)
      lod.position.set(11, 1, 0)
    }
    passes.forEach(({ pos, nrm, rgb, indices, uv }, i) => {
      if (!indices.length) return
      const geo = new T.BufferGeometry()
      geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
      geo.setAttribute('normal', new T.Float32BufferAttribute(nrm, 3))
      geo.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
      if (uv.length) geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
      geo.setIndex(indices)
      const mesh = new T.Mesh(geo, materials[i])

      if (lod && i !== 1) {
        mesh.position.set(-11, -1, 0)
        mesh.receiveShadow = i !== 2
        if (i === 2) lod.addLevel(mesh, distance, 0.04)
        else close.add(mesh)
      } else {
        scene.add(mesh)
      }
    })
    // Beyond the fog plane even the nearest end of this fourteen-unit run
    // has no remaining contrast. Let the camera retire that batch altogether.
    if (lod) lod.addLevel(new T.Group(), 64)
  }
  return {
    block: add.bind(null, box),
    round: add.bind(null, bevel),
    ball: add.bind(null, smallBall),
    drum: (hex, x, y, z, w, h, d, ...angles) =>
      add(Math.max(w, d) > 1.43 ? drum : Math.max(w, d) > 0.55 ? jar : tube, hex, x, y, z, w, h, d, ...angles),
    band: add.bind(null, band),
    dome: add.bind(null, dome),
    plate: add.bind(null, plate),
    lip: add.bind(null, lip),
    fillet: add.bind(null, fillet),
    stripe: add.bind(null, stripe),
    leaf: add.bind(null, leaf),
    shadow: (x, y, z, w, d = w) => contacts.push([x, y, z, w, d]),
    ring: add.bind(null, ring),
    taper: add.bind(null, shade),
    cup: add.bind(null, bowl),
    glow: (shape, ...args) => {
      pass = 1
      add(shape, ...args)
      pass = 0
    },
    finish,
  }
}

// One soft, depth-tested decal mesh for every shelf and counter in the kitchen.
// Vertex alpha leaves the grain underneath visible even with shadows disabled.
function contactShadows(scene, contacts) {
  const pos = [],
    rgba = [],
    indices = []
  for (const [x, y, z, w, d] of contacts) {
    const N = w > 3 ? 16 : 10
    const first = pos.length / 3
    pos.push(x, y + 0.009, z)
    rgba.push(0.032, 0.017, 0.008, 0.66)
    for (const [r, opacity] of [
      [0.53, 0.468],
      [1, 0],
    ]) {
      const start = pos.length / 3
      for (let j = 0; j < N; j++) {
        const a = (j * 2 * PI) / N
        pos.push(x + r * w * cos(a), y + 0.009, z + r * d * sin(a))
        rgba.push(0.032, 0.017, 0.008, opacity)
        const k = start + j,
          n = start + ((j + 1) % N)
        if (start === first + 1) indices.push(first, n, k)
        else indices.push(k - N, n - N, k, n - N, n, k)
      }
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(rgba, 4))
  geo.setIndex(indices)
  scene.add(
    new T.Mesh(geo, new T.MeshBasicMaterial({ transparent: true, depthWrite: false, vertexColors: true }))
  )
}

function hangingPans(b) {
  b.drum(brass, 12.88, 6.03, 0, 0.136, 11.6, 0.136, PI / 2)
  for (let i = 0; i < 5; i++) {
    const z = (i - 2) * 2.18
    const k = [1.83, 1.41, 1.9, 1.26, 1.77][i]
    b.ring(brass, 12.89, 5.97, z, 0.37, 0.4, 0.36)
    b.round(walnut, 12.88, 5.001, z, 0.25, 1.79, 0.228)
    b.drum(steel, 12.87, 4.23, z, 0.159, 0.72, 0.159)
    for (const y of [4.89, 5.591]) b.ball(brass, 12.754, y, z, 0.04, 0.083, 0.083)
    b.drum(brass, 12.89, 4.6, z, 0.28, 0.189, 0.259)
    b.drum(i % 2 === 0 ? copper : navy, 12.82, 3.5, z, k, 0.48, k, 0, 0, PI / 2)
    b.drum(i % 2 === 0 ? copper : steel, 12.55, 3.5, z, k * 0.79, 0.045, k * 0.79, 0, 0, PI / 2)
    b.drum(i % 2 === 0 ? brass : navy, 12.527, 3.5, z, k * 0.68, 0.046, k * 0.68, 0, 0, PI / 2)
    b.drum(steel, 12.603, 3.5, z, k * 1.015, 0.039, k * 1.015, 0, 0, PI / 2)
    b.drum(i % 2 === 0 ? copper : steel, 12.494, 3.5, z, k * 0.542, 0.029, k * 0.542, 0, 0, PI / 2)
    b.ring(black, 12.476, 3.5, z, k * 0.36, k * 0.36, 0.144, 0, PI / 2)
  }
}
function bottles(b, x, y, z, color, h = 1.65) {
  b.shadow(x, y, z, 0.536)
  b.drum(color, x, y + h * 0.296, z, 0.671, h * 0.62, 0.671)
  b.taper(color, x, y + h * 0.683, z, 0.671, h * 0.217, 0.671)
  b.drum(color, x, y + h * 0.865, z, 0.248, h * 0.27, 0.248)
  b.drum(brass, x, y + h * 0.979, z, 0.303, 0.111, 0.303)
  b.drum(0x67422c, x, y + h * 1.03, z, 0.251, 0.092, 0.251)
  b.drum(tile, x, y + h * 0.31, z, 0.687, h * 0.342, 0.687)
  for (const f of [0.176, 0.444]) b.band(red, x, y + h * f, z, 0.698, 0.022, 0.698)
  b.ball(red, x - 0.337, y + h * 0.31, z, 0.06, 0.28, 0.31)
}
function basil(b, x, y, z) {
  b.shadow(x, y, z, 0.887, 0.826)
  b.drum(0x603120, x, y + 0.057, z, 1.206, 0.114, 1.206)
  b.drum(0xb9683f, x, y + 0.128, z, 1.273, 0.083, 1.273)
  b.cup(0x915332, x, y + 0.52, z, 1.47, 1.04, 1.47)
  b.drum(0xab7355, x, y + 0.957, z, 1.51, 0.2, 1.51)
  b.drum(0x4b2e1a, x, y + 1.05, z, 1.28, 0.028, 1.28)
  b.drum(0x963e21, x, y + 0.769, z, 1.369, 0.048, 1.369)
  for (let i = 0; i < 16; i++) {
    const a = i * 2.39996,
      h = 1.143 + i * 0.059
    const tilt = i < 7 ? 0.025 + 0.357 * sin(a * 3) : 0.47 + 0.31 * cos(a * 7)
    const length = 1.03 - 0.012 * i
    if (i % 3 === 0)
      b.drum(0x627834, x + 0.081 * sin(a), y + (h + 1) / 2, z + 0.081 * cos(a), 0.052, h - 0.944, 0.052)
    // Local +Z is the root of each leaf. Keep its base in the stalk cluster.
    const radius = length * 0.5 * cos(tilt) + 0.054
    b.leaf(
      [0x83a33c, 0x507737, 0x44672c, 0x7d9134][i % 4],
      x - radius * sin(a),
      y + h + 0.5 * length * sin(tilt),
      z - radius * cos(a),
      0.493,
      0.918,
      length,
      tilt,
      a,
      0
    )
  }
}
function dishes(b, x, y, z, n, color) {
  b.shadow(x, y, z, 1.11)
  for (let i = 0; i < n; i++) {
    const px = x + 0.029 * sin(i * 3.2),
      py = y + i * 0.185,
      pz = z + 0.033 * sin(i * 8.7)
    const top = i === n - 1
    const draw = top ? b.plate : b.lip
    draw(white, px, py, pz, 2, 1, 2)
    if (top) b.fillet(color, px, py + 0.008, pz, 2, 1, 2)
    if (i % 3 === 0) b.stripe(color, px, py, pz, 2, 1, 2)
  }
}
function jars(b, x, y, z, color, flavor) {
  b.shadow(x, y, z, 0.907)
  b.drum(color, x, y + 0.62, z, 1.24, 1.24, 1.24)
  b.drum(flavor, x, y + 1.235, z, 1.251, 0.198, 1.251)
  b.drum(brass, x, y + 1.133, z, 1.28, 0.044, 1.28)
  b.dome(flavor, x, y + 1.321, z, 1.219, 0.182, 1.219)
  b.band(0xf2dba5, x, y + 0.633, z, 1.251, 0.533, 1.251)
  for (const dy of [0.399, 0.87]) b.band(flavor, x, y + dy, z, 1.257, 0.023, 1.257)
  b.ball(flavor, x, y + 1.4, z, 0.301, 0.211, 0.301)
  b.ball(tile, x - 0.6, y + 0.625, z, 0.211, 0.487, 0.591)
  b.ball(flavor, x - 0.708, y + 0.625, z, 0.026, 0.237, 0.26)
  for (const s of [-1, 1]) b.ball(0x557335, x - 0.726, y + 0.758, z + s * 0.052, 0.018, 0.059, 0.123, 0.37 * s)
}
function stockpot(b, x, z, color) {
  b.shadow(x, 0, z, 2.08)
  b.drum(black, x, 0.074, z, 3.08, 0.137, 3.08)
  b.drum(color, x, 1.174, z, 2.642, 2.01, 2.642)
  b.drum(steel, x, 0.234, z, 2.669, 0.15, 2.669)
  for (const s of [-1, 1]) {
    b.round(steel, x, 1.619, z + s * 1.31, 0.452, 0.361, 0.104)
    for (const i of [-1, 1]) b.ball(brass, x + i * 0.129, 1.66, z + s * 1.373, 0.083, 0.083, 0.063)
  }
  b.drum(steel, x, 2.165, z, 2.757, 0.133, 2.757)
  b.dome(color, x, 2.218, z, 2.677, 0.583, 2.677)
  b.drum(brass, x, 2.061, z, 2.68, 0.042, 2.68)
  b.drum(brass, x, 2.508, z, 0.583, 0.065, 0.583)
  b.drum(black, x, 2.537, z, 0.353, 0.282, 0.353)
  b.ball(black, x, 2.688, z, 0.601, 0.19, 0.601)
  for (const s of [-1, 1]) b.ring(brass, x, 1.768, z + s * 1.439, 0.92, 0.65, 0.94, 0, PI / 2)
}
function pastry(b, x, z) {
  b.shadow(x, 0, z, 1.36)
  b.cup(oak, x, 0.47, z, 2.68, 0.99, 2.68)
  for (let i = 0; i < 3; i++) {
    b.drum(brass, x, 0.427 + i * 0.255, z, 2.01 + 0.291 * i, 0.08, 2.01 + 0.291 * i)
    const zz = z + (i - 1) * 0.541
    b.ball(0xe69a39, x, 1.491, zz, 0.731, 2.711, 0.71, (i - 1) * 0.412, 0, -0.106)
    for (let j = 0; j < 3; j++)
      b.ball(
        0xffd27b,
        x - 0.213 + j * 0.039,
        1.717 + j * 0.299,
        zz + (i - 1) * (0.14 + j * 0.105),
        0.148,
        0.158,
        0.637,
        0.229
      )
  }
}
function pendants(b, i) {
  const x = i % 2 === 0 ? 5.63 : 6.04
  b.drum(black, x, 12.936, 0, 0.067, 6.587, 0.067)
  b.drum(brass, x, 9.732, 0, 0.497, 0.714, 0.497)
  b.taper(i % 2 ? red : enamel, x, 9.096, 0, 2.656, 1.006, 2.656)
  b.drum(brass, x, 8.56, 0, 2.72, 0.119, 2.72)
  b.glow(tube, 0xffedac, x, 8.473, 0, 2.535, 0.068, 2.535)
  b.glow(smallBall, 0xfffbdf, x, 8.53, 0, 1.11, 0.881, 1.11)
}
function overhead(b, i) {
  // The two rails stand off the wall, carrying pans, slotted spoons and a
  // staggered row of long wooden-handled knives within reach of the worktop.
  b.drum(steel, 8.361, 7.663, 0, 0.161, 13.998, 0.161, PI / 2)
  b.drum(copper, 8.357, 7.281, 0, 0.114, 13.998, 0.114, PI / 2)
  for (const z of [-5.501, 1.483]) {
    b.drum(steel, 8.359, 11.68, z, 0.095, 8.113, 0.095)
    b.drum(brass, 8.359, 7.647, z, 0.265, 0.292, 0.265)
    b.drum(brass, 8.359, 7.259, z, 0.217, 0.205, 0.217)
  }
  if (i % 3 === 0) return
  for (let j = 0; j < 5; j++) {
    const z = -4.78 + 2.357 * j
    b.ring(black, 8.343, 7.143, z, 0.421, 0.539, 0.32)
    b.round(walnut, 8.329, 6.312, z, 0.19, 1.506, 0.251)
    for (const y of [5.871, 6.689]) b.ball(brass, 8.231, y, z, 0.044, 0.102, 0.102)
    b.drum(brass, 8.325, 5.638, z, 0.353, 0.154, 0.353)
    if ((i + j) % 3 === 0) {
      b.block(steel, 8.324, 4.603, z, 0.073, 1.97, 0.682)
      b.block(0xf6e5ca, 8.323, 4.603, z + 0.334, 0.086, 1.969, 0.042)
      b.drum(black, 8.315, 3.938, z - 0.184, 0.137, 0.104, 0.137, 0, 0, PI / 2)
    } else if ((i + j) % 3 === 1) {
      b.drum(steel, 8.317, 5.16, z, 0.093, 0.917, 0.093)
      b.ball(steel, 8.336, 4.338, z, 0.334, 1.287, 0.786)
      b.ball(black, 8.228, 4.323, z, 0.144, 0.981, 0.571)
    } else {
      const k = 1.727 + 0.365 * sin(i * 13 + j)
      b.drum(copper, 8.322, 4.771, z, k, 0.437, k, 0, 0, PI / 2)
      b.drum(brass, 8.073, 4.771, z, k * 0.916, 0.066, k * 0.916, 0, 0, PI / 2)
      b.drum(copper, 8.019, 4.771, z, k * 0.861, 0.082, k * 0.861, 0, 0, PI / 2)
      b.drum(steel, 7.965, 4.771, z, k * 0.638, 0.041, k * 0.638, 0, 0, PI / 2)
    }
  }
}
function cupboards(b, i, backed, setback) {
  const paint = [enamel, 0x1d3632, 0x2e4342, walnut][i % 4]
  // Shallow cabinets leave room for the rolled lip of the waste bin.
  b.block(navy, 11 + setback / 2, -3, 0, 5.823 - setback, 5.8, 14)
  b.block(0x25343d, 8.036 + setback, -0.534, 0, 0.188, 0.521, 14)
  b.block(i % 2 === 0 ? oak : steel, 11 + setback / 2, -0.2, 0, 6.304 - setback, 0.4, 14)
  b.block(i % 2 === 0 ? walnut : steel, 7.847 + setback, -0.089, 0, 0.093, 0.169, 14)
  for (const dz of [-5.12, -2.55, 0, 2.55, 5.12])
    b.ball(brass, 7.793 + setback, -0.092, dz, 0.039, 0.066, 0.066)
  b.block(edge, 7.872 + setback, -0.253, 0, 0.088, 0.133, 14)
  for (let j = 0; j < 4; j++) {
    const z = (j - 1.5) * 3.5
    b.block(paint, 8.039 + setback, -1.2, z, 0.37, 1.251, 3.399)
    b.block(paint, 8.039 + setback, -3.733, z, 0.37, 3.61, 3.399)
    b.block(0x193c46, 7.84 + setback, -3.745, z, 0.09, 3.146, 2.886)
    b.block(paint, 7.773 + setback, -3.745, z, 0.09, 3.044, 2.799)
    for (const k of [-1, 1])
      b.drum(brass, 7.691 + setback, -1.186, z + 0.622 * k, 0.144, 0.296, 0.144, 0, 0, PI / 2)
    b.drum(brass, 7.54 + setback, -1.186, z, 0.109, 1.55, 0.109, PI / 2)
    b.ball(brass, 7.629 + setback, -2.49, z + (j % 2 ? -1 : 1) * 1.093, 0.299, 0.25, 0.25)
  }
  if (backed) {
    // A shallow Welsh dresser, panelled on both sides for the orbit camera.
    b.block(0x2f3b35, 13.94, 4.18, 0, 0.338, 8.66, 13.96)
    for (const s of [-1, 1]) {
      b.block(walnut, 12.94, 4.56, 6.71 * s, 2.19, 9.11, 0.224)
      b.block(brass, 11.864, 4.59, 6.71 * s, 0.068, 8.89, 0.08)
      b.block(oak, 14.142, 4.31, 5.66 * s, 0.152, 7.93, 0.231)
    }
    b.block(walnut, 12.77, 9.05, 0, 2.97, 0.33, 14.23)
    b.block(brass, 11.31, 8.92, 0, 0.142, 0.153, 14.24)
    b.block(oak, 14.139, 4.31, 0, 0.119, 7.84, 0.156)
    for (let n = -2; n <= 2; n++) b.block(0x405852, 14.129, 4.03, n * 2.13, 0.072, 0.351, 1.99)

    if (i % 2 === 1) hangingPans(b)
    else {
      b.round(oak, 12.991, 3.265, 0, 2.469, 0.305, 12.823)
      for (let k = 0; k < 6; k++) {
        const z = (k - 2.5) * 2.05
        if (k % 3 === 2) dishes(b, 12.886, 3.418, z, k + 1, red)
        else jars(b, 12.85, 3.418, z, k % 3 === 1 ? enamel : tile, k % 3 === 1 ? brass : red)
      }
    }
    b.round(walnut, 12.65, 6.571, 0, 2.781, 0.415, 13.73)
    for (let k = 0; k < 6; k++) {
      const z = (k - 2.5) * 2.104
      if (k === 1 || k === 4) basil(b, 12.528, 6.779, z)
      else if (k % 2) jars(b, 12.405, 6.779, z, white, tealColor(i + k))
      else {
        bottles(b, 12.734, 6.779, z + 0.338, 0x558233, 2.16)
        bottles(b, 12.379, 6.779, z - 0.367, red, 1.653)
      }
    }
  }
  stockDecor(b, i)
}
function tealColor(i) {
  return [enamel, red, brass, turquoise][i % 4]
}
function stockDecor(b, i) {
  switch (i % 4) {
    case 0:
      pastry(b, 10, -4)
      jars(b, 9.78, 0, -1.461, tile, red)
      dishes(b, 10, 0, 1.16, 6, enamel)
      basil(b, 9.993, 0, 4.624)
      break
    case 1:
      stockpot(b, 10.46, -3.66, copper)
      stockpot(b, 10.35, 0.645, steel)
      for (let k = 0; k < 4; k++)
        bottles(b, 10.2, 0, 3.134 + k * 0.99, k % 2 ? 0x447030 : 0xe9912e, 1.542 + k * 0.166)
      break
    case 2:
      for (let k = 0; k < 3; k++) dishes(b, 10.246, 0, 2.261 * k - 4.761, 3 + k * 4, enamel)
      basil(b, 9.62, 0, 4.758)
      jars(b, 10.157, 0, 2.192, enamel, brass)
      break
    case 3:
      stockpot(b, 10.442, -3.838, copper)
      pastry(b, 10.622, 0.075)
      jars(b, 10.818, 0, 2.422, enamel, brass)
      jars(b, 10.678, 0, 4.114, red, white)
      break
  }
}
// Counter sections have individual origins so that a second player looking
// back across the kitchen can choose a different amount of detail.
function island(scene, shadows, x, z, y, angle, style, backed = false, setback = 0, detail = 24) {
  const row = new T.Group()
  row.position.set(x, y, z)
  row.rotation.y = angle
  row.userData.obstacle = { x, z, r: 4.69, y: y + (backed ? 9.2 : 2.9) }
  const unit = new T.Group()
  unit.position.x = -11
  row.add(unit)
  scene.add(row)
  const local = []
  const b = scenery(unit, local, detail)
  cupboards(b, style, backed, setback)
  if (y > 0) b.block(0x172522, 11, -6 - y / 2, 0, 5.91, y + 0.24, 13.79)
  b.finish()
  for (const [u, h, v, w, d] of local) {
    const X = x + (u - 11) * cos(angle) + v * sin(angle),
      Z = z + v * cos(angle) - (u - 11) * sin(angle)
    shadows.push([X, h + y, Z, w, d])
  }
  // Soft contact under the feet of an island, separate from the small-object
  // contacts above. Keep the waste chute free of shadows cast at floor height.
  for (const dz of [-4.39, 0, 4.39]) {
    const a = x + dz * sin(angle),
      c = z + dz * cos(angle)
    if (Math.hypot(a, c) > 13.6) shadows.push([a, -6, c, 4.45, 4.45])
  }
}

function ceilingRail(scene, x, z, angle, i, lamps) {
  const parent = new T.Group()
  scene.add(parent)
  parent.position.set(x, z < -28 ? 2.7 : 0, z)
  parent.rotation.y = angle
  parent.userData.overhead = true
  parent.userData.obstacle = { x: x + 8.3 * cos(angle), z: z - 8.3 * sin(angle), r: 5, y: 11 }
  const b = scenery(parent, [], 0)
  overhead(b, i)
  if (lamps) pendants(b, i)
  b.finish()
}

export function createKitchen(scene) {
  applyFinishes()
  const contacts = []
  const hall = buildHall(scene, contacts)
  // The two courts are asymmetric. From the low starting counter the copper
  // range opens to the left. The patisserie is visible across the tall mill.
  const west = PI,
    east = 0,
    north = PI / 2,
    south = -PI / 2
  const rows = [
    [-11.69, -6.55, 0, west, 1, true, 1.12, 37],
    [11.79, -6.55, 0, east, 0, false, 1.18, 37],
    [-14.98, -20.36, 0.22, west, 2, false, 0, 32],
    [13.91, -20.46, 0, east, 1, false, 0, 32],
    [-12.24, 8.04, 0, west, 3, false, 1.1],
    [1.17, 54.82, 2.24, west, 2, true],
    [-17.44, -43.01, 1.49, west, 3, true],
    [-5.13, -56.48, 0.53, north, 0, false],
    [10.53, -55.91, 2.31, north, 1, true],
    [27.72, -56.28, 2.15, north, 3, false],
    [43.82, -48.72, 2.58, east, 2, true],
    [46.58, -33.59, 1.72, east, 1, false],
    [46.16, -9.52, 0.1, east, 0, true],
    [45.01, 7.16, 0.45, east, 3, false],
    [-6.6, 21, 2.86, west, 1, true],
    [-6.6, 36.2, 3.92, west, 0, false],
    [13, 46.8, 1, south, 3, true],
    [16.7, 63.3, 1, west, 0, true],
    [27, 24.75, 1.5, north, 2, false],
    [46.3, 23.45, 1.04, east, 2, true],
    [46.8, 55.56, 0.41, east, 1, true],
    [46.8, 69.46, 0.41, east, 0, false],
  ]
  for (const row of rows) island(scene, contacts, ...row)
  for (const args of [
    [-0.73, -9.21, west, 1, false],
    [-5.66, -19.9, west, 2, false],
    [4.28, -20.74, east, 0, false],
    [6.46, -51.92, north, 5, true],
    [37.5, -44.55, east, 2, true],
    [35.66, -8.44, east, 4, false],
    [37.1, 18.2, east, 0, true],
    [-11.72, 34, west, 4, false],
    [36.5, 52, east, 0, true],
  ])
    ceilingRail(scene, ...args)
  for (const [x, z, w, d] of [
    [0, -16, 7.53, 7.11],
    [0, -33, 14, 14.3],
    [15.5, -42, 9.3, 7.3],
    [30, -41.5, 12.39, 14.1],
    [32, -25, 9.3, 5.26],
    [32, -3, 8.64, 15.3],
    [32, 11, 17, 7.19],
    [7, 20, 15, 6],
    [7, 35, 13, 7],
    [18, 35, 9, 7],
    [32, 50, 11, 11],
    [32, 62, 11, 11],
    [17, -9.8, 4.9, 4.9],
  ])
    contacts.push([x, -6, z, w, d])
  contactShadows(scene, contacts)
  const dust = new Float32Array(720 * 3)
  for (let i = 0; i < dust.length; i += 3) {
    dust[i] = 16 + sin(i * 27) * 31
    dust[i + 1] = 5 + cos(i * 64) * 7
    dust[i + 2] = cos(i * 77) * 64 + 6
  }
  const cloud = new T.BufferGeometry()
  cloud.setAttribute('position', new T.BufferAttribute(dust, 3))
  const motes = new T.Points(
    cloud,
    new T.PointsMaterial({
      size: 0.033,
      transparent: true,
      depthWrite: false,
      opacity: 0.53,
      color: 0xffebaf,
      blending: T.AdditiveBlending,
    })
  )
  scene.add(motes)
  return (time, s) => {
    hall(time)
    motes.position.set(0.42 * sin(time * 0.49), 0.54 * sin(time * 0.34), 0.39 * cos(time * 0.54))
    motes.visible = !s || s.players.some((p) => p.y > -5.6)
  }
}
