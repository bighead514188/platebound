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
import { spots } from './level.js'
import { steamGates } from './annex-level.js'

const { PI, sin, cos } = Math,
  half = PI / 2,
  tau = 2 * PI
const ink = 0x162629,
  cedar = 0x683821,
  copper = 0xb4693c,
  blue = 0x165563,
  enamel = 0xe4e6d8,
  ivory = 0xffe4a1
const steelwork = paint(0x72888a, 0.73, 0.33)
function base(scene, id) {
  const { x, y, z } = spots[id]
  return group(scene, x, y, z)
}
function lamp(g, x, y, z, r, thick = 0.031) {
  const light = paint(0xffffff, 0.19, 0.3)
  light.emissiveIntensity = 0.76
  const o = ring(g, light, x, y, z, r, thick)
  return (on, ready = 0xf8b451) => {
    light.color.set(on ? 0x2fa795 : ready)
    light.emissive.set(on ? 0x38efc7 : ready)
    return o
  }
}
function bolts(g, x, y, z, r, n = 12) {
  for (let i = 0; i < n; i++) {
    const a = (tau * i) / n
    cyl(g, brass, x + r * sin(a), y, z + r * cos(a), 0.039, 0.042, 0.043, 6)
  }
}
function flange(g, x, y, z, r, tint = teal) {
  cyl(g, navy, x, y + 0.037, z, r, 0.087, r + 0.026, 48)
  cyl(g, tint, x, y + 0.079, z, r - 0.07, 0.066, r - 0.035, 48)
  ring(g, brass, x, y + 0.091, z, r - 0.06, 0.026)
  bolts(g, x, y + 0.127, z, r - 0.153)
}
// Ceramic dial with a black scale, red warning sector and a moving brass pivot.
function gauge(g, x, y, z, r, yaw = PI) {
  const dial = group(g, x, y, z)
  dial.rotation.y = yaw
  dial.scale.setScalar(r)
  for (const [radius, depth, w, c] of [
    [1, 0.29, 0, navy],
    [0.964, 0.28, 0.09, brass],
    [0.87, 0.16, 0.17, ink],
    [0.816, 0.113, 0.222, cream],
  ]) {
    cyl(dial, c, 0, 0, w, radius, depth, radius, 40).rotation.x = half
  }
  ring(dial, steel, 0, 0, 0.263, 0.86, 0.036).rotation.x = 0
  for (let j = -12; j <= 12; j++) {
    const a = j * 0.187
    box(
      dial,
      j < -7 ? red : ink,
      0.672 * sin(a),
      0.672 * cos(a),
      0.286,
      0.028,
      0.079 + (j % 3 === 0 ? 0.117 : 0),
      0.023
    ).rotation.z = -a
  }
  box(dial, teal, 0, -0.34, 0.295, 0.57, 0.062, 0.02)
  box(dial, ink, 0, -0.432, 0.295, 0.35, 0.037, 0.02)
  const lever = group(dial, 0, 0, 0.315)
  box(lever, red, 0, 0.274, 0, 0.066, 0.89, 0.05)
  cyl(lever, brass, 0, 0, 0.043, 0.125, 0.119).rotation.x = half
  cyl(lever, ink, 0, 0, 0.109, 0.056, 0.05).rotation.x = half
  batch(dial)
  batch(lever)
  return (value) => {
    lever.rotation.z = 2.2 - 4.4 * value
  }
}
function waterMat() {
  const m = paint(0x358e9f, 0.3, 0.24)
  m.emissive.set(0x082e39)
  m.emissiveIntensity = 0.77
  m.onBeforeCompile = (shader) => {
    shader.uniforms.clock = m.userData.clock
    shader.fragmentShader =
      'uniform float clock;\n' +
      shader.fragmentShader.replace(
        '#include <normal_fragment_maps>',
        `
      #include <normal_fragment_maps>
      vec2 uvWave=vViewPosition.xy+vec2(vViewPosition.z*.7,0.);
      float turn=sin(4.1*uvWave.x+clock)+.35*cos(uvWave.y*11.+clock*.41);
      float ripple=sin(2.7*turn+7.*uvWave.y+1.3*clock);
      normal = normalize(normal+.032*vec3(turn,ripple,turn*ripple));
      diffuseColor.rgb += vec3(.035,.061,.074)*pow(abs(ripple),14.)*.66;
    `
      )
  }
  m.userData.clock = { value: 0 }
  return m
}
function basin(root, id, water, r) {
  const g = base(root, id)
  cyl(g, ink, 0, 0.018, 0, r + 0.11, 0.051)
  cyl(g, enamel, 0, 0.073, 0, r + 0.09, 0.17, r - 0.08, 48)
  ring(g, blue, 0, 0.139, 0, r + 0.07, 0.03)
  ring(g, cream, 0, 0.172, 0, r, 0.053)
  ring(g, teal, 0, 0.17, 0, r - 0.082, 0.016)
  cyl(g, water, 0, 0.151, 0, r - 0.069, 0.026, r - 0.07, 52)
  const bubbles = group(g)
  for (let i = 0; i < 24; i++) {
    const a = i * 2.39996,
      d = (0.56 + 0.27 * sin(i * 1.35)) * r
    ball(bubbles, enamel, sin(a) * d, 0.172, cos(a) * d, 0.014 + 0.027 * ((i % 4) / 4), 0.018, 0.032, 6)
  }
  for (let i = 0; i < 3; i++) ring(g, 0x8ac8c4, 0.14, 0.17, 0.098, 0.28 + 0.3 * i, 0.01)
  batch(bubbles)
  batch(g)
  return (t) => {
    bubbles.rotation.y = 0.34 * t
  }
}
function ports(g, color) {
  for (const k of [-1, 1]) {
    cyl(g, ink, 0.97 * k, 0.255, 0.22, 0.18, 0.4)
    cyl(g, brass, 0.97 * k, 0.461, 0.22, 0.168, 0.11)
    ring(g, color, 0.97 * k, 0.523, 0.22, 0.144, 0.039)
    cyl(g, ink, 0.97 * k, 0.507, 0.22, 0.1, 0.054)
  }
  // The two enamel caps bend around a rigid bridge, like the receiving sockets.
  for (let i = 0; i < 3; i++) {
    const s = i - 1
    const clip = box(g, i === 1 ? cream : color, 0.56 * s, 0.14, -0.39, 0.47, 0.048, 0.102, 0.019)
    clip.rotation.y = 0.67 * s
    if (s) box(g, color, 0.8 * s, 0.14, -0.72, 0.109, 0.05, 0.36, 0.022)
  }
}
function heater(scene, id, hot) {
  const g = base(scene, id)
  flange(g, 0, 0, 0, 1.11, hot ? red : blue)
  cyl(g, navy, 0, 0.124, 0, 0.883, 0.052)
  const glow = paint(hot ? 0xf98242 : 0x94dce0)
  glow.emissive.set(hot ? 0xff521c : 0x46b4e4)
  glow.emissiveIntensity = 1.35
  if (hot) for (const r of [0.27, 0.52, 0.76]) ring(g, glow, 0, 0.17, 0, r, 0.039)
  for (let i = -5; i <= 5; i++) {
    const size = Math.sqrt(0.735 - (i * 0.15) ** 2)
    box(g, hot ? steel : teal, 0.15 * i, 0.186, 0, 0.073, 0.066, size * 2)
  }
  if (!hot) ring(g, glow, 0, 0.157, 0, 0.85, 0.027)
  batch(g)
}
function locks(parent, water) {
  const frame = group(parent)
  const foam = basin(frame, 'soak', water, 1.43)
  heater(frame, 'mist', false)
  heater(frame, 'dryPad', true)
  // Double-walled sink, copper supply pipes, column gauge and overflow.
  box(frame, steelwork, 32, -4.67, 5.61, 20, 0.51, 7.25, 0.22)
  for (const x of [22.23, 41.77]) {
    box(frame, steelwork, x, -2.08, 5.61, 0.38, 5.14, 7.25, 0.13)
    box(frame, brass, x, 0.54, 5.61, 0.44, 0.072, 7.26)
  }
  for (const z of [2.15, 9.05]) {
    box(frame, steelwork, 32, -2.15, z, 19.42, 5.03, 0.24, 0.11)
    box(frame, brass, 32, 0.37, z, 19.42, 0.1, 0.31)
  }
  const waterTop = box(frame, water, 32, -3.29, 5.57, 19.28, 0.12, 6.64)
  const pontoon = group(frame)
  // A return manifold ties the visible copper pipes to the sink wall.
  pipe(frame, copper, 0.15, [
    [30.37, -0.18, 3.65],
    [30.37, -0.25, 4.1],
    [32, -0.28, 4.16],
    [33.63, -0.25, 4.1],
    [33.63, -0.18, 3.65],
  ])
  for (let j = 0; j < 6; j++) {
    const v = 29.91 + 0.82 * j
    cyl(frame, steel, v, 0.42, 2.15, 0.066, 0.104, 0.065, 8)
  }
  for (const k of [-1, 1]) {
    box(frame, blue, 32 + 4 * k, -2, 2, 2.05, 2.7, 0.154, 0.06)
    for (let i = 0; i < 7; i++) box(frame, steelwork, 32 + 4 * k, -3.08 + 0.364 * i, 1.87, 1.67, 0.128, 0.115)
  }
  for (const x of [25, 39]) {
    const raft = group(pontoon, x, 0, 6.25)
    box(raft, cedar, 0, -0.38, 0, 3.76, 0.46, 3.01, 0.082)
    for (let j = -4; j <= 4; j++) {
      const offset = j * 0.42
      box(raft, j % 2 ? 0xd09452 : 0xc4894a, offset, -0.115, 0, 0.409, 0.23, 3.09, 0.035)
      for (const k of [-1, 1]) {
        cyl(raft, brass, offset, 0.014, 1.14 * k, 0.045, 0.02, 0.045, 8)
        box(raft, teal, 1.719 * k, -0.26, 0, 0.1, 0.4, 3.14)
      }
    }
    for (const k of [-1, 1]) {
      box(raft, brass, 0, -0.067, k * 1.14, 3.794, 0.17, 0.17)
      box(raft, teal, 0, -0.44, k * 1.48, 3.867, 0.34, 0.17)
    }
    batch(raft)
    for (const k of [-1, 1]) {
      const u = x + k * 1.56
      pipe(frame, copper, 0.092, [
        [u, -4.6, 7.98],
        [u, -0.39, 7.98],
        [u, -0.36, 8.64],
        [u, -2, 8.64],
      ])
    }
  }
  const valve = group(frame, 32, 0, -6.94)
  valve.userData.obstacle = { x: 32, z: -6.94, y: 3.86, r: 1.14 }
  cyl(valve, blue, 0, 1.37, 0, 1.01, 2.78)
  for (const h of [0.16, 0.43, 2.17, 2.69]) cyl(valve, brass, 0, h, 0, 1.09, 0.098)
  ball(valve, copper, 0, 2.78, 0, 1, 0.66, 1, 28)
  cyl(valve, steel, 0, 3.36, 0, 0.3, 0.52)
  ring(valve, red, 0, 3.68, 0, 0.67, 0.094)
  for (let i = 0; i < 3; i++) box(valve, red, 0, 3.68, 0, 1.28, 0.123, 0.099).rotation.y = (i * PI) / 3
  const pressure = gauge(valve, 0, 2.16, -1, 0.94)
  const indicator = gauge(valve, 0, 2.16, 1, 0.94, 0)
  batch(valve)
  for (const k of [-1, 1]) {
    const x = 32 + 7 * k
    pipe(frame, copper, 0.153, [
      [32, 0.85, -7],
      [32 + k * 1.56, -0.51, -6.77],
      [x, -0.48, -6.85],
      [x, -0.78, -9.15],
    ])
    pipe(frame, copper, 0.149, [
      [x, -0.6, -1.6],
      [x, -1.65, 0.22],
      [32 + 2 * k, -1.69, 0.63],
      [32 + 1.63 * k, -1.42, 2.84],
      [32 + 1.63 * k, -0.18, 3.65],
    ])
    for (let j = 0; j < 4; j++)
      cyl(frame, brass, 32 + (2 + j * 1.38) * k, -1.65, 0.42, 0.181, 0.11).rotation.z = half
  }
  // The bread rolls along the ribbed wringer. A copper slide follows its stroke.
  const bed = base(frame, 'ram')
  box(bed, ink, 0, 0.03, 2.06, 2.52, 0.059, 5.79)
  for (let i = 0; i < 21; i++) {
    const z = -0.56 + i * 0.26
    cyl(bed, i % 3 ? steelwork : brass, 0, 0.036, z, 0.11, 2.26, 0.11, 14).rotation.z = half
  }
  for (const k of [-1, 1]) {
    box(bed, red, k * 1.38, 0.051, 2.06, 0.39, 0.128, 5.96, 0.04)
    for (let j = 0; j < 6; j++) {
      const z = -0.29 + 0.91 * j
      box(bed, ivory, k * 1.38, 0.123, z, 0.322, 0.02, 0.108).rotation.y = -0.44 * k
      cyl(bed, brass, k * 1.38, 0.133, z + 0.41, 0.047, 0.034, 0.045, 6)
    }
    const rail = group(bed, k * 2.4, 0, 2.1)
    box(rail, teal, 0, 0.05, 0, 0.44, 0.53, 5.5, 0.09)
    cyl(rail, brass, 0, 0.481, 0, 0.144, 5.5).rotation.x = half
    for (const u of [-2.35, 0, 2.35]) cyl(rail, copper, 0, 0.354, u, 0.21, 0.56)
    batch(rail)
  }
  const eccentric = group(bed, 0, 0.189, 0)
  // Inlaid coil matches the folded profile of the roller socket.
  pipe(
    eccentric,
    ivory,
    0.04,
    Array.from({ length: 28 }, (_, i) => {
      const a = i * 0.386,
        r = 0.076 + i * 0.018
      return [r * cos(a), 0, r * sin(a)]
    })
  )
  batch(eccentric)
  const loaded = lamp(bed, 0, 0.178, 0, 0.77)
  const slide = box(bed, paint(gold, 0.7, 0.22), 0, 0.131, 0, 2.23, 0.052, 0.122)
  slide.material.emissiveIntensity = 0.3
  const joint = base(frame, 'union')
  flange(joint, 0, 0, 0, 1.37, blue)
  ports(joint, 0x48e9ee)
  const sealed = lamp(joint, 0, 0.145, 0, 1.22)
  cyl(joint, blue, 0, 0.67, 1.85, 0.61, 1.39)
  for (const h of [0.3, 1.29]) ring(joint, copper, 0, h, 1.85, 0.61, 0.08)
  const flow = gauge(joint, 0, 1.15, 1.31, 0.56)
  for (const k of [-1, 1]) {
    pipe(joint, copper, 0.144, [
      [k * 0.97, 0.21, 0.22],
      [k * 0.95, 0.22, 1.77],
      [k * 0.72, 0.47, 1.9],
      [k * 0.34, 0.77, 1.88],
    ])
  }
  batch(bed)
  batch(joint)
  batch(frame)
  return (s, t) => {
    const f = s.flags
    pressure(f.waterline)
    indicator(f.waterline)
    flow(f.waterline)
    loaded(f.primed || f.flood)
    sealed(s.players[1].mount === 'union' || f.flood)
    slide.position.z = f.waterline * 4.02
    pontoon.position.y = -2.36 + 2.45 * f.waterline + 1.26 * f.rise
    waterTop.position.y = pontoon.position.y - 0.82 + sin(t * 1.85) * 0.034
    foam(t)
  }
}
// The trolley is carried on two sloping rails. Its cross-slide traverses the
// entire track; the high-pressure steam strikes only the central pickup shoe.
function trolley(parent) {
  const fixed = group(parent),
    car = group(parent),
    axle = group(parent)
  const road = group(fixed, 13, 2.27, 13)
  road.rotation.z = -Math.atan(1 / 7)
  for (const k of [-1, 1]) {
    const z = 4.74 * k
    box(road, navy, 0, 0, z, 17.86, 0.4, 0.41)
    box(road, steelwork, 0, 0.19, z, 17.86, 0.14, 0.55)
    box(road, brass, 0, 0.263, z, 17.86, 0.035, 0.194)
    box(road, teal, 0, -0.18, z, 17.86, 0.16, 0.65)
    for (let i = 0; i < 23; i++) {
      const x = (i - 11) * 0.786
      box(road, i % 2 ? teal : brass, x, 0.14, z, 0.18, 0.112, 0.64)
      cyl(road, steel, x, 0.215, z + 0.22 * k, 0.053, 0.059, 0.06, 8)
    }
    for (const x of [5.6, 20.28]) {
      const y = 1.9 + (20 - x) / 7
      cyl(fixed, blue, x, -6 + y / 2 + 2.48, z + 13, 0.32, y + 4.96)
      for (const h of [y - 1.12, y - 1.57, -4.88]) cyl(fixed, copper, x, h, z + 13, 0.41, 0.164)
      box(fixed, brass, x, y - 0.74, z + 13, 0.83, 0.27, 0.77, 0.098)
    }
  }
  for (let i = -4; i <= 4; i++) {
    const x = i * 1.8
    box(road, teal, x, -0.46, 0, 0.25, 0.31, 9.5)
    for (const k of [-1, 1]) box(road, copper, x, -0.69, k * 2.3, 0.17, 0.16, 5.16).rotation.y = 0.381 * k
  }
  batch(road)
  // A pair of brass tramlines runs down the planks into the departure bay.
  const station = group(fixed, 32, 2.016, 13)
  for (const k of [-1, 1]) {
    for (const side of [-1, 1]) {
      box(station, side === 1 ? brass : cedar, 0, 0.006, k * (2.72 + 0.078 * side), 17.75, 0.022, 0.094)
    }
    for (let j = -7; j <= 7; j++) cyl(station, steel, j * 1.128, 0.032, k * 2.72, 0.053, 0.026, 0.054, 6)
    for (let j = 0; j < 4; j++) {
      const x = 23.8 + j * 0.84 - 32
      box(station, navy, x, 0.024, k * 0.406, 0.164, 0.028, 0.86).rotation.y = k * 0.52
      box(station, brass, x + 0.057, 0.047, k * 0.406, 0.072, 0.024, 0.86).rotation.y = k * 0.52
    }
  }
  batch(station)
  const jets = steamGates.map(({ x, dir }) => {
    const y = 2 + (20 - x) / 7,
      z = 13 - dir * 1.77
    const steam = group(fixed, x, y, z)
    box(steam, 0x752e1e, 0, -0.83, 0, 0.9, 0.55, 6.23, 0.14)
    for (let j = -4; j <= 4; j++) {
      const v = j * 0.7
      cyl(steam, ink, 0, -0.487, v, 0.31, 0.36)
      ring(steam, brass, 0, -0.337, v, 0.264, 0.052)
      for (const k of [-1, 1]) box(steam, 0xd68c34, k * 0.366, -0.54, v, 0.161, 0.08, 0.4).rotation.y = 0.33
    }
    // The empty side of each manifold has a turquoise expansion joint.
    for (let i = 0; i < 4; i++) {
      box(steam, teal, 0, -0.59, (3.54 + i * 0.69) * dir, 0.98, 0.13, 0.64)
      box(steam, 0x99e4c7, 0, -0.505, (3.54 + i * 0.69) * dir, 0.47, 0.062, 0.18)
    }
    batch(steam)
    const haze = new T.ShaderMaterial({
      uniforms: { density: { value: 0.42 } },
      transparent: true,
      depthWrite: false,
      vertexShader: `
      varying float edge;
      void main(){
        vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.);
        edge=abs(dot(normalize(-p.xyz),normalize(normalMatrix*normal)));
        gl_Position=projectionMatrix*p;
      }`,
      fragmentShader: `
      uniform float density;
      varying float edge;
      void main(){
        gl_FragColor=vec4(1.,.91,.78,density*edge*edge);
      }`,
    })
    const particles = new T.InstancedMesh(new T.SphereGeometry(1, 8, 6), haze, 72)
    particles.frustumCulled = false
    steam.add(particles)
    const dummy = new T.Object3D()
    const fire = paint(0xf48434, 0.25, 0.37)
    fire.emissive.set(0xff7936)
    const stripe = box(steam, fire, 0, -0.256, 0, 0.38, 0.08, 6.19, 0.036)
    return (s, t) => {
      for (let i = 0; i < 72; i++) {
        const h = (t * 1.47 + i * 0.38197) % 1
        const dz = (i % 9) - 4
        const r = 0.075 + 0.339 * sin(PI * h)
        dummy.position.set(
          sin(i * 14 + t * 4) * 0.43 * h,
          -0.21 + h * 2.56,
          dz * 0.7 + 0.28 * h * cos(i * 9.41 + t * 1.5)
        )
        dummy.scale.set(r, 0.074 + 0.66 * sin(PI * h), r)
        dummy.updateMatrix()
        particles.setMatrixAt(i, dummy.matrix)
      }
      particles.instanceMatrix.needsUpdate = true
      const hit = s.cart.recoil > 0 && Math.abs(s.cart.x - x) < 3.4
      haze.uniforms.density.value = hit ? 0.76 : 0.47
      stripe.material.emissiveIntensity = hit ? 2 : 0.66 + 0.18 * sin(t * 10)
    }
  })
  const drive = group(car, 0, 0, -1.3),
    steer = group(car, 0, 0, 1.3)
  box(car, red, 0, -0.317, 0, 3.94, 0.61, 5.92, 0.124)
  box(car, copper, 0, -0.13, 0, 4, 0.18, 6, 0.084)
  for (let i = -6; i <= 6; i++) box(car, i % 2 ? 0xac7548 : 0xb97c44, 0.296 * i, -0.049, 0, 0.285, 0.092, 5.837)
  for (const k of [-1, 1]) {
    box(car, blue, 0, -0.031, k * 2.854, 3.998, 0.139, 0.282, 0.05)
    box(car, brass, k * 1.78, -0.027, 0, 0.104, 0.108, 5.94)
    for (let i = -5; i <= 5; i++) cyl(car, steel, 0.339 * i, 0.062, k * 2.854, 0.048, 0.074, 0.048, 6)
    cyl(axle, steel, 0, -0.61, k * 4.69, 0.365, 0.54).rotation.x = half
    cyl(axle, copper, 0, -0.61, k * 4.39, 0.412, 0.137).rotation.x = half
    box(axle, ink, 0, -0.694, 0, 1.31, 0.46, 9.24)
    cyl(axle, steel, k * 0.51, -0.5, 0, 0.092, 9.19).rotation.x = half
  }
  flange(drive, 0, 0, 0, 1.115, red)
  const ready = lamp(drive, 0, 0.161, 0, 1.014)
  flange(steer, 0, 0, 0, 1.123, teal)
  const engaged = lamp(steer, 0, 0.158, 0, 1.013)
  const bars = group(steer)
  ports(bars, 0x77d3c9)
  bars.rotation.y = -half
  for (const k of [-1, 1]) {
    for (let i = -1; i <= 1; i++) {
      const o = box(drive, ivory, 0.31 * i, 0.139, 0.51 * k, 0.15, 0.046, 0.24)
      o.rotation.y = 0
    }
    box(drive, brass, 0, 0.124, 0.662 * k, 1.53, 0.13, 0.122)
  }
  for (const k of [-1, 1]) {
    box(steer, ivory, k * 0.2, 0.129, -0.81, 0.41, 0.027, 0.091).rotation.y = -k * 0.41
    box(steer, ivory, k * 0.2, 0.129, 0.81, 0.41, 0.027, 0.091).rotation.y = k * 0.41
    for (let j = 0; j < 3; j++) {
      const x = k * (1.31 + j * 0.135)
      box(car, brass, x, 0.014, 0, 0.051, 0.046, 4.59)
    }
    cyl(car, steel, -1.58, 0.18, k * 0.62, 0.118, 0.29)
    ring(car, brass, -1.58, 0.28, k * 0.62, 0.128, 0.036)
  }
  const roll = group(drive, 0, 0.114, 0)
  cyl(roll, cedar, 0, 0, 0, 0.191, 1.24).rotation.x = half
  for (let j = 0; j < 11; j++) {
    const angle = (j * tau) / 11
    box(roll, j % 2 ? gold : cream, 0.191 * sin(angle), 0.191 * cos(angle), 0, 0.073, 0.038, 1.238).rotation.z =
      -angle
  }
  for (const g of [bars, roll, drive, steer, car, axle, fixed]) batch(g)
  return (s, t) => {
    const { x, y, z, spin, steer } = s.cart
    car.position.set(x, y, z)
    car.rotation.z = 0.031 * sin(14 * t) * Math.min(1, s.cart.recoil * 4)
    axle.position.set(x, y, 13)
    roll.rotation.z = spin
    bars.rotation.x = steer * 0.23
    ready(s.players[0].mount === 'drive' || s.flags.docked)
    engaged(s.players[1].mount === 'reins' || s.flags.docked)
    for (const jet of jets) jet(s, t)
  }
}

function pulley(g, x, y, z, r) {
  const hub = group(g, x, y, z)
  cyl(hub, ink, 0, 0, 0, r, 0.36).rotation.z = half
  for (const side of [-1, 1]) {
    cyl(hub, copper, 0.13 * side, 0, 0, r + 0.04, 0.089).rotation.z = half
    cyl(hub, blue, 0.2 * side, 0, 0, r - 0.066, 0.074).rotation.z = half
    for (let j = 0; j < 6; j++) {
      box(hub, brass, side * 0.25, 0, 0, 0.058, 0.064, 1.74 * r).rotation.x = (j * PI) / 6
    }
    cyl(hub, steel, 0.29 * side, 0, 0, r * 0.21, 0.2).rotation.z = half
  }
  batch(hub)
  return hub
}

function frostDoor(parent) {
  const cold = base(parent, 'frost')
  flange(cold, 0, 0, 0, 2.46, blue)
  cyl(cold, 0xa8e4ef, 0, 0.119, 0, 2.18, 0.062, 2.16, 48)
  const cool = lamp(cold, 0, 0.158, 0, 2.12, 0.05)
  for (let j = 0; j < 6; j++) {
    const a = (PI * j) / 3
    const spoke = group(cold)
    spoke.rotation.y = a
    box(spoke, cream, 0, 0.166, 0.916, 0.114, 0.02, 1.79)
    for (const k of [-1, 1]) box(spoke, cream, 0.238 * k, 0.169, 1.32, 0.098, 0.031, 0.71).rotation.y = k * 0.81
    batch(spoke)
  }
  const edges = []
  for (const [x, y, z, w] of [
    [20, 8, 38.05, 4],
    [25.9, 6.3, 38.86, 4.3],
  ]) {
    const g = group(parent, x, y, z)
    g.userData.obstacle = { x, y: y + 2.1, z, r: w * 0.48 }
    for (const k of [-1, 1]) {
      cyl(g, blue, k * (w / 2 - 0.09), 1, 0, 0.089, 2.02)
      ball(g, brass, k * (w / 2 - 0.09), 2.01, 0, 0.114)
      cyl(g, steel, k * (w / 2 - 0.09), 0.16, 0, 0.153, 0.27)
    }
    for (const h of [0.16, 0.77, 1.37, 2.01])
      cyl(g, h === 2.01 ? brass : steel, 0, h, 0, 0.067, w - 0.21).rotation.z = half
    for (let j = -5; j <= 5; j++) cyl(g, steel, j * 0.313, 0.962, 0, 0.033, 1.86, 0.033, 8)
    batch(g)
    edges.push(g)
  }
  batch(cold)
  return (s) => {
    cool(s.flags.gale, 0x79c4d9)
    edges[1].visible = s.flags.gale
  }
}

function tower(parent, water) {
  const g = group(parent)
  const snow = frostDoor(g)
  const steam = basin(g, 'kettle', water, 1.22)
  const drops = basin(g, 'jug', water, 1.4)
  const fan = base(g, 'fan')
  flange(fan, 0, 0, 0, 1.69, teal)
  cyl(fan, ink, 0, 0.091, 0, 1.448, 0.064)
  const wind = lamp(fan, 0, 0.178, 0, 1.503)
  const impeller = group(fan)
  for (let i = 0; i < 9; i++) {
    const a = (i * tau) / 9
    const blade = ball(impeller, brass, 0.84 * sin(a), 0.145, 0.84 * cos(a), 0.267, 0.058, 0.626, 20)
    blade.rotation.y = a + 0.36
  }
  cyl(impeller, red, 0, 0.175, 0, 0.32, 0.146)
  bolts(impeller, 0, 0.26, 0, 0.23, 6)
  for (let i = 1; i <= 6; i++) ring(fan, steelwork, 0, 0.235, 0, 0.25 * i, 0.024)
  for (let i = 0; i < 5; i++) box(fan, steel, 0, 0.239, 0, 0.036, 0.041, 2.96).rotation.y = (i * PI) / 5
  batch(impeller)
  batch(fan)
  const band = base(g, 'clutch')
  flange(band, 0, 0, 0, 1.04, teal)
  const active = lamp(band, 0, 0.145, 0, 0.92)
  for (const k of [-1, 1]) {
    cyl(band, navy, 0, 0.76, 0.49 + k * 0.34, 0.36, 0.169).rotation.x = half
    cyl(band, brass, 0, 0.76, 0.49 + k * 0.34, 0.24, 0.19).rotation.x = half
  }
  cyl(band, copper, 0, 0.76, 0.49, 0.25, 0.56).rotation.x = half
  box(band, blue, 0, 0.49, 0.86, 0.69, 0.98, 0.25, 0.1)
  batch(band)
  cyl(g, teal, 6, 5.07, 22.35, 0.626, 2.13)
  cyl(g, brass, 6, 6.11, 22.35, 0.705, 0.21)
  ball(g, copper, 6, 6.2, 22.35, 0.605, 0.275, 0.605)
  const drive = gauge(g, 6, 5.34, 21.78, 0.735)
  for (const u of [3, 9]) {
    pipe(g, brass, 0.118, [
      [u, 4.11, 21.71],
      [u, 4.19, 22.52],
      [6, 4.32, 22.66],
      [6, 4.89, 22.28],
    ])
  }
  for (let j = 0; j < 7; j++) {
    const x = 4.91 + j * 0.35
    ring(g, brass, x, 4.37, 22.63, 0.15, 0.047).rotation.y = half
  }
  const flag = paint(0xb2f6e0)
  flag.transparent = true
  flag.opacity = 0.62
  flag.depthWrite = false
  const wisps = group(g, 3, 4.3, 21)
  for (let j = 0; j < 13; j++) {
    const x = sin(j * 2.4) * 1.24,
      z = cos(j * 2.4) * 1.24
    pipe(wisps, flag, 0.017, [
      [x, 0, z],
      [x, 0.61, z + 0.096],
      [x * 0.89, 1.44, z + 0.37],
      [x * 0.82, 2.19, z + 1.18],
    ])
  }
  const pole = group(g, 1, 8, 37.55)
  cyl(pole, teal, 0, 0.8, 0, 0.57, 1.58)
  for (const h of [0.2, 1.42]) ring(pole, brass, 0, h, 0, 0.58, 0.064)
  ball(pole, copper, 0, 1.61, 0, 0.61, 0.23, 0.61)
  pipe(pole, steel, 0.094, [
    [0, 0.61, 0],
    [0.82, 0.62, -0.118],
    [1.32, 0.51, -0.62],
    [1.72, 0.317, -1.13],
  ])
  batch(pole)
  const tray = base(g, 'basket')
  flange(tray, 0, 0, 0, 1.49, red)
  const loaded = lamp(tray, 0, 0.152, 0, 1.29)
  for (let i = -3; i <= 3; i++) box(tray, brass, 0.28 * i, 0.142, 0, 0.149, 0.047, 1.82 - 0.133 * Math.abs(i))
  batch(tray)
  // The loaded basket and character share a transform. The balance drops as the car climbs.
  const carrier = base(g, 'cage')
  cyl(carrier, cedar, 0, 0.059, 0, 1.278, 0.117)
  ring(carrier, brass, 0, 0.118, 0, 1.21, 0.069)
  const seated = lamp(carrier, 0, 0.151, 0, 1.066)
  for (const k of [-1, 1]) {
    pipe(carrier, steel, 0.053, [
      [k * 1.13, 0.052, 0],
      [k * 1.12, 1.12, 0],
      [k * 0.77, 2.02, 0],
      [0, 2.36, 0],
    ])
    cyl(carrier, brass, k * 1.129, 0.513, 0, 0.114, 0.73)
  }
  batch(carrier)
  const wheels = []
  for (const [x, y, z] of [
    [14.85, 4, 22.35],
    [11.85, 8, 36.95],
  ]) {
    cyl(g, teal, x, y + 1.43, z, 0.382, 2.84)
    for (const h of [0.12, 0.61, 2.9]) cyl(g, brass, x, y + h, z, 0.473, 0.151)
    wheels.push(pulley(g, x, y + 2.7, z, 0.51))
  }
  pipe(g, cedar, 0.048, [
    [14.86, 7.26, 22.28],
    [15.22, 9.07, 29.3],
    [11.85, 11.27, 36.95],
    [11.67, 9.61, 36.29],
    [11, 8.11, 35.18],
  ])
  pipe(g, steel, 0.058, [
    [13.45, 6.43, 21],
    [14.72, 10.16, 28],
    [16, 10.43, 35],
  ])
  pipe(g, steel, 0.048, [
    [13.45, 6.43, 21],
    [14.85, 7.26, 22.35],
  ])
  const balance = group(g, 12.25, 7.42, 35)
  cyl(balance, copper, 0, 0, 0, 0.58, 1.43)
  for (const h of [-0.58, 0.58]) ring(balance, brass, 0, h, 0, 0.552, 0.064)
  cyl(balance, ink, 0, 2.43, 0, 0.05, 4.84)
  batch(balance)
  batch(g)
  return (s, t) => {
    const f = s.flags,
      n = s.players[1]
    const fly = n.flight?.kind === 'lift'
    const power = f.turning || f.aloft
    const travel = fly ? n.flight.t / n.flight.duration : f.raised ? 1 : 0
    impeller.rotation.y = power ? t * 9 : 0
    active(power)
    wind(power)
    drive(power ? 0.88 + 0.04 * sin(21 * t) : 0.08)
    wisps.visible = power
    flag.opacity = 0.39 + 0.29 * sin(10 * t)
    wisps.scale.y = 1.2 + 0.12 * cos(t * 9)
    carrier.position.set(
      fly ? n.x : 13.45 + 2.55 * travel,
      fly ? n.y : 4 + 4 * travel,
      fly ? n.z : 21 + 14 * travel
    )
    for (const wheel of wheels) wheel.rotation.x = travel * 29
    balance.position.y = 7.42 - 3.06 * travel
    seated(n.mount === 'cage' || fly || f.raised)
    loaded(fly || f.raised)
    steam(t)
    drops(t)
    snow(s)
  }
}

export function createAnnex(scene) {
  const water = waterMat()
  const parts = [
    [locks, 32, 0, 32],
    [trolley, 13, 13, 32],
    [tower, 11, 28, 38],
  ].map(([build, x, z, r]) => {
    const root = group(scene)
    return { root, x, z, r, update: build(root, water) }
  })
  return (s, t) => {
    water.userData.clock.value = t
    for (const part of parts) {
      part.root.visible = s.players.some((p) => Math.hypot(p.x - part.x, p.z - part.z) < part.r)
      if (part.root.visible) part.update(s, t)
    }
  }
}
