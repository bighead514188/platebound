import * as T from 'three'
import { createChef, propBatch } from './actors.js'
import { atlasTexture } from './materials.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

const { PI, sin, cos } = Math
const V = (...arg) => new T.Vector3(...arg)
const { lerp, smoothstep } = T.MathUtils
const teal = 0x23423f,
  steel = 0xc5cac5,
  scarlet = 0xae331b,
  cream = 0xe8dcc7,
  leaf = 0x53662a

function group(parent) {
  const g = new T.Group()
  parent.add(g)
  return g
}

function setup(root) {
  const counter = group(root),
    tray = group(root),
    scraper = group(root)
  const wood = propBatch(counter)
  wood.box(0x6c573f, 0, -0.748, -6.686, 11.923, 1.611, 0.389, 0.044)
  wood.box(0x7d4027, 0, 0.081, -7.85, 11.89, 0.397, 7.692, 0.153)
  const timber = typeof document === 'undefined' ? null : atlasTexture(0)
  const top = new T.Mesh(
    new RoundedBoxGeometry(11.89, 0.224, 7.69, 2, 0.081),
    new T.MeshStandardMaterial({
      color: 0xc8b69d,
      map: timber,
      bumpMap: timber,
      bumpScale: 0.027,
      roughness: 0.68,
    })
  )
  top.castShadow = top.receiveShadow = true
  top.position.set(0, 0.247, -7.84)
  counter.add(top)
  wood.box(0x876543, 0, 0.102, -3.995, 11.86, 0.287, 0.092, 0.036)
  for (let i = 0; i < 21; i++) wood.ball(0xa8916d, (i - 10) * 0.568, 0.139, -3.946, 0.042, 0.042, 0.021)
  // Flour, grains of coarse salt and stray crumbs catch the low side light.
  for (let i = 0; i < 124; i++) {
    const x = 5.36 * sin(i * 9.137) * cos(0.0233 * i),
      z = -5.42 + 1.32 * sin(i * 17.231)
    const r = 0.008 + 0.023 * (0.5 + 0.5 * sin(i * 162.623))
    wood.add(
      new T.DodecahedronGeometry(r),
      i % 3 === 0 ? 0xc79e62 : 0xecdab9,
      x,
      0.358 + r * 0.6,
      z,
      i % 5,
      i % 9
    )
  }
  for (const s of [-1, 1]) {
    wood.box(teal, s * 4.24, 0.385, -7.688, 1.433, 0.046, 4.412, 0.022)
    for (let j = 0; j < 4; j++) wood.box(cream, s * 4.24, 0.409, -5.685 - j * 0.181, 1.437, 0.012, 0.055, 0.006)
    wood.ball(cream, s * 4.25, 0.656, -7.248, 0.696, 0.322, 0.676)
    wood.ball(teal, s * 4.25, 0.95, -7.248, 0.593, 0.072, 0.517)
    wood.ball(0x48612a, s * 4.25, 1.014, -7.248, 0.506, 0.101, 0.478)
    for (let i = 0; i < 8; i++) {
      const x = s * 4.25 + 0.301 * sin((i * PI) / 4),
        z = -7.248 + 0.3 * cos((i * PI) / 4)
      wood.ball(i % 3 === 0 ? 0x22401e : 0x6f883c, x, 1.194, z, 0.124, 0.31, 0.184, 0.625, (i * PI) / 4)
    }
  }
  wood.finish()
  const dish = propBatch(
    tray,
    new T.MeshStandardMaterial({
      vertexColors: true,
      metalness: 0.32,
      roughness: 0.356,
    })
  )
  dish.box(teal, 0, -0.112, 0, 5.558, 0.232, 2.836, 0.104)
  dish.box(cream, 0, -0.029, 0, 5.341, 0.064, 2.605, 0.031)
  for (const s of [-1, 1]) {
    dish.box(teal, 0, 0.027, s * 1.358, 5.45, 0.211, 0.107, 0.052)
    dish.box(teal, s * 2.699, 0.027, 0, 0.126, 0.212, 2.669, 0.056)
    dish.tube(0xb98854, 0.081, [
      [s * 2.72, 0, -0.56],
      [s * 2.987, 0, -0.479],
      [s * 2.987, 0, 0.479],
      [s * 2.72, 0, 0.56],
    ])
  }
  dish.finish()
  const blade = propBatch(
    scraper,
    new T.MeshStandardMaterial({
      vertexColors: true,
      metalness: 0.64,
      roughness: 0.337,
    })
  )
  blade.box(steel, 0, 0.548, 0, 5.682, 1.083, 0.179, 0.088, -0.183)
  blade.box(0xf4f7dd, 0, 0.086, 0.121, 5.591, 0.164, 0.058, 0.029, -0.183)
  blade.box(scarlet, 0, 1.132, -0.106, 5.762, 0.222, 0.309, 0.109)
  for (let i = -2; i < 3; i++) {
    blade.box(0x243031, i * 0.915, 0.625, 0.086, 0.343, 0.482, 0.077, 0.039)
  }
  blade.finish()
  return { counter, tray, scraper }
}
function produce(parent, i) {
  const item = group(parent)
  const b = propBatch(item, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.372 }))
  if (i % 3 === 0) {
    b.add(new T.CylinderGeometry(0.192, 0.043, 0.943, 14), 0xd66c25, 0, 0, 0, -PI / 2)
    b.ball(0xd36e22, 0, 0, -0.45, 0.192, 0.19, 0.091)
    for (let j = 0; j < 3; j++)
      b.ball(
        0xab4719,
        -0.026,
        0.158 - 0.04 * j,
        -0.324 + 0.238 * j,
        0.085 - 0.013 * j,
        0.008,
        0.011,
        0,
        0,
        0.12
      )
    for (let k = 0; k < 3; k++) b.ball(leaf, (k - 1) * 0.12, 0, -0.511, 0.073, 0.103, 0.265, 0, -(k - 1) * 0.4)
  } else {
    const tomato = i % 3 === 1
    b.ball(tomato ? scarlet : 0x74922d, 0, 0, 0, 0.296, 0.279, 0.305)
    for (let j = 0; j < 5; j++) {
      const a = j * PI * 0.4
      b.ball(leaf, 0.081 * sin(a), 0.272, 0.081 * cos(a), 0.065, 0.021, 0.131, 0, a)
    }
    b.ball(leaf, 0, 0.305, 0, 0.031, 0.101, 0.034)
  }
  b.finish()
  return item
}

// A timed, seekable sequence. All poses, including the debris, are functions
// of story time so both players see the same shot even after a late join.
export function createIntro(scene, actors) {
  const root = group(scene)
  root.visible = false
  const chef = createChef()
  root.add(chef.root)
  chef.root.scale.setScalar(2.71)
  const { tray, counter, scraper } = setup(root)
  const grip = group(root)
  const handle = propBatch(grip)
  handle.box(0x55686f, 0, 0.5, 0, 0.218, 1, 0.223, 0.064)
  handle.box(0x923d22, 0, 0.807, 0, 0.275, 0.479, 0.262, 0.11)
  handle.finish()
  const up = V(0, 1, 0)
  const cast = [
    { obj: actors[0].root, x: -0.833, z: 0.296, r: 0, land: -1.11, final: -1.3 },
    { obj: actors[1].root, x: 0.791, z: 0.119, r: 0, land: 1.035, final: 1.3 },
    ...[-2.12, -1.74, -0.104, 0.017, 1.63, 2.21].map((x, i) => ({
      obj: produce(root, i),
      x,
      z: i % 2 === 0 ? -0.598 : 0.749,
      r: i % 3 ? 0.265 : 0.196,
      land: x * (i === 2 ? 4 : 1.16),
      final: [-4.4, -3.4, -0.61, 0.33, 3.074, 4.237][i],
    })),
  ]
  return (t, camera) => {
    if (t < 0) {
      root.visible = false
      for (const { root: obj } of actors) {
        obj.rotation.set(0, PI, 0)
        obj.scale.setScalar(1)
        obj.visible = true
      }
      return ''
    }
    root.visible = true
    const phase = (a, b) => smoothstep(t, a, b)
    const tilt = phase(2.25, 3.59),
      recover = phase(3.77, 4.68)
    const sweep = phase(6.07, 8.19)
    const retract = phase(8.21, 10.75)
    const shove = phase(6.89, 8.05)
    const surprise = sin(PI * phase(2.12, 3.12))
    const watch = phase(4.58, 6.34)
    chef.update(t, 'idle')
    chef.root.position.set(0, -6, -12.346 + watch * 1.133 + 2.606 * sweep - 5 * retract)
    chef.head.rotation.x = 0.129 + 0.133 * phase(0, 2.27) + 0.28 * tilt + 0.187 * watch
    chef.head.rotation.y = 0.09 * sin(t * 3.27) + 0.35 * sin(PI * phase(3.71, 5.58))
    chef.head.rotation.z = 0.143 * sin(t * 2) + 0.235 * surprise
    chef.body.rotation.x = 0.012 + 0.092 * tilt + 0.142 * watch
    chef.body.rotation.z = -0.083 * surprise
    for (let i = 0; i < 2; i++) {
      chef.arms[i].rotation.x =
        -0.87 + 0.204 * tilt + 0.027 * sin(t * 5.379) - 0.216 * surprise + 0.286 * recover
      chef.arms[i].rotation.z = 0
      if (i === 1) chef.arms[i].rotation.x -= 0.749 * watch + 0.212 * sweep
      else {
        chef.arms[i].rotation.z = watch * 0.329
        chef.arms[i].rotation.x -= 0.91 * watch
      }
    }
    const left = chef.arms[0].localToWorld(V(-0.236, -0.928, 0.995))
    const right = chef.arms[1].localToWorld(V(0.236, -0.928, 0.995))
    tray.visible = t < 4.85
    tray.position.lerpVectors(left, right, 0.5)
    tray.position.y += 0.263 - 0.701 * recover
    tray.rotation.x = 0.031 * sin(t * 2.6) + 0.759 * tilt - 0.763 * recover
    tray.rotation.z = 0.035 * sin(t * 4.1) - 0.068 * surprise
    tray.position.z -= 3.261 * recover
    tray.updateMatrixWorld()
    scraper.visible = grip.visible = t >= 5.48 && t < 10.22
    scraper.position.set(
      0.959 * (1 - phase(5.49, 6.84)),
      0.374 + 1.182 * (1 - phase(5.5, 6.731)) + 3.64 * retract,
      -7.89 + 4.046 * sweep - 4.1 * retract
    )
    grip.position.copy(scraper.position).add(V(2.11, 1.11, -0.126))
    const dir = right.clone().sub(grip.position)
    grip.scale.y = dir.length() + 0.209
    grip.quaternion.setFromUnitVectors(up, dir.normalize())
    chef.root.visible = t < 10.62
    counter.position.z = -9 * phase(10.36, 13.41)
    counter.visible = t < 13.42
    for (let i = 0; i < cast.length; i++) {
      const { obj, x, z, r, land, final } = cast[i]
      const hero = i < 2,
        side = Math.sign(x)
      const spill = phase(2.47 + i * 0.039, 3.64 + i * 0.039),
        flip = phase(2.55 + i * 0.039, 3.84 + i * 0.039)
      const drop = phase(7.862 + 0.14 * (i % 2), 10.032 + 0.112 * (i % 2))
      const settle = phase(10.009 + 0.11 * (i % 2), 10.578 + 0.112 * (i % 2))
      const shake = sin(PI * spill)
      const tumble = 2 * PI * (flip + drop)
      const roll = hero ? 0 : phase(10.56, 13.57)
      const centre = hero ? (i === 0 ? 0.69 : 1.145) : 0
      const desk = V(x, r + 0.015, z).applyMatrix4(tray.matrixWorld)
      const bounce = 0.179 * sin(PI * settle)
      const landZ = hero ? -5.863 : -6.065 + z * 0.918
      const finalZ = hero ? 2.5 : 2.095 + sin(i * 3.931) * 2.241
      obj.position.set(
        lerp(lerp(desk.x, land, spill), final, drop) + roll * side * (5.48 - Math.abs(final)),
        lerp(lerp(desk.y, 0.367 + r, spill) + shake * (hero ? 0.891 : 1.44), -3.597 + r, drop) +
          1.172 * sin(drop * PI) +
          bounce +
          centre * (1 - cos(tumble)),
        lerp(lerp(desk.z, landZ + 2.133 * shove, spill), finalZ, drop) - centre * sin(tumble)
      )
      obj.rotation.set(
        tray.rotation.x * (1 - spill) + tumble,
        hero
          ? -side *
              (0.18 +
                0.592 * phase(3.91, 4.5) -
                0.669 * phase(5, 5.63) +
                0.697 * phase(10.69, 11.71) +
                (PI - 0.8) * phase(12.51, 13.75))
          : i + 8 * drop,
        0.189 * side * shake + side * 0.277 * sin(PI * drop) - roll * 4.189 * side
      )
      if (hero) {
        const air = (spill > 0 && spill < 1) || (drop > 0 && drop < 1)
        actors[i].update({ ground: !air }, t)
        obj.rotation.x += 0.19 * sin(2 * PI * phase(11.682 + i * 0.319, 12.339 + i * 0.312))
      }
    }
    // Opening push-in, spill, reaction, sweep, then follow to the bin.
    const shot = (x, y, z, tx, ty, tz, angle) => {
      const target = V(tx, ty, tz)
      const adjust =
        (Math.tan((angle * PI) / 360) / Math.tan((camera.fov * PI) / 360)) * Math.max(1, 1.43 / camera.aspect)
      camera.position.set(x, y, z).sub(target).multiplyScalar(adjust).add(target)
      camera.lookAt(target)
    }
    if (t < 2.48) {
      const u = phase(0, 2.52)
      shot(-1.225 - 1.672 * u, 6.13 - 0.29 * u, 3.078 - 2.874 * u, 0, 4.169 - 0.43 * u, -9.131, 47)
      return '午餐高峰，新手厨师第一天上岗。'
    }
    if (t < 3.88) {
      const a = phase(2.54, 3.84)
      shot(-4.839 + 2.456 * a, 4.712 - 1.931 * a, -0.667, 0, 3.421 - 2.293 * a, -8.329 + 2.16 * a, 43)
      return '「哎呀，托盘！」'
    }
    if (t < 5.48) {
      shot(0.26 - 0.494 * phase(3.88, 5.43), 1.731, -1.436, 0, 1.43, -5.939, 40)
      return '「面包，我们好像掉错地方了……」'
    }
    if (t < 8.08) {
      shot(
        8.071,
        5.574 - 0.886 * sweep,
        -0.244 + 2.919 * sweep,
        0,
        2.031 - 1.445 * sweep,
        -7.239 + 2.97 * sweep,
        44
      )
      return '「这盘得重做。先把洒出来的扫掉吧！」'
    }
    if (t < 10.59) {
      const a = phase(7.94, 10.102)
      shot(
        -1.02 + 1.299 * a,
        2.481 - 4.521 * a,
        3.331 + 5.406 * a,
        0,
        1.231 - 3.979 * a + 0.75 * sin(PI * a),
        -3.462 + 5.962 * a,
        43
      )
      return '「等等！那是垃圾桶啊——」'
    }
    const pull = phase(12.088, 14)
    shot(
      -0.971 + 0.971 * pull,
      -2.12 + 3.63 * pull,
      7.682 + 2.372 * pull,
      0,
      -2.581 + 0.238 * pull,
      2.41 - 2.135 * pull,
      42
    )
    return t < 12.14 ? '「咱俩还能上桌吗？」' : '「能！一起爬出去，回到餐盘上！」'
  }
}
