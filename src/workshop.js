import * as T from 'three'
import {
  group,
  mesh,
  box,
  cyl,
  pipe,
  ring,
  ball,
  paint,
  batch,
  red,
  navy,
  teal,
  cream,
  gold,
  steel,
  brass,
} from './counters.js'
import { boiler, spots, surfaces } from './level.js'
import { atlasTexture } from './materials.js'

const { sin, cos, PI } = Math
const half = PI / 2,
  tau = 2 * PI
const oxide = 0x165052,
  copper = 0xb15933,
  bronze = 0x77412a,
  scarlet = 0xb73c23,
  lagoon = 0x087f84
const V = (p) => new T.Vector3(...p)
function turnProfile(g, c, rows, x = 0, y = 0, z = 0) {
  const geo = new T.LatheGeometry(
    rows.map(([r, h]) => new T.Vector2(r, h)),
    56
  )
  return mesh(g, geo, c, x, y, z)
}
function glaze(color, metal = 0.48, rough = 0.34) {
  const m = paint(color, metal, rough)
  m.bumpMap = atlasTexture(1)
  m.bumpScale = 0.022
  return m
}
function bolts(g, n, y, r, s) {
  for (let j = 0; j < n; j++) {
    const a = (tau * j) / n
    cyl(g, bronze, r * sin(a), y, r * cos(a), s, s * 0.83, s, 6).rotation.y = a
  }
}
// Every hose has an upstream and a downstream end. A moving reflection travels
// along its actual spline so a partner can follow a signal around a corner.
function conduit(g, updates, coords, read, color = 0x87f1e5, width = 0.076, coat = brass) {
  const curve = new T.CatmullRomCurve3(coords.map(V))
  const length = curve.getLength()
  const tube = mesh(g, new T.TubeGeometry(curve, Math.ceil(length * 4 + 6), width, 8), coat, 0, 0, 0)
  const count = Math.max(1, Math.round(length / 3))
  const shell = new T.MeshStandardMaterial({
    color: 0x133537,
    roughness: 0.25,
    metalness: 0.46,
    emissive: color,
  })
  const glowing = group(g)
  const pin = ball(glowing, shell, 0, 0, 0, width * 1.24)
  const up = new T.Vector3(0, 1, 0)
  for (let j = 0; j <= count; j++) {
    const u = 0.035 + (j / count) * 0.93
    const v = curve.getPointAt(u)
    const rot = new T.Quaternion().setFromUnitVectors(up, curve.getTangentAt(u))
    const cap = cyl(g, navy, ...v.toArray(), width * 1.4, width * 2.37, width * 1.4, 12)
    cap.quaternion.copy(rot)
    const contact = cyl(glowing, shell, ...v.toArray(), width * 1.45, width * 0.82, width * 1.45, 12)
    contact.quaternion.copy(rot)
  }
  updates.push((s, t) => {
    const power = +read(s)
    shell.emissiveIntensity = power * 1.54
    pin.visible = power > 0.02
    if (pin.visible) curve.getPointAt(((t * 4.6) / length) % 1, pin.position)
  })
  return tube
}
let dialMap
function dialTexture() {
  if (dialMap) return dialMap
  const c = document.createElement('canvas')
  c.width = c.height = 512
  const pen = c.getContext('2d')
  const paper = pen.createRadialGradient(256, 252, 22, 256, 256, 256)
  paper.addColorStop(0, '#fff2cb')
  paper.addColorStop(0.82, '#ebd2a6')
  paper.addColorStop(1, '#886948')
  pen.fillStyle = paper
  pen.fillRect(0, 0, 512, 512)
  pen.translate(256, 256)
  for (const [color, a, b] of [
    ['#bb4f35', -2.25, -1.23],
    ['#ad8951', -1.21, 1.63],
    ['#137f62', 1.65, 2.25],
  ]) {
    pen.strokeStyle = color
    pen.lineWidth = 22
    pen.beginPath()
    pen.arc(0, 0, 213, a - half, b - half)
    pen.stroke()
  }
  pen.textAlign = 'center'
  pen.fillStyle = '#36291c'
  for (let i = 0; i <= 50; i++) {
    const a = -2.25 + i * 0.09
    pen.save()
    pen.rotate(a)
    pen.fillRect(-2.1, -201, i % 5 ? 3 : 6, i % 5 ? 19 : 36)
    pen.restore()
    if (!(i % 5)) {
      pen.font = 'bold 26px serif'
      pen.fillText(i / 5, sin(a) * 139, -cos(a) * 139 + 9)
    }
  }
  pen.font = 'bold 22px serif'
  pen.fillText('B A R', 0, -63)
  pen.font = 'italic 20px serif'
  pen.fillText('No.  08', 0, 94)
  dialMap = new T.CanvasTexture(c)
  dialMap.colorSpace = T.SRGBColorSpace
  return dialMap
}
function gauge(g, x, y, z, r, yaw = 0) {
  const rim = group(g, x, y, z)
  rim.rotation.y = yaw
  rim.rotateX(-0.17)
  rim.scale.setScalar(r)
  cyl(rim, navy, 0, 0, 0, 1.08, 0.42, 1, 48).rotation.x = half
  ring(rim, brass, 0, 0, 0.22, 1, 0.082).rotation.x = 0
  ring(rim, bronze, 0, 0, 0.22, 0.935, 0.026).rotation.x = 0
  mesh(
    rim,
    new T.CircleGeometry(0.944, 64),
    new T.MeshStandardMaterial({ map: dialTexture(), roughness: 0.48, emissive: 0x322217 }),
    0,
    0,
    0.228
  )
  const needle = group(rim, 0, 0, 0.268)
  box(needle, 0x922514, 0, 0.303, 0, 0.052, 1.04, 0.044, 0.016)
  ball(needle, navy, 0, 0, 0.024, 0.093)
  ball(needle, gold, 0, 0, 0.064, 0.062)
  batch(needle)
  batch(rim)
  return (amount) => {
    needle.rotation.z = 2.25 - 4.5 * amount
  }
}
function handWheel(g, x, y, z, r, c) {
  const hub = group(g, x, y, z)
  hub.scale.setScalar(r)
  ring(hub, c, 0, 0, 0, 1, 0.147).rotation.x = 0
  cyl(hub, navy, 0, 0, 0, 0.277, 0.44).rotation.x = half
  cyl(hub, gold, 0, 0, 0.224, 0.184, 0.15, 0.184, 6).rotation.x = half
  for (let j = 0; j < 6; j++) {
    const a = (j * PI) / 3
    cyl(hub, c, 0.55 * sin(a), 0.55 * cos(a), 0, 0.073, 0.87, 0.095, 10).rotation.z = -a
    ball(hub, c, sin(a), cos(a), 0, 0.166)
  }
  batch(hub)
  return hub
}
function fountain(scene, updates) {
  const { x, y, z } = spots.tap
  const g = group(scene, x, y, z)
  const base = group(g, 0, 0, -0.58)
  cyl(base, oxide, 0, 0.106, 0, 0.76, 0.21, 0.91)
  cyl(base, navy, 0, 0.41, 0, 0.26, 0.63)
  cyl(base, brass, 0, 0.83, 0, 0.41, 0.46)
  for (const v of [0.23, 0.58, 1.06]) ring(base, brass, 0, v, 0, 0.32, 0.073)
  cyl(base, teal, 0, 0.85, 0.31, 0.156, 0.68).rotation.x = half
  const handle = handWheel(base, 0, 0.85, 0.68, 0.62, lagoon)
  // The copper feed skirts the back of the bowl, leaving the walking line clear.
  conduit(
    g,
    updates,
    [
      [0, 0.8, -0.78],
      [0, 0.48, -1.19],
      [-0.38, 0.094, -1.48],
      [-3.8, 0.088, -1.48],
      [-5.85, 0.1, -1.48],
      [-6.14, 0.21, -1.52],
      [-6.23, 0.54, -1.52],
    ],
    (s) => s.flags.water,
    0x71f4ff,
    0.091
  )
  pipe(g, brass, 0.13, [
    [-6.23, 0.38, -1.52],
    [-6.23, 1.25, -1.52],
    [-6.23, 1.57, -1.25],
    [-6.23, 1.63, -0.81],
    [-6.23, 1.35, -0.69],
  ])
  for (const h of [0.56, 0.7, 1.17]) cyl(g, navy, -6.23, h, -1.52, 0.157, 0.084)
  cyl(g, steel, -6.23, 1.33, -0.69, 0.168, 0.21)
  const water = group(g, -6.23, 0.31, -0.69)
  const glass = paint(0x90e6ec, 0.11, 0.1)
  glass.transparent = true
  glass.opacity = 0.79
  glass.depthWrite = false
  const stream = cyl(water, glass, 0, 0.47, 0, 0.085, 0.95, 0.061, 16)
  const wave = ring(water, glass, 0, 0.03, 0, 0.34, 0.022)
  const wheel = gauge(base, 0.72, 0.55, 0, 0.32)
  batch(g)
  batch(base)
  let level = 0,
    last = -1
  updates.push((s, t) => {
    level = s.flags.water ? Math.min(1, level + Math.max(0, t - last) * 1.72) : 0
    last = t
    handle.rotation.z = level * 3.39
    wheel(0.98 * level)
    water.visible = !!level
    stream.scale.x = stream.scale.z = 0.91 + 0.09 * sin(t * 27)
    wave.scale.setScalar(((t * 1.6) % 1) + 0.27)
  })
}
function burner(scene, updates, q, hot) {
  const g = group(scene, q.x, q.y, q.z)
  cyl(g, navy, 0, 0.064, 0, 1.16, 0.128, 1.21, 48)
  ring(g, steel, 0, 0.14, 0, 1.07, 0.079)
  cyl(g, hot ? bronze : oxide, 0, 0.126, 0, 0.96, 0.048)
  for (let j = 1; j <= 3; j++) ring(g, navy, 0, 0.167, 0, 0.23 * j, 0.064)
  for (let j = 0; j < 8; j++) {
    const a = (j * PI) / 4
    box(g, steel, 0.912 * cos(a), 0.182, 0.912 * sin(a), 0.29, 0.091, 0.127, 0.036).rotation.y = -a
  }
  if (hot) {
    const verts = [],
      uv = [],
      idx = []
    for (let j = 0; j < 20; j++) {
      const a = (j * tau) / 20
      for (let k = 0; k <= 5; k++) {
        const v = k / 5,
          r = 0.764 - 0.084 * v
        for (const sign of [-1, 1]) {
          const angle = a + sign * 0.104 * (1 - v * v)
          const h = 0.47 + 0.13 * cos(1.81 * j)
          verts.push(r * cos(angle), 0.166 + v * h, r * sin(angle))
          uv.push(j, v)
          const b = verts.length / 3 - 1
          if (sign === 1 && k > 0) idx.push(b - 3, b - 2, b, b, b - 1, b - 3)
        }
      }
    }
    const shape = new T.BufferGeometry()
    shape.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
    shape.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    shape.setIndex(idx)
    const heat = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
      blending: T.AdditiveBlending,
      uniforms: { time: { value: 0 } },
      vertexShader: `
     varying float v;uniform float time;
     void main(){
        v=uv.y;vec3 p=position;
        p.y+=v*v*(.082*sin(time*16.+uv.x*3.)+.065*sin(time*23.+2.*uv.x));
        p.x+=v*v*.056*sin(time*15.+uv.x);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0);
     }`,
      fragmentShader: `
      varying float v;
      void main(){
       vec3 c=mix(vec3(.07,.58,1.74),vec3(1.7,.46,.038),smoothstep(.02,.33,v));
       gl_FragColor=vec4(c,1.-smoothstep(.34,1.,v));}
     `,
    })
    const jets = mesh(g, shape, heat, 0, 0, 0)
    jets.castShadow = false
    updates.push((s, t) => {
      heat.uniforms.time.value = t
    })
  } else
    for (let j = 0; j < 12; j++) {
      const a = (j * PI) / 6
      cyl(g, 0x81b9c6, 0.58 * sin(a), 0.166, 0.58 * cos(a), 0.076, 0.088, 0.068, 8)
    }
  batch(g)
}

// Spring-loaded plates compress independently of the trapped charge. Leaving
// one releases the piston, even when the accumulator is still glowing.
function treadle(scene, updates, q, r, load, charge = load) {
  const g = group(scene, q.x, q.y, q.z),
    foot = group(g)
  const hue = q.role ? lagoon : scarlet
  cyl(g, navy, 0, 0.033, 0, r, 0.103, r + 0.066, 40)
  ring(g, brass, 0, 0.081, 0, r - 0.03, 0.069)
  cyl(foot, hue, 0, 0.111, 0, r - 0.14, 0.141, r - 0.086, 40)
  cyl(foot, navy, 0, 0.157, 0, r - 0.32, 0.066, r - 0.32, 40)
  for (let j = -3; j <= 3; j++) {
    const len = 2 * Math.sqrt((r - 0.42) ** 2 - (r * 0.16 * j) ** 2)
    box(foot, steel, 0, 0.193, r * 0.16 * j, len, 0.031, 0.041)
  }
  const lamp = group(g)
  const signal = paint(0x19413c, 0.36, 0.19)
  ring(lamp, signal, 0, 0.193, 0, r - 0.216, 0.034)
  for (let j = 0; j < 10; j++) {
    const a = (tau * j) / 10
    cyl(g, cream, (r - 0.043) * sin(a), 0.144, (r - 0.043) * cos(a), 0.046, 0.027, 0.046, 6)
  }
  batch(g)
  batch(foot)
  updates.push((s) => {
    foot.position.y = load(s) ? -0.083 : 0
    lamp.position.y = foot.position.y
    signal.emissive.set(0x40ffda)
    signal.emissiveIntensity = charge(s) * 1.34
  })
}
function accumulator(scene, updates) {
  const { x, z } = boiler
  const g = group(scene, x, 0, z)
  g.userData.obstacle = { x, z, r: 4.32, y: 9 }
  // Riveted copper jacket over a much wider cast-iron base. The lower
  // platform coincides with the cylinder players collide against.
  const tank = turnProfile(g, glaze(0xc56736, 0.7, 0.31), [
    [2.4, -4.8],
    [2.94, -3.2],
    [3.32, 0.54],
    [3.37, 0.95],
    [3.37, 5.18],
    [3.31, 5.67],
    [3.11, 6.11],
    [2.78, 6.47],
    [2.18, 6.86],
    [1.55, 7.1],
    [0.72, 7.2],
    [0, 7.2],
  ])
  const jacket = group(g)
  jacket.add(tank)
  cyl(g, navy, 0, -1.82, 0, 4.44, 5.56, 4.24, 48)
  for (const v of [-3.5, -1, 1, 1.51]) ring(g, brass, 0, v, 0, 4.25, 0.161)
  cyl(g, teal, 0, 1.29, 0, 4.26, 0.56, 4.38, 56)
  bolts(g, 32, 1.588, 3.99, 0.1)
  for (const v of [1.7, 2.53, 4.82, 5.49]) {
    ring(g, brass, 0, v, 0, 3.374, 0.116)
    ring(g, bronze, 0, v - 0.16, 0, 3.35, 0.052)
  }
  cyl(g, oxide, 0, 3.68, 0, 3.395, 2.14, 3.395, 56)
  for (let j = 0; j < 24; j++) {
    const a = (j * tau) / 24
    for (const v of [2.87, 4.47]) {
      const stud = cyl(g, brass, 3.4 * sin(a), v, 3.4 * cos(a), 0.091, 0.14, 0.091, 6)
      stud.rotation.set(half, a, 0, 'YXZ')
    }
    if (j % 2 === 0)
      pipe(
        g,
        brass,
        0.054,
        [
          [3.32, 5.35],
          [3.27, 5.87],
          [2.64, 6.65],
          [1.62, 7.097],
          [0.62, 7.22],
        ].map(([r, h]) => [r * sin(a), h, r * cos(a)])
      )
  }
  cyl(g, teal, 0, 7.34, 0, 1.04, 0.41, 1.43)
  cyl(g, navy, 0, 7.82, 0, 0.5, 1.18, 0.68)
  for (const v of [7.57, 8.24]) cyl(g, brass, 0, v, 0, 0.704, 0.13)
  const cap = group(g, 0, 8.53, 0)
  cyl(cap, scarlet, 0, 0, 0, 0.38, 0.4, 0.91)
  ring(cap, gold, 0, -0.2, 0, 0.91, 0.055)
  ball(cap, navy, 0, 0.241, 0, 0.218)
  const meters = []
  for (const a of [0, half, PI, -half]) meters.push(gauge(g, 3.47 * sin(a), 3.82, 3.47 * cos(a), 1.26, a))
  for (const k of [-1, 1]) {
    pipe(g, brass, 0.205, [
      [k * 2.61, 2, 1.84],
      [k * 3.14, 2.11, 2.06],
      [k * 3.31, 3.14, 2.16],
      [k * 3.21, 5.71, 2],
      [k * 2.3, 6.1, 1.58],
    ])
    for (const h of [3.41, 4.95]) cyl(g, navy, k * 3.3, h, 2.11, 0.269, 0.19)
    const v = handWheel(g, k * 3.25, 3.72, 2.39, 0.51, red)
    updates.push((s, t) => {
      v.rotation.z = k * (s.pressure * 1.6 + (s.flags.belt ? 0.2 * sin(t * 3) : 0))
    })
  }
  batch(g)
  batch(cap)
  updates.push((s, t) => {
    cap.position.y = 8.53 + s.pressure * (0.29 + 0.062 * sin(t * 26))
    for (const meter of meters) meter(0.041 + s.pressure * 0.93 + 0.01 * sin(28 * t))
  })
  const connections = group(scene)
  conduit(
    connections,
    updates,
    [
      [-7, 0.86, -30],
      [-5.4, 0.86, -30],
      [-4.13, 1.8, -30],
      [-2.65, 2.48, -30.2],
    ],
    (s) => s.pressure,
    0x7feaff,
    0.168
  )
  conduit(
    connections,
    updates,
    [
      [2.68, 3.36, -34.27],
      [3.91, 3.03, -35.5],
      [4.55, 1.35, -35.5],
      [5.65, -1.82, -35.5],
      [7, -2.07, -35.5],
    ],
    (s) => s.pressure,
    0x92fbf5,
    0.19
  )
  conduit(
    connections,
    updates,
    [
      [2.5, 3.38, -41],
      [2.32, 3.32, -42],
      [0.25, 3.26, -42.04],
      [-3.65, 3.29, -42],
      [-4.65, 2.24, -41.5],
      [-5.1, 2.27, -38.46],
      [-5.1, 0.22, -36.11],
      [-7, -2, -35.5],
    ],
    (s) => s.flags.belt,
    0xffd489,
    0.118
  )
  const meter = gauge(connections, -7, 1.75, -31.41, 0.56)
  box(connections, teal, -7, 1.12, -31.55, 0.46, 0.76, 0.4, 0.085)
  batch(connections)
  updates.push((s) => meter(0.95 * s.pressure))
  treadle(
    scene,
    updates,
    spots.ballast,
    1.39,
    (s) => s.flags.ballast,
    (s) => s.pressure
  )
}
function bellows(scene, updates) {
  const g = group(scene, 0, surfaces.kiln.y, 0)
  for (const i of [0, 1]) {
    const q = i ? spots.feedR : spots.feedL,
      dest = i ? spots.ovenL : spots.ovenR
    treadle(
      scene,
      updates,
      q,
      1.12,
      (s) => s.feed[i] === 1,
      (s) => s.feed[i]
    )
    conduit(
      g,
      updates,
      [
        [q.x, 0.089, q.z],
        [12.9, 0.112, q.z],
        [13.27, 0.143, q.z + (i ? -0.8 : 0.8)],
        [13.44, i ? 0.23 : 0.048, -42],
        [13.65, 0.12, dest.z],
        [14.51, 0.08, dest.z],
      ],
      (s) => s.feed[i],
      i ? 0x6af7e6 : 0xffb265,
      0.067,
      i ? teal : red
    )
  }
  batch(g)
}

// A tilt-head mixer occupies the well inside the elevated cutting bench.
// The offcut engages its water pump. The retaining pin holds the drive open
// until the pull on the drawer completes. All heights here are world heights.
function mixer(scene, updates) {
  const x = 29.48,
    z = -42.1
  const g = group(scene, x, 0, z)
  g.userData.obstacle = { x, z, r: 2.38, y: 9.2 }
  const enamel = glaze(0x8f251b, 0.35, 0.245),
    nickel = glaze(0xcec6b3, 0.8, 0.23)
  const table = group(g)
  box(g, teal, 0, -2.5, 0, 4.18, 7, 4.9, 0.17)
  box(g, navy, 0, 1.1, 0, 4.52, 0.26, 5.33, 0.11)
  box(table, enamel, 0, 1.42, 0, 4.25, 0.54, 5.14, 0.24)
  cyl(g, brass, 0, 1.76, 0.53, 1.53, 0.28, 1.66)
  cyl(g, navy, 0, 1.95, 0.53, 1.41, 0.14)
  const bowl = turnProfile(
    table,
    nickel,
    [
      [0.01, 1.93],
      [1.13, 1.93],
      [1.27, 2.03],
      [1.35, 2.43],
      [1.66, 2.86],
      [1.84, 3.53],
      [1.91, 4.23],
      [1.91, 4.43],
      [1.83, 4.43],
      [1.73, 3.56],
      [1.46, 2.9],
      [1.06, 2.4],
      [0.01, 2.31],
    ],
    0,
    0,
    0.46
  )
  bowl.receiveShadow = true
  ring(g, steel, 0, 4.41, 0.46, 1.91, 0.082)
  pipe(g, steel, 0.129, [
    [1.72, 4.29, 0.48],
    [2.21, 4.05, 0.48],
    [2.18, 3.39, 0.48],
    [1.52, 3.03, 0.48],
  ])
  cyl(g, cream, 0, 3.7, 0.46, 1.716, 0.18, 1.67, 48)
  for (let j = 0; j < 25; j++) {
    const a = j * 2.39996,
      r = 0.63 + (0.9 * (j % 8)) / 8
    ball(g, 0xedd6a1, r * sin(a), 3.78, 0.46 + r * cos(a), 0.18 + 0.11 * cos(3 * a), 0.11, 0.24, 7)
  }
  box(table, enamel, 0, 4.03, -1.82, 1.66, 5.04, 1.41, 0.42)
  for (const k of [-1, 1]) {
    cyl(g, steel, k * 0.85, 6.47, -1.82, 0.419, 0.21).rotation.z = half
    cyl(g, brass, k * 0.98, 6.47, -1.82, 0.176, 0.076, 0.176, 6).rotation.z = half
    for (let j = 0; j < 5; j++) box(g, navy, k * 0.83, 2.92 + j * 0.16, -1.85, 0.035, 0.081, 0.65)
  }
  const head = group(g, 0, 6.47, -1.82)
  const body = group(head)
  box(body, enamel, 0, 0.43, 1.67, 2.78, 2.14, 4.94, 0.84)
  box(head, steel, 0, 0.235, 1.654, 2.81, 0.45, 4.956, 0.211)
  for (const k of [-1, 1]) {
    for (let j = 0; j < 10; j++) box(head, navy, k * 1.4, 0.25, 0.08 + j * 0.127, 0.036, 0.264, 0.062)
    box(head, bronze, k * 1.412, 0.242, 2.71, 0.036, 0.33, 1.32, 0.016)
    box(head, brass, k * 1.421, 0.25, 2.68, 0.053, 0.072, 1.18, 0.021)
  }
  const shaft = group(head, 0, -0.59, 2.28)
  cyl(shaft, navy, 0, -0.02, 0, 0.94, 0.27, 0.99)
  ring(shaft, gold, 0, -0.18, 0, 0.91, 0.058)
  cyl(shaft, steel, 0.22, -0.49, 0, 0.256, 0.67)
  cyl(shaft, navy, 0.22, -0.87, 0, 0.334, 0.13)
  for (let j = 0; j < 8; j++) {
    const a = (PI * j) / 8
    pipe(
      shaft,
      steel,
      0.037,
      [
        [0.14, -0.83],
        [0.38, -1.09],
        [0.76, -1.66],
        [0.78, -2.25],
        [0.57, -2.68],
        [0, -2.79],
        [-0.57, -2.68],
        [-0.78, -2.25],
        [-0.76, -1.66],
        [-0.38, -1.09],
        [-0.14, -0.83],
      ].map(([r, h]) => [0.22 + r * cos(a), h, r * sin(a)])
    )
  }
  const button = group(head)
  const indicator = paint(0x193734, 0.23, 0.17)
  ball(button, indicator, 0, 0.222, 4.16, 0.234)
  ring(head, navy, 0, 0.222, 4.14, 0.256, 0.066).rotation.x = 0
  batch(shaft)
  batch(head)
  batch(g)
  let angle = 0,
    last = 0
  updates.push((s, t) => {
    const motor = s.flags.cut && !s.flags.drawer
    if (motor) angle += Math.min(0.2, Math.max(0, t - last)) * (s.flags.latch ? 6 : 2.8)
    last = t
    shaft.rotation.y = angle
    const n = s.players[1]
    const release = s.flags.drawer
      ? 1
      : n.action === 'handle'
        ? T.MathUtils.smoothstep(1.6 - n.actionTime, 0.33, 1.58)
        : 0
    head.rotation.x = -0.4 * release
    indicator.emissive.set(s.flags.latch ? 0x44edc4 : motor ? 0xf99a2a : 0x4f1106)
  })
  const hoses = group(scene)
  conduit(
    hoses,
    updates,
    [
      [24.5, 3.92, -48],
      [25.4, 3.91, -46.69],
      [26.2, 3.91, -45.26],
      [26.7, 3.24, -44.56],
      [27.27, 2.41, -44.2],
      [28.61, 2.3, -43.99],
    ],
    (s) => s.flags.cut,
    0xffb84a,
    0.095
  )
  conduit(
    hoses,
    updates,
    [
      [29.53, 1.73, -41.21],
      [30, 1.43, -39.54],
      [30.37, 2.33, -39.35],
      [30.39, 2.71, -38.72],
      [29.51, 2.75, -36],
    ],
    (s) => s.flags.cut,
    0x70e5ee,
    0.117
  )
  conduit(
    hoses,
    updates,
    [
      [34.5, 6.04, -46],
      [35.87, 6.04, -45.31],
      [36.43, 6.04, -43.73],
      [36.53, 5.63, -42.76],
      [36.5, 3.94, -42.43],
      [36.54, 3.61, -40.47],
      [36.52, 3.6, -35.34],
      [36.31, 3.61, -34.68],
      [34.79, 3.66, -34.76],
    ],
    (s) => s.flags.latch,
    0x73f2bb,
    0.086
  )
  batch(hoses)
  treadle(scene, updates, spots.latch, 1.25, (s) => s.flags.latch)
}
// The stepped ice blocks rise out of a cold well on two telescoping racks.
// The stops stay below the walkable surface, including during a retreat.
function coldWell(scene, updates) {
  const g = group(scene, 32, 0, -17.5)
  box(g, navy, 0, -4.39, 0, 11.96, 3.18, 11.16, 0.24)
  box(g, teal, 0, -2.92, 0, 12.03, 0.44, 11.22, 0.14)
  box(g, 0x27718a, 0, -2.71, 0, 11.36, 0.17, 10.74, 0.08)
  for (const k of [-1, 1]) {
    box(g, steel, k * 5.81, -2.6, 0, 0.39, 0.36, 11.1, 0.111)
    box(g, brass, k * 5.8, -3.9, 0, 0.21, 0.13, 11.18, 0.032)
    for (let i = 0; i < 4; i++) {
      const x = k * (4.22 + i * 0.32)
      pipe(g, steel, 0.079, [
        [x, -2.5, -5.6],
        [x, -2.5, 3.8],
        [x - k * 0.16, -2.5, 4.09],
        [x - k * 0.32, -2.5, 3.8],
        [x - k * 0.32, -2.5, -5.6],
      ])
    }
    const q = k === -1 ? surfaces.ice1 : surfaces.ice2
    const x = q.x - 32,
      z = q.z + 17.5
    cyl(g, oxide, x, -1.45, z, 1.46, 2.83, 1.66, 36)
    for (const v of [-1.44, -0.45, 0.04]) ring(g, steel, x, v, z, 1.49, 0.112)
    const lift = group(g, x, 0, z)
    cyl(lift, steel, 0, 1.85, 0, 1.19, 3.8, 1.23, 32)
    cyl(lift, navy, 0, 3.83, 0, 1.43, 0.22)
    box(lift, oxide, 0, 4, 0, q.w - 0.44, 0.32, q.d - 0.42, 0.113)
    for (let j = -6; j <= 6; j++) {
      box(lift, brass, j * 0.25, 3.97, q.d / 2 - 0.196, 0.083, 0.192, 0.079)
    }
    batch(lift)
    updates.push((s, t) => {
      const u = s.flags.ice ? 1 : s.chill
      lift.position.y = q.y - 4.79 - (1 - u) * 2
      lift.scale.y = 1 + 0.004 * (1 - u) * sin(t * 9)
    })
    conduit(
      g,
      updates,
      [
        [k * 4.84, 5.31, -5.41],
        [k * 4.82, 4.86, -5.23],
        [k * 4.82, -1.38, -5.16],
        [k * 4.33, -1.76, -4.32],
        [k * 3.13, -1.74, z],
        [x, -1.17, z],
      ],
      (s) => s.chill,
      0x60dbfc,
      0.17
    )
  }
  batch(g)
}
export function createWorkshop(set) {
  const systems = [
    [spots.tap, (g, f) => fountain(g, f)],
    [
      boiler,
      (g, f) => {
        accumulator(g, f)
        burner(g, f, spots.steam, false)
        burner(g, f, spots.fire, true)
      },
    ],
    [surfaces.kiln, bellows],
    [surfaces.cooler, coldWell],
    [
      surfaces.shelf,
      (g, f) => {
        mixer(g, f)
        burner(g, f, spots.dryer, true)
      },
    ],
  ].map(([center, build]) => {
    const updates = [],
      root = group(set)
    build(root, updates)
    return { root, updates, center }
  })
  return (s, t) => {
    for (const { root, updates, center } of systems) {
      root.visible = s.players.some((p) => Math.hypot(p.x - center.x, p.z - center.z) < 43)
      if (root.visible) for (const fn of updates) fn(s, t)
    }
  }
}
