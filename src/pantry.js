import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { atlasTexture } from './materials.js'

const { PI, sin, cos } = Math
const V = (...p) => new T.Vector3(...p)
const brass = 0xd99c4a,
  copper = 0xb86737,
  bronze = 0x7b4727,
  tin = 0xafb6ad
const iron = 0x242c2e,
  enamel = 0x2c4b48,
  red = 0xa2341b,
  black = 0x181910
const up = V(0, 1, 0)
function group(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group()
  g.position.set(x, y, z)
  parent.add(g)
  return g
}

// Rigid elements are part of one draw per landmark, including pipe elbows,
// fasteners and trim. Only needles and the hanging produce have pivots.
function press(parent, mat) {
  const parts = []
  function shape(geo, c, x, y, z, rx = 0, ry = 0, rz = 0) {
    geo.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z)
    const color = new T.Color(c)
    const n = geo.attributes.normal
    const rgb = new Float32Array(n.count * 3)
    for (let i = 0; i < n.count; i++) {
      const light = (mat.map ? 3.96 : 1) * (0.84 + 0.16 * n.getY(i))
      rgb.set([color.r * light, color.g * light, color.b * light], i * 3)
    }
    geo.setAttribute('color', new T.BufferAttribute(rgb, 3))
    parts.push(geo)
  }
  function rod(c, r, a, b, sides = 12) {
    const p = V(...a),
      q = V(...b)
    const rot = new T.Quaternion().setFromUnitVectors(up, q.clone().sub(p).normalize())
    const cyl = new T.CylinderGeometry(r, r, p.distanceTo(q), sides)
    cyl.applyQuaternion(rot)
    shape(cyl, c, ...p.lerp(q, 0.5).toArray())
  }
  function pipe(c, r, pts) {
    const spline = new T.CatmullRomCurve3(pts.map((p) => V(...p)))
    shape(new T.TubeGeometry(spline, pts.length * 3, r, 12, false), c, 0, 0, 0)
  }
  function rim(c, x, y, z, r, t, rx = 0, n = 36) {
    shape(new T.TorusGeometry(r, t, 6, n), c, x, y, z, rx)
  }
  function box(c, x, y, z, w, h, d, ...rot) {
    shape(new T.BoxGeometry(w, h, d), c, x, y, z, ...rot)
  }
  function ball(c, x, y, z, w, h, d, ...rot) {
    shape(new T.SphereGeometry(1, 9, 5).scale(w, h, d), c, x, y, z, ...rot)
  }
  function finish() {
    const obj = new T.Mesh(mergeGeometries(parts), mat)
    obj.receiveShadow = true
    parent.add(obj)
  }
  return { shape, rod, pipe, rim, box, ball, finish }
}

function porcelain(pressure) {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = pressure ? 384 : 768
  const c = canvas.getContext('2d')
  c.scale(canvas.width / 768, canvas.height / 768)
  c.translate(384, 384)
  const dial = c.createRadialGradient(-51, -56, 31, 0, 0, 381)
  dial.addColorStop(0, '#fcf4dc')
  dial.addColorStop(0.77, '#dfd4b3')
  dial.addColorStop(0.96, '#d1b183')
  dial.addColorStop(1, '#805d3a')
  c.fillStyle = dial
  c.fillRect(-384, -384, 768, 768)
  const line = '#29281c'
  const sweep = pressure ? PI * 1.55 : PI * 2
  const offset = pressure ? -sweep / 2 : 0
  const ticks = pressure ? 50 : 60
  for (const r of [358, 290]) {
    c.strokeStyle = line
    c.lineWidth = r === 358 ? 5 : 2
    c.beginPath()
    c.arc(0, 0, r, offset - PI / 2, offset + sweep - PI / 2)
    c.stroke()
  }
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  for (let i = 0; i < ticks + (pressure ? 1 : 0); i++) {
    const a = offset + (sweep * i) / ticks
    c.save()
    c.rotate(a)
    c.fillStyle = pressure && i > 37 ? '#a22112' : line
    const major = i % 5 === 0
    c.fillRect(major ? -6 : -2, -350, major ? 12 : 4, major ? 55 : 24)
    c.restore()
    if (major) {
      c.font = 'bold ' + (pressure ? '63px' : '79px') + ' Georgia,serif'
      c.fillStyle = line
      c.fillText(pressure ? String(i / 5) : String(i / 5 || 12), 239 * sin(a), -239 * cos(a))
    }
  }
  c.fillStyle = '#755432'
  c.font = 'bold 26px Georgia,serif'
  c.fillText(pressure ? 'B A R' : 'M A I S O N', 0, pressure ? 132 : -111)
  c.font = 'italic 21px Georgia,serif'
  c.fillText(pressure ? 'Vapeur' : 'depuis 1924', 0, pressure ? 177 : 144)
  for (let j = 0; j < 2000; j++) {
    c.fillStyle = j % 3 ? '#d9bf983e' : '#78532f20'
    c.fillRect(374 * sin(j * 1256.1), 368 * sin(j * 56.331), 3, 3)
  }
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

function dial(parent, mat, texture, pressure) {
  const b = press(parent, mat)
  b.rod(iron, 1.07, [0, 0, -0.28], [0, 0, 0.01], 48)
  b.rod(pressure ? bronze : enamel, 1.112, [0, 0, -0.253], [0, 0, -0.041], 48)
  b.rim(brass, 0, 0, -0.238, 1.098, 0.032, 0, 52)
  b.rim(brass, 0, 0, 0.007, 1.043, 0.06, 0, 56)
  b.rim(black, 0, 0, 0.018, 0.967, 0.014, 0, 56)
  b.rim(copper, 0, 0, 0.029, 0.942, 0.014, 0, 56)
  for (let i = 0; i < 12; i++) {
    const a = (2 * PI * i) / 12
    b.rod(iron, 0.023, [1.044 * sin(a), 1.044 * cos(a), 0.034], [1.044 * sin(a), 1.044 * cos(a), 0.074], 6)
  }
  const face = new T.Mesh(
    new T.CircleGeometry(0.965, 64),
    new T.MeshStandardMaterial({
      color: 0xfff3df,
      map: texture,
      roughness: 0.47,
      emissive: 0xfceac0,
      emissiveMap: texture,
      emissiveIntensity: 0.44,
    })
  )
  face.position.z = 0.019
  parent.add(face)
  b.rod(iron, 0.094, [0, 0, 0.022], [0, 0, 0.086])
  b.rod(brass, 0.054, [0, 0, 0.079], [0, 0, 0.11])
  const hand = (a, l, width, d) => {
    const x = l * sin(a),
      y = l * cos(a)
    b.box(black, x * 0.44, y * 0.44, d, width, l * 1.05, 0.02, 0, 0, -a)
    b.ball(black, x * 0.61, y * 0.61, d, width * 1.29, 0.163, 0.019, 0, 0, -a)
    b.ball(brass, x * 0.61, y * 0.61, d + 0.022, width * 0.59, 0.079, 0.009, 0, 0, -a)
  }
  if (!pressure) {
    hand(-0.961, 0.571, 0.057, 0.045)
    hand(0.835, 0.85, 0.036, 0.071)
  }
  b.finish()
  const hinge = group(parent, 0, 0, 0.092)
  const needle = press(hinge, mat)
  needle.box(red, 0, 0.282, 0, pressure ? 0.041 : 0.017, 1.078, 0.013)
  needle.rim(red, 0, -0.31, 0, 0.063, 0.017, 0, 14)
  needle.finish()
  return (t) => {
    hinge.rotation.z = pressure
      ? -0.94 + 0.089 * sin(t * 1.28) + 0.022 * sin(t * 23)
      : (-(Math.floor(t) + 9) * PI) / 30
  }
}

function clock(root, mat, face) {
  const frame = group(root, -12.5, 9.4, -41)
  frame.rotation.y = 0.39
  frame.userData.overhead = true
  frame.userData.obstacle = { x: -12.5, z: -41, y: 12.8, r: 2.9 }
  const housing = group(frame)
  housing.scale.setScalar(2.47)
  housing.rotation.x = 0.134
  const b = press(frame, mat)
  for (const s of [-1, 1]) {
    b.rod(iron, 0.124, [s * 1.36, 1.74, -0.39], [s * 1.36, 7.88, -0.39])
    b.rod(brass, 0.229, [s * 1.36, 2.38, -0.39], [s * 1.36, 2.81, -0.39])
    b.rod(enamel, 0.137, [s * 1.36, 3.08, -0.39], [s * 6.88, 7.88, -0.39])
    b.pipe(brass, 0.078, [
      [s * 1.38, 3.7, -0.39],
      [s * 2.86, 2.13, -0.39],
      [s * 3.42, 0.72, -0.39],
      [s * 3.06, 0.21, -0.39],
      [s * 2.55, 0.14, -0.39],
    ])
    b.rim(copper, s * 2.468, 2.283, -0.39, 0.318, 0.067, 0, 22)
  }
  b.rod(iron, 0.2, [-12.6, 3.34, -0.39], [15.6, 3.34, -0.39])
  b.box(brass, 0, 2.51, -0.44, 2.95, 0.246, 0.41)
  b.box(enamel, 0, 2.76, -0.44, 2.53, 0.344, 0.338)
  b.finish()
  return dial(housing, mat, face, false)
}

// A riveted hot-water tank and a smaller green return vessel. Large curves and
// the flanges are real silhouettes even at grazing angles from the prep benches.
function boiler(root, mat, texture, side, x, z) {
  const vessel = group(root, x, 0, z)
  vessel.userData.obstacle = { x, z, y: 12.9, r: 2.84 }
  vessel.rotation.y = -side * 0.65
  const b = press(vessel, mat)
  const r = side > 0 ? 2.12 : 1.79
  const tank = side > 0 ? enamel : copper
  b.rod(iron, r + 0.39, [0, -6, 0], [0, -0.169, 0], 28)
  for (const h of [-5.58, -0.34]) b.rim(bronze, 0, h, 0, r + 0.41, 0.11, PI / 2)
  for (let i = 0; i < 20; i++) {
    const a = (i * PI) / 10
    b.rod(
      tin,
      0.043,
      [(r + 0.38) * sin(a), -5.52, (r + 0.38) * cos(a)],
      [(r + 0.38) * sin(a), -0.442, (r + 0.38) * cos(a)],
      5
    )
  }
  b.rod(iron, r + 0.061, [0, -0.38, 0], [0, 0.48, 0], 40)
  b.rod(tank, r, [0, 0.41, 0], [0, 5.64, 0], 44)
  b.shape(new T.SphereGeometry(1, 36, 14, 0, 2 * PI, 0, PI / 2).scale(r, 1.56, r), tank, 0, 5.59, 0)
  for (const y of [0.58, 1.12, 5.33, 5.66]) {
    b.rim(y === 1.12 || y === 5.33 ? bronze : brass, 0, y, 0, r, 0.087, PI / 2, 40)
  }
  for (const y of [1.31, 5.121])
    for (let j = -9; j <= 9; j++) {
      const a = (j * PI) / 14
      b.rod(brass, 0.079, [r * sin(a), y, r * cos(a)], [(r + 0.069) * sin(a), y, (r + 0.069) * cos(a)], 6)
    }
  b.rod(bronze, 0.54, [0, 6.98, 0], [0, 7.53, 0], 24)
  b.rod(brass, 0.68, [0, 7.43, 0], [0, 7.69, 0], 24)
  b.rod(iron, 0.34, [0, 7.61, 0], [0, 12.12, 0], 20)
  for (const y of [8.039, 11.86]) b.rod(brass, 0.423, [0, y, 0], [0, y + 0.19, 0], 18)
  // Route the flues into brick piers on either side of the glazing.
  const local = (dx, dy, dz) => V(dx, dy, dz).applyAxisAngle(up, -vessel.rotation.y).toArray()
  const outlet = side > 0 ? 55 - x : -23 - x
  const kink = side > 0 ? -5.72 : 0
  b.pipe(copper, 0.335, [
    [0, 12.12, 0],
    local(side * 0.16, 12.66, kink * 0.023),
    local(side * 0.58, 12.94, kink * 0.118),
    local(side * 1.8, 13, kink * 0.54),
    local(side * 3.35, 13, kink * 0.96),
    local(side * 4.54, 13, kink),
    local(outlet, 13, kink),
  ])
  b.rod(bronze, 0.777, local(outlet - 0.31 * side, 13, kink), local(outlet - 0.83 * side, 13, kink), 22)
  b.rod(brass, 0.55, local(outlet - 0.86 * side, 13, kink), local(outlet - 1.16 * side, 13, kink), 22)
  // Pressure tap, thermosiphon and twin sight-glass guards.
  for (const s of [-1, 1]) {
    const x = r * 0.724 * s
    b.pipe(brass, 0.094, [
      [x, 4.94, r * 0.65],
      [x, 4.82, r * 0.947],
      [x, 4.43, r],
      [x, 1.92, r],
      [x, 1.56, r * 0.947],
      [x, 1.44, r * 0.65],
    ])
    for (const y of [2.03, 4.462]) b.rod(iron, 0.168, [x, y - 0.108, r], [x, y + 0.108, r])
    b.rod(0x999672, 0.087, [x + 0.15, 2.17, r], [x + 0.15, 4.36, r])
  }
  b.rod(bronze, 0.671, [0, 4.126, r - 0.19], [0, 4.126, r + 0.31], 26)
  const gauge = group(vessel, 0, 4.126, r + 0.49)
  gauge.scale.setScalar(0.943)
  b.rod(tin, 0.223, [0, 2, r - 0.08], [0, 2, r + 0.475])
  const front = r + 0.48
  b.rim(red, 0, 2, front, 0.584, 0.096)
  for (let i = 0; i < 3; i++) b.box(red, 0, 2, front, 0.114, 1.16, 0.121, 0, 0, (i * PI) / 3)
  b.rod(brass, 0.167, [0, 2, front - 0.07], [0, 2, front + 0.203], 8)
  b.finish()
  return dial(gauge, mat, texture, true)
}

function rail(root, mat, a, b) {
  const p = press(root, mat)
  for (const y of [0, 0.65])
    p.rod(y ? brass : iron, y ? 0.081 : 0.155, [a[0], a[1] + y, a[2]], [b[0], b[1] + y, b[2]])
  for (let i = 0; i < 11; i++) {
    const at = V(...a).lerp(V(...b), i / 10)
    p.rod(i % 2 ? iron : copper, 0.075, at.toArray(), [at.x, i % 5 === 0 ? 15.9 : at.y + 0.706, at.z])
    if (i % 2 === 0) p.rod(brass, 0.196, [at.x, at.y - 0.21, at.z], [at.x, at.y + 0.26, at.z], 10)
  }
  p.finish()
}

function harvest(root, mat, x, y, z, kind) {
  const knot = group(root, x, y, z)
  const b = press(knot, mat)
  b.rim(0x664a2e, 0, -0.14, 0, 0.32, 0.056, 0, 18)
  b.rod(0x704c29, 0.068, [0, -0.393, 0], [0, -3.985, 0], 7)
  for (let i = 0; i < 11; i++) {
    const angle = i * 2.414,
      h = -0.52 - i * 0.283
    const a = sin(angle),
      c = cos(angle),
      len = 0.77 + 0.29 * sin(i * 3.83)
    b.rod(0x5e5523, 0.047, [0, h, 0], [0.3 * a, h - 0.184, 0.3 * c], 5)
    if (kind === 'peppers') {
      const chili = new T.LatheGeometry(
        [
          [0.01, -1],
          [0.104, -0.69],
          [0.181, -0.31],
          [0.156, -0.11],
          [0.082, 0],
        ].map((p) => new T.Vector2(...p)),
        8
      )
      const pos = chili.attributes.position
      for (let j = 0; j < pos.count; j++) {
        const y = pos.getY(j)
        pos.setX(j, pos.getX(j) + 0.47 * y * y)
      }
      chili.computeVertexNormals()
      chili.scale(1.19, len * 1.39, 1.18).rotateY(angle - PI / 2)
      b.shape(chili, [0x9c2010, 0xce3c1d, 0xc65318][i % 3], 0.3 * a, h - 0.213, 0.3 * c)
      b.ball(0x69712d, 0.3 * a, h - 0.221, 0.3 * c, 0.131, 0.114, 0.136)
    } else {
      for (let k = -1; k <= 1; k++) {
        const theta = angle + 0.44 * k
        b.ball(
          [0x364a29, 0x6a7231, 0x677e35][k + 1],
          0.52 * sin(theta),
          h - 0.56,
          0.52 * cos(theta),
          0.243,
          len * 0.947,
          0.124,
          0.641,
          theta,
          -0.194 * k
        )
      }
    }
  }
  b.finish()
  return (t) => {
    knot.rotation.z = 0.057 * sin(0.87 * t + z)
    knot.rotation.x = 0.049 * cos(0.72 * t + x)
  }
}

// The old ticket carousel stands between the two kitchens. The clocks face
// the two cooking aisles, with a view of the escapement from the bakery.
function carousel(root, metal, face) {
  const landmark = group(root, 17, 0, -9.8)
  landmark.userData.obstacle = { x: 17, z: -9.8, r: 3.09, y: 14.27 }
  const b = press(landmark, metal)
  const flat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.73 })
  const paper = press(landmark, flat)
  const trims = [
    [-5.58, 5.72, 0.69, bronze],
    [-5.13, 5.39, 0.23, brass],
    [-1.91, 4.83, 0.18, copper],
    [-0.42, 5.19, 0.43, iron],
    [-0.162, 5.4, 0.14, brass],
    [0.117, 5.09, 0.34, bronze],
    [2.327, 4.85, 0.159, brass],
    [4.64, 5.119, 0.427, copper],
    [4.91, 5.39, 0.19, brass],
    [9.45, 5.12, 0.31, bronze],
    [9.73, 5.39, 0.253, brass],
  ]
  b.box(enamel, 0, 1.87, 0, 4.5, 15.74, 4.5)
  for (const [y, w, h, c] of trims) b.box(c, 0, y, 0, w, h, w)
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const x = 2.214 * sx,
        z = 2.214 * sz
      b.rod(brass, 0.147, [x, -5.16, z], [x, 9.82, z], 12)
      for (const y of [-1.31, 0.32, 4.27, 5.2, 8.97]) {
        b.rod(copper, 0.231, [x, y - 0.18, z], [x, y + 0.18, z], 12)
        b.rod(brass, 0.256, [x, y - 0.051, z], [x, y + 0.051, z], 12)
      }
      b.ball(brass, x, 9.964, z, 0.211, 0.251, 0.211)
    }
  const update = []
  for (const side of [-1, 1]) {
    const frame = group(landmark, side * 2.467, 7.157, 0)
    frame.rotation.y = (side * PI) / 2
    frame.scale.setScalar(1.842)
    update.push(dial(frame, metal, face, false))
    b.box(iron, 2.29 * side, 3.31, 0, 0.17, 1.76, 3.95)
    for (let i = -2; i <= 2; i++) {
      const z = i * 0.751,
        h = 1.13 + 0.31 * cos(i * 17)
      b.rod(brass, 0.068, [side * 2.418, 3.929, z - 0.31], [side * 2.418, 3.929, z + 0.31], 8)
      paper.box(
        i === 1 ? 0xe1aa64 : 0xffedb6,
        side * 2.41,
        3.893 - h * 0.5,
        z,
        0.03,
        h,
        0.592,
        0,
        0,
        0.037 * side
      )
      for (let k = 0; k < 4; k++)
        paper.box(
          k ? 0x746653 : red,
          side * 2.464,
          3.73 - 0.119 * k,
          z,
          0.018,
          0.039,
          k ? 0.29 + 0.134 * sin(i * 3 + k) : 0.42
        )
      b.ball(copper, side * 2.502, 3.93, z, 0.093, 0.093, 0.093)
    }
    b.box(black, 0, 6.955, side * 2.276, 3.99, 3.87, 0.093)
    for (let i = -2; i <= 2; i++) {
      const y = 6.093 + 0.32 * cos(i * 1.43)
      b.rod(brass, 0.036, [i * 0.624, y, side * 2.347], [i * 0.624, 8.87, side * 2.347], 8)
      b.rod(copper, 0.095, [i * 0.624, y, side * 2.347], [i * 0.624, y + 0.84, side * 2.347], 8)
    }
    for (const h of [-4.28, -3.45, -2.62, -1.19, 0.851, 1.604]) {
      b.box(0x416260, 2.3 * side, h, 0, 0.1, 0.688, 3.94)
      b.box(brass, 2.41 * side, h, 0, 0.073, 0.228, 0.868)
      b.box(black, 2.46 * side, h, 0, 0.056, 0.11, 0.671)
      b.box(0x426361, 0, h, 2.3 * side, 3.944, 0.688, 0.1)
      b.box(brass, 0, h, 2.41 * side, 0.868, 0.228, 0.073)
      b.box(black, 0, h, 2.46 * side, 0.671, 0.111, 0.056)
    }
  }
  // Both sides of a gear are on one axle, so they can share a single draw.
  for (const [x, y, r, speed] of [
    [-0.671, 7.504, 1.047, 1],
    [0.853, 6.29, 0.758, -1.4],
  ]) {
    const wheel = group(landmark, x, y, 0)
    const cog = press(wheel, metal)
    for (const side of [-1, 1]) {
      const z = side * 2.522
      cog.rim(brass, 0, 0, z, r * 0.859, r * 0.149, 0, 30)
      for (let i = 0; i < 20; i++) {
        const a = (i * PI) / 10
        cog.box(brass, r * sin(a), r * cos(a), z, 0.179 * r, 0.254 * r, 0.18, 0, 0, -a)
        if (i % 5 === 0) cog.box(copper, 0, 0, z, 0.133 * r, r * 1.78, 0.161, 0, 0, (i * PI) / 20)
      }
      cog.rod(brass, 0.208, [0, 0, z], [0, 0, z + 0.241 * side])
    }
    cog.finish()
    update.push((t) => {
      wheel.rotation.z = speed * (0.35 * t + 0.025 * sin(t * 7))
    })
  }
  // The roof is a fluted copper cloche. Its handle and brass ribs also
  // read in top-down play, where the clock faces can only be seen edge-on.
  const bells = [
    [0, 9.85],
    [2.76, 9.85],
    [2.93, 9.99],
    [2.93, 10.21],
    [2.65, 10.3],
    [2.512, 10.58],
    [2.431, 11.04],
    [2.208, 11.59],
    [1.846, 12.042],
    [1.31, 12.397],
    [0.757, 12.6],
    [0.219, 12.7],
    [0, 12.72],
  ]
  b.shape(
    new T.LatheGeometry(
      bells.map((p) => new T.Vector2(...p)),
      48
    ),
    copper,
    0,
    0,
    0
  )
  for (const [y, r] of [
    [10.011, 2.922],
    [10.352, 2.603],
    [12.564, 0.797],
  ])
    b.rim(brass, 0, y, 0, r, 0.073, PI / 2, 48)
  for (let i = 0; i < 12; i++) {
    const a = (i * PI) / 6
    b.pipe(
      brass,
      0.034,
      bells.slice(4, 11).map(([r, y]) => [r * sin(a), y + 0.026, r * cos(a)])
    )
  }
  b.rod(bronze, 0.262, [0, 12.55, 0], [0, 13.07, 0], 18)
  b.rim(brass, 0, 13.34, 0, 0.471, 0.105)
  b.finish()
  paper.finish()
  return (t) => {
    for (const tick of update) tick(t)
  }
}

export function createPantry(scene) {
  const map = typeof document === 'undefined' ? null : atlasTexture(1)
  const metal = new T.MeshStandardMaterial({
    vertexColors: true,
    map,
    bumpMap: map,
    bumpScale: 0.018,
    roughness: 0.369,
    metalness: 0.49,
  })
  const veg = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.61, side: T.DoubleSide })
  const gauge = porcelain(true),
    face = porcelain(false)
  const root = group(scene)
  const moving = [
    clock(root, metal, face),
    carousel(root, metal, face),
    boiler(root, metal, gauge, -1, -17.8, -29.4),
    boiler(root, metal, gauge, 1, 47, -23.5),
  ]
  const rails = [
    [
      [-15.69, 7.51, -13.66],
      [-11.87, 8.26, -25.76],
    ],
    [
      [18.83, 10.54, -16.88],
      [11.45, 9.58, -31.81],
    ],
    [
      [-20.48, 10.65, -46.37],
      [-1.71, 12.36, -53.15],
    ],
    [
      [21.25, 13.04, -56.71],
      [45.61, 11.65, -53.98],
    ],
    [
      [43.79, 10.58, -39.75],
      [50.2, 12.71, -31.69],
    ],
  ]
  for (const [i, [a, b]] of rails.entries()) {
    const row = group(root)
    row.userData.overhead = true
    row.userData.obstacle = { x: (a[0] + b[0]) / 2, z: (a[2] + b[2]) / 2, r: 4.8, y: 13 }
    rail(row, metal, a, b)
    for (const k of [0.21, 0.67]) {
      const at = V(...a).lerp(V(...b), k)
      moving.push(harvest(row, veg, ...at.toArray(), (k === 0.21) !== (i % 2 === 1) ? 'basil' : 'peppers'))
    }
  }
  return (s, t) => {
    for (const tick of moving) tick(t)
  }
}
