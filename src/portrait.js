// A continuous facial surface, with three independently animated expression
// channels. The underlying sculpt is derived from CC0 data (docs/SCULPT.md).
import * as T from 'three'
import face from './sculpt.json' with { type: 'json' }

const { abs, cos, sin, PI, exp } = Math
const { smoothstep, clamp } = T.MathUtils
const c = (hex) => new T.Color(hex)
const blush = c(0xc2644b),
  lip = c(0xa3493a),
  shade = c(0x70382c)
const beard = c(0x5c483e),
  soft = c(0xffba83)
function sculpt() {
  const geo = new T.BufferGeometry()
  const xyz = Float32Array.from(face.xyz, (x) => x / 10000)
  const count = xyz.length / 3
  // Keep the open lower edge of the neck tucked into the jacket while the
  // wearer looks down at the worktop and turns toward a moving utensil.
  for (let j = 0; j < xyz.length; j += 3) {
    const w = smoothstep(-xyz[j + 1], 0.83, 1.18)
    xyz[j] *= 1 - 0.56 * w
    xyz[j + 2] *= 1 - 0.44 * w
  }
  const indices = []
  for (let i = 0; i < face.quads.length; i += 4) {
    const [a, b, d, e] = face.quads.slice(i, i + 4)
    indices.push(a, b, d, d, e, a)
  }
  geo.setIndex(indices)
  geo.setAttribute('position', new T.BufferAttribute(xyz, 3))
  geo.computeVertexNormals()
  geo.morphTargetsRelative = true
  geo.morphAttributes.position = ['blink', 'gasp', 'lift'].map((name) => {
    const movement = new Float32Array(xyz.length)
    for (const [id, dx, dy, dz] of face[name]) movement.set([dx / 10000, dy / 10000, dz / 10000], id * 3)
    return new T.BufferAttribute(movement, 3)
  })
  const rgb = new Float32Array(xyz.length)
  const uv = new Float32Array(count * 2)
  for (let i = 0; i < count; i++) {
    const x = abs(xyz[3 * i]),
      y = xyz[3 * i + 1],
      z = xyz[3 * i + 2]
    const front = smoothstep(z, 0.3, 0.65)
    const patch = (u, v, sx, sy) => exp(-(((x - u) / sx) ** 2 + ((y - v) / sy) ** 2)) * front
    const a = c(0xe1a67a)
    a.lerp(blush, 0.58 * patch(0.43, -0.18, 0.17, 0.134) + 0.5 * patch(0, -0.285, 0.12, 0.099))
    a.lerp(beard, 0.32 * patch(0.17, -0.688, 0.42, 0.224) + 0.24 * patch(0.109, -0.403, 0.25, 0.063))
    a.lerp(soft, 0.19 * patch(0.12, 0.259, 0.35, 0.21))
    a.lerp(lip, 0.98 * patch(0.055, -0.522, 0.169, 0.061))
    a.lerp(shade, 0.65 * patch(0.284, 0.014, 0.176, 0.11) + 0.37 * patch(0.059, -0.36, 0.071, 0.04))
    a.lerp(shade, 0.61 * patch(0.189, -0.52, 0.059, 0.045))
    const crevice = (1 - smoothstep(z, 0.607, 0.72)) * patch(0.06, -0.504, 0.26, 0.11)
    const down = 0.84 + 0.16 * geo.attributes.normal.getY(i)
    a.multiplyScalar(down * (1 - 0.93 * crevice) * (1 - 0.25 * smoothstep(x, 0.655, 0.79)))
    a.toArray(rgb, 3 * i)
    uv[2 * i] = xyz[3 * i] * 1.13 + z * 0.65
    uv[2 * i + 1] = y * 1.01 + z * 0.23
  }
  geo.setAttribute('color', new T.BufferAttribute(rgb, 3))
  geo.setAttribute('uv', new T.BufferAttribute(uv, 2))
  return geo
}
const surface = sculpt()
const white = new T.MeshStandardMaterial({ color: 0xffedd4, roughness: 0.34 })
const sheen = new T.MeshBasicMaterial({ color: 0xfff6dc })
function eyeball(head, s) {
  const ball = new T.Mesh(new T.SphereGeometry(0.153, 32, 22), white)
  ball.position.set(s * 0.2765, -0.009, 0.605)
  ball.scale.set(1, 0.927, 0.828)
  ball.receiveShadow = true
  head.add(ball)
  const iris = new T.Group()
  ball.add(iris)
  for (const [r, z, color] of [
    [0.063, 0.14, 0x201a15],
    [0.055, 0.144, 0x5e3921],
    [0.034, 0.15, 0x080708],
  ]) {
    const disc = new T.Mesh(
      new T.SphereGeometry(1, 26, 10),
      new T.MeshStandardMaterial({ color, roughness: 0.2 })
    )
    disc.scale.set(r, r, 0.009)
    disc.position.z = z
    iris.add(disc)
  }
  const glint = new T.Mesh(new T.SphereGeometry(0.009, 8, 5), sheen)
  glint.position.set(0.021, 0.02, 0.159)
  iris.add(glint)
  return iris
}
export function portrait(head, guest, batch, grain) {
  const skin = new T.MeshStandardMaterial({
    vertexColors: true,
    bumpMap: grain('skin'),
    bumpScale: 0.0014,
    roughness: 0.65,
    color: guest ? 0xd3b7a6 : 0xffffff,
  })
  const faceMesh = new T.Mesh(surface, skin)
  head.add(faceMesh)
  faceMesh.receiveShadow = faceMesh.castShadow = true
  const eyes = [-1, 1].map((s) => eyeball(head, s))
  const hair = guest ? 0x281d16 : 0x352116
  const browPivot = new T.Group()
  head.add(browPivot)
  const brow = batch(browPivot)
  const h = batch(head)
  h.ball(0x2a110d, 0, -0.55, 0.57, 0.195, 0.112, 0.081)
  h.ball(hair, 0, 0.238, -0.242, 0.719, 0.72, 0.521)
  for (const s of [-1, 1]) {
    // Vary the widths and colour of the individual locks, not just the silhouette.
    for (let k = 0; k < 10; k++) {
      const u = k / 9
      const path = [
        [0.117, 0.142, 0.804],
        [0.21, 0.163, 0.794],
        [0.317, 0.17, 0.777],
        [0.409, 0.146, 0.745],
        [0.51, 0.101, 0.666],
      ]
      brow.tube(
        k % 3 ? hair : 0x573625,
        0.0059,
        path.map(([x, y, z], i) => [
          s * (x + 0.012 * u),
          y + 0.064 * (u - 0.5) * (1 - i * 0.18) + 0.004 * cos(i * 13 + k),
          z + 0.0024 * sin(k * 3),
        ])
      )
    }
    // Fine curls underneath the turned edge of the toque.
    h.ball(hair, s * 0.605, 0.256, 0.199, 0.113, 0.346, 0.292, -0.12)
    for (let i = 0; i < 14; i++) {
      const u = i / 14
      h.tube(i % 3 === 1 ? 0x55301b : hair, 0.014 + u * 0.007, [
        [s * (0.39 + 0.171 * u), 0.51, 0.59 - 0.319 * u],
        [s * (0.59 + 0.049 * u), 0.334, 0.49 - 0.228 * u],
        [s * (0.634 + 0.052 * u), 0.154, 0.411 - 0.253 * u],
        [s * (0.631 + 0.05 * u), 0.019 - 0.081 * u, 0.33 - 0.178 * u],
      ])
    }
    if (guest) {
      const hoop = Array.from({ length: 23 }, (_, i) => [
        s * 0.27 + 0.203 * cos((PI * i) / 11),
        0.008 + 0.152 * sin((PI * i) / 11),
        0.855,
      ])
      h.tube(0x51351f, 0.014, hoop)
      h.tube(0x51351f, 0.013, [
        [s * 0.472, 0.041, 0.855],
        [s * 0.684, 0.06, 0.475],
        [s * 0.737, 0.061, 0.058],
      ])
    }
  }
  if (guest) {
    h.ball(hair, 0, 0.663, 0.009, 0.661, 0.362, 0.614)
    h.tube(hair, 0.016, [
      [-0.074, 0.051, 0.854],
      [0, 0.076, 0.862],
      [0.074, 0.051, 0.854],
    ])
    for (let i = 0; i < 12; i++)
      h.ball(hair, -0.446 + i * 0.081, 0.553 + 0.067 * sin(i * 0.34), 0.327, 0.276, 0.32, 0.307, -0.51, 0, 0.48)
  } else {
    // Offset forelock and a few copper strands.
    for (let i = 0; i < 14; i++) {
      const q = i * 0.012
      h.tube(i % 3 === 0 ? 0x5a371e : hair, 0.016, [
        [-0.43 + q, 0.48, 0.641],
        [-0.358 + q, 0.369, 0.765],
        [-0.271 + q, 0.31, 0.797],
        [-0.123 + q, 0.28 + 0.44 * q, 0.802],
      ])
    }
  }
  brow.finish()
  h.finish()
  return (t, panic, spill) => {
    const blink = 1 - smoothstep(abs(((t + 0.082) % 3.086) - 1.34), 0.012, 0.098)
    const react = sin(PI * smoothstep(t, 2.11, 3.93))
    const lift = clamp(panic ? 1 : Math.max(react, spill), 0, 1)
    faceMesh.morphTargetInfluences[0] = blink * 0.9
    faceMesh.morphTargetInfluences[1] =
      0.07 +
      lift * 0.47 +
      0.104 * Math.max(0, sin(t * 13.4)) * smoothstep(t, 4.9, 5.38) * (1 - smoothstep(t, 7.12, 7.4))
    faceMesh.morphTargetInfluences[2] = 0.06 + 0.59 * lift
    browPivot.position.y = 0.109 * lift + 0.008 * cos(3.51 * t)
    for (const [i, iris] of eyes.entries()) {
      iris.rotation.x = 0.094 + 0.116 * sin(t * 2.4) - 0.12 * lift
      iris.rotation.y = 0.08 * sin(t * 4.21) + (i ? -1 : 1) * 0.042
      iris.visible = blink < 0.67
    }
  }
}
