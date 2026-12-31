import { createMachinery } from './machinery.js'
import { createPantry } from './pantry.js'
import { makeLens } from './lens.js'
import * as T from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { createActor } from './actors.js'
import { createKitchen } from './kitchen.js'
import { createIntro } from './intro.js'
import { createFinale } from './finale.js'
import { createCounters } from './counters.js'
import { platforms, surfaces } from './level.js'
import { createBin } from './bin.js'
import { createAtmosphere } from './atmosphere.js'

const clamp = T.MathUtils.clamp
const V = (x, y, z) => new T.Vector3(x, y, z)
function shadowTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 96
  const ctx = c.getContext('2d')
  const grad = ctx.createRadialGradient(48, 48, 0, 48, 48, 48)
  grad.addColorStop(0, '#160e17db')
  grad.addColorStop(0.55, '#160e1799')
  grad.addColorStop(1, '#160e1700')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 96, 96)
  return new T.CanvasTexture(c)
}
function buildPlayer(scene, i, texture) {
  const actor = createActor(i)
  const drop = new T.Mesh(
    new T.PlaneGeometry(i ? 1.1 : 1.85, 1.05),
    new T.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false })
  )
  drop.rotation.x = -Math.PI / 2
  const cam = new T.PerspectiveCamera(53, 1, 0.065, 64)
  scene.add(actor.root, drop)
  return { actor, cam, drop, look: V(0, 0, 0), follow: V(0, 0, 0) }
}

function footLevel(s, p) {
  let y = -14
  for (const q of platforms) {
    if (q.flag && !s.flags[q.flag]) continue
    if (q.radius && Math.hypot(p.x - q.x, p.z - q.z) > q.radius + 0.08) continue
    if (Math.abs(q.x - p.x) < q.w * 0.5 + 0.06 && Math.abs(q.z - p.z) < q.d * 0.5 + 0.12 && q.y <= p.y + 0.06)
      y = Math.max(q.y, y)
  }
  if (Math.hypot(p.x - 2.5, p.z + 20.5) < 1.94) y = 0.32
  if (Math.hypot(p.x + 3, p.z + 12) < 1.3) y = 0.32
  if (Math.hypot(p.x - 2.5, p.z + 51.6) < 1.08) y = surfaces.board.y + 0.282
  if (Math.hypot(p.x + 2.5, p.z + 52.5) < 1.08) y = surfaces.board.y + 0.143
  if (Math.hypot(p.x, p.z + 97) < 3.5) y = surfaces.plates.y + 0.075
  if (Math.hypot(Math.abs(p.x) - 2.5, p.z + 65.5) < 1.15) y = surfaces.cooler.y + 0.16
  if (Math.abs(p.x) < 3.6 && Math.abs(p.z + 15.5) < 0.84) y = 0.27
  return y
}

export function createView(canvas, quality, touch = false) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
    alpha: false,
  })
  const capture = makeLens(renderer)
  const scene = new T.Scene()
  scene.background = new T.Color(0x66594c)
  scene.fog = new T.Fog(0x88705a, 8, 54)
  const generator = new T.PMREMGenerator(renderer)
  const env = new RoomEnvironment()
  scene.environment = generator.fromScene(env, 0.035).texture
  scene.environmentIntensity = 0.24
  generator.dispose()
  env.dispose()
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.08
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  renderer.shadowMap.autoUpdate = false
  const sun = new T.DirectionalLight(0xffd394, 4.1)
  sun.castShadow = true
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 15, bottom: -15, near: 0.2, far: 70 })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.mapSize.set(touch ? 1024 : 2048, touch ? 1024 : 2048)
  sun.shadow.normalBias = 0.014
  sun.shadow.bias = -0.00025
  const fill = new T.HemisphereLight(0xc7e3ff, 0xeaa96f, 0.84)
  const rim = new T.DirectionalLight(0xffe4c1, 0.82)
  rim.position.set(3, 2.6, 5)
  scene.add(fill, sun, sun.target, rim)
  // Slots between the high windows cast warm, angled bands over the counters.
  const pane = new T.Group()
  const occluder = new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false })
  for (let i = -4; i < 5; i++) {
    const shade = new T.Mesh(new T.BoxGeometry(30, 0.09, i % 2 ? 0.45 : 1.55), occluder)
    shade.rotation.y = -0.32
    shade.castShadow = true
    shade.position.set(-6, 8, i * 5.3)
    pane.add(shade)
  }
  scene.add(pane)
  const set = new T.Group()
  scene.add(set)
  const kitchen = createKitchen(set)
  const counters = createCounters(set)
  const machinery = createMachinery(set),
    pantry = createPantry(set)
  const bin = createBin(scene)
  const lighting = createAtmosphere(scene, sun, rim, fill, renderer)
  const finaleRoot = new T.Group()
  scene.add(finaleRoot)
  const finale = createFinale(finaleRoot)
  const shadow = shadowTexture()
  const players = [0, 1].map((i) => buildPlayer(scene, i, shadow))
  const movie = new T.PerspectiveCamera(44, 1, 0.065, 75)
  const intro = createIntro(
    scene,
    players.map((r) => r.actor)
  )
  let previousCP = -1,
    lastTime = -1,
    wasMovie = true,
    rate = 1,
    frames = 0,
    elapsed = 0
  let width = 0,
    height = 0,
    stacked = false,
    mode
  function resize() {
    width = innerWidth
    height = innerHeight
    stacked = touch && height >= width
    renderer.setPixelRatio(
      Math.min(devicePixelRatio, mode === 'high' ? 1.75 : mode === 'fast' ? (touch ? 1 : 0.85) : 1.36) * rate
    )
    renderer.setSize(width, height, false)
    renderer.setScissorTest(true)
    for (const r of players) {
      r.cam.aspect = stacked ? (2 * width) / height : width / (2 * height)
      r.baseFov = r.cam.fov = clamp(54 + (1 - r.cam.aspect) * 24, 50, 72)
      r.cam.updateProjectionMatrix()
    }
    movie.aspect = width / height
    movie.fov = width < height ? 64 : 44
    movie.updateProjectionMatrix()
  }
  function setQuality(value) {
    mode = value
    rate = 1
    renderer.shadowMap.enabled = value !== 'fast'
    resize()
  }
  setQuality(quality)
  addEventListener('resize', resize)
  // Drag the free area of either view to inspect a ledge, then ease back to
  // the normal direction. Neither player can move their partner's camera.
  const drags = new Map()
  for (const r of players) r.peek = { x: 0, y: 0 }
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || document.querySelector('#hud')?.hidden) return
    const i = stacked ? Number(e.clientY >= height / 2) : Number(e.clientX >= width / 2)
    const r = players[i]
    drags.set(e.pointerId, { r, x: e.clientX, y: e.clientY })
    canvas.setPointerCapture(e.pointerId)
    r.peek.held = true
  })
  canvas.addEventListener('pointermove', (e) => {
    const d = drags.get(e.pointerId)
    if (!d) return
    const v = d.r.peek
    v.x = clamp(((d.x - e.clientX) * 12) / (stacked ? width : width / 2), -4, 4)
    v.y = clamp(((e.clientY - d.y) * 8) / (stacked ? height / 2 : height), -2.2, 3.1)
  })
  canvas.addEventListener('lostpointercapture', (e) => {
    const d = drags.get(e.pointerId)
    if (d) d.r.peek.held = false
    drags.delete(e.pointerId)
  })
  function track(r, p, i, s, t, dt, snap) {
    const { actor, drop, cam, look, follow, peek } = r
    const ground = footLevel(s, p)
    const height = p.ground && ground > p.y && ground - p.y < 0.5 ? ground : p.y
    actor.root.position.set(p.x, height, p.z)
    actor.root.rotation.y = p.yaw
    actor.update(p, t)
    drop.position.set(p.x, ground + 0.028, p.z)
    drop.material.opacity = 0.62 / (1 + Math.max(height - ground, 0) * 0.6)
    drop.visible = ground > -13 && !p.flight
    const a = snap ? 1 : 1 - Math.exp(-dt * 10)
    const jumping = !p.ground && !p.flight
    const cameraY = jumping ? clamp(follow.y, p.y - 0.74, p.y + 0.47) : p.y
    const desired = V(p.x, cameraY, p.z)
    if (follow.distanceTo(desired) > 7) follow.copy(desired)
    else follow.lerp(desired, a)
    const z = follow.z
    const inset = clamp((5 - Math.abs(p.x)) * 0.9, 0, 1)
    const climbing = s.cp === 0 && p.y < -0.45
    const viewAngle = r.baseFov + (climbing ? 8 : 0)
    if (Math.abs(cam.fov - viewAngle) > 0.01) {
      cam.fov = snap ? viewAngle : T.MathUtils.lerp(cam.fov, viewAngle, a)
      cam.updateProjectionMatrix()
    }
    const focusX = follow.x * (climbing ? 0.66 : 0.78) + clamp(p.vx * 0.115, -0.53, 0.53)
    if (!peek.held) {
      peek.x *= Math.exp(-dt * 5)
      peek.y *= Math.exp(-dt * 5)
    }
    const isIce = z < -65 && z > -79
    const distance = cam.aspect < 0.6 ? 7 : 5.25
    const slope = T.MathUtils.smoothstep(-z, 30, 35) * (1 - T.MathUtils.smoothstep(-z, 37, 40))
    const raise = isIce ? 5.6 : p.flight ? 5.14 : climbing ? 3.54 : 3.45 + slope * 1.53
    cam.position.set(follow.x * (0.98 + inset * 0.08), follow.y + raise, z + distance)
    const looking = V(
      focusX + peek.x,
      follow.y + (climbing ? 0.91 : 0.74) + peek.y,
      z - (isIce ? 2.75 : climbing ? 1.58 : 2.28)
    )
    look.lerp(looking, snap ? 1 : 1 - Math.exp(-dt * 13))
    cam.lookAt(look)
    cam.updateMatrixWorld()
  }
  function render(s, t, dt, introTime = null, vista = null) {
    const movieMode = introTime !== null
    const snap = wasMovie || previousCP < 0 || lastTime > s.time || Math.abs(s.cp - previousCP) > 1
    if (!movieMode && wasMovie) intro(-1, movie)
    wasMovie = movieMode
    previousCP = s.cp
    lastTime = s.time
    const bottom = !movieMode && s.players.every((p) => p.y < -5.6)
    set.visible = !bottom
    if (set.visible) {
      kitchen(t)
      counters(s, t)
      pantry(s, t)
      machinery(s, t)
    }
    bin(s, t, movieMode)
    const center = movieMode ? -4 : (s.players[0].z + s.players[1].z) * 0.5
    pane.position.z = Math.round(center / 10.6) * 10.6
    lighting(s, t, introTime, center)
    pane.visible = !bottom
    renderer.shadowMap.needsUpdate = true
    finaleRoot.visible = !movieMode && center < -5
    if (finaleRoot.visible) finale(s, t)
    if (movieMode || s.won || vista !== null) {
      movie.zoom = vista !== null ? 1 - 0.275 * T.MathUtils.smootherstep(vista, 0, 1) : 1
      movie.updateProjectionMatrix()
    }
    if (vista !== null) {
      for (let i = 0; i < 2; i++) track(players[i], s.players[i], i, s, t, dt, true)
      const u = T.MathUtils.smootherstep(vista, 0, 1)
      const tall = height > width
      movie.position.set(-2.8 + 9.25 * u, 1.34 + 6.28 * u, (tall ? 1.75 : -2.71) + 2.33 * u)
      movie.lookAt(0, 1.66 + 0.35 * u, -11.1 - u * 9)
      capture(scene, movie, 0, width, height, mode !== 'fast', 12 + u * 9)
      return ''
    }
    if (movieMode || s.won) {
      for (const r of players) r.drop.visible = false
      let line = ''
      if (movieMode) {
        line = intro(introTime, movie)
        // Ground the feet even on phones with dynamic shadows switched off.
        if ((introTime >= 3.43 && introTime < 8.02) || introTime >= 9.53) {
          const floor = introTime < 8.02 ? 0.36 : surfaces.bin.y
          for (const { actor, drop } of players) {
            const p = actor.root.position
            drop.position.set(p.x, floor + 0.026, p.z)
            drop.material.opacity = 0.72 / (1 + Math.max(0, p.y - floor) * 1.74)
            drop.visible = p.y >= floor - 0.12
          }
        }
      } else {
        for (const [i, r] of players.entries()) {
          r.actor.root.position.set(
            i ? 1 : -1,
            surfaces.plates.y + 0.23 + 0.15 * Math.abs(Math.sin(4 * t + i)),
            -97
          )
          r.actor.root.rotation.set(0, i ? -0.24 : 0.24, 0)
          r.actor.update({ ...s.players[i], hard: '', form: 'normal', ground: false }, t)
        }
        movie.position.set(Math.sin(0.6 * t) * 1.6, 3.1 + surfaces.plates.y, -90.2)
        movie.lookAt(0, 1.48 + surfaces.plates.y, -97)
      }
      capture(
        scene,
        movie,
        0,
        width,
        height,
        mode !== 'fast' && rate > 0.7,
        movieMode ? movie.position.distanceTo(players[0].actor.root.position) + (introTime < 2.5 ? 1.42 : 0) : 6
      )
      return line
    }
    if (mode === 'auto' && dt > 0 && dt < 0.24) {
      elapsed += dt
      frames++
      if (elapsed > 3) {
        const fps = frames / elapsed
        const newRate = clamp(rate + (fps < 33 ? -0.12 : fps > 56 ? 0.05 : 0), 0.64, 1)
        if (rate !== newRate) {
          rate = newRate
          resize()
        }
        elapsed = frames = 0
      }
    }
    for (let i = 0; i < 2; i++) track(players[i], s.players[i], i, s, t, dt, snap)
    for (let i = 0; i < 2; i++) {
      // WebGL's origin is at the bottom left. Player one goes on top in portrait.
      const x = stacked ? 0 : i * Math.floor(width / 2)
      const y = stacked && !i ? Math.floor(height / 2) : 0
      const w = stacked || i ? width - x : Math.floor(width / 2)
      const h = stacked && i ? Math.floor(height / 2) : height - y
      // A descending player can be below their partner's feet. Cut away
      // only the platforms behind this camera's subject for this one draw.
      counters.sightline(s.players[i])
      capture(scene, players[i].cam, x, w, h, mode !== 'fast' && rate > 0.7, 8.4, y)
      counters.sightline(null)
    }
  }
  return { render, setQuality }
}
