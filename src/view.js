import { makeLens } from './lens.js'
import * as T from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { createActor } from './actors.js'
import { createKitchen } from './kitchen.js'
import { createIntro } from './intro.js'
import { createFinale } from './finale.js'
import { createCounters } from './counters.js'
import { platforms } from './level.js'
import { target } from './sim.js'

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
const colors = [0xffc871, 0x6ad1ca]
function buildPlayer(scene, i, texture) {
  const actor = createActor(i)
  const drop = new T.Mesh(
    new T.PlaneGeometry(i ? 1.1 : 1.85, 1.05),
    new T.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false })
  )
  drop.rotation.x = -Math.PI / 2
  const marker = new T.Mesh(
    new T.RingGeometry(0.961, 1, 58),
    new T.MeshBasicMaterial({
      color: colors[i],
      transparent: true,
      opacity: 0.85,
      side: T.DoubleSide,
      depthWrite: false,
    })
  )
  marker.rotation.x = -Math.PI / 2
  const cam = new T.PerspectiveCamera(53, 1, 0.065, 64)
  scene.add(actor.root, drop, marker)
  return { actor, cam, drop, marker, look: V(0, 0, 0), follow: V(0, 0, 0) }
}

function footLevel(s, p) {
  let y = -6
  for (const q of platforms) {
    if (q.flag && !s.flags[q.flag]) continue
    if (Math.abs(q.x - p.x) < q.w * 0.5 + 0.06 && Math.abs(q.z - p.z) < q.d * 0.5 + 0.12 && q.y <= p.y + 0.06)
      y = Math.max(q.y, y)
  }
  if (Math.hypot(p.x - 2.5, p.z + 20.5) < 1.94) y = 0.32
  if (Math.hypot(p.x + 3, p.z + 12) < 1.3) y = 0.32
  if (Math.hypot(p.x - 2.5, p.z + 51.6) < 1.08) y = 0.282
  if (Math.hypot(p.x + 2.5, p.z + 52.5) < 1.08) y = 0.143
  if (Math.hypot(p.x, p.z + 97) < 3.5) y = 0.075
  if (Math.hypot(Math.abs(p.x) - 2.5, p.z + 65.5) < 1.15) y = 0.16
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
  scene.background = new T.Color(0x88705a)
  scene.fog = new T.Fog(0x88705a, 10, 52)
  const generator = new T.PMREMGenerator(renderer)
  const env = new RoomEnvironment()
  scene.environment = generator.fromScene(env, 0.035).texture
  scene.environmentIntensity = 0.29
  generator.dispose()
  env.dispose()
  renderer.toneMapping = T.NeutralToneMapping
  renderer.toneMappingExposure = 1.08
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  renderer.shadowMap.autoUpdate = false
  const sun = new T.DirectionalLight(0xffd394, 4.1)
  sun.castShadow = true
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 15, bottom: -15, near: 0.2, far: 70 })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.mapSize.set(1536, 1536)
  sun.shadow.normalBias = 0.025
  sun.shadow.bias = -0.00025
  const fill = new T.HemisphereLight(0xc7e3ff, 0xeaa96f, 0.84)
  const rim = new T.DirectionalLight(0xffe4c1, 0.82)
  rim.position.set(4, 4, 5)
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
  const kitchen = createKitchen(scene)
  const counters = createCounters(scene)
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
  const tags = Array.from(document.querySelectorAll('.tag'))
  const pointer = V(0, 0, 0)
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
      r.cam.fov = clamp(54 + (1 - r.cam.aspect) * 24, 50, 72)
      r.cam.updateProjectionMatrix()
    }
    movie.aspect = width / height
    movie.fov = touch && stacked ? 64 : 44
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
  function track(r, p, i, s, t, dt, snap) {
    const { actor, drop, cam, look, follow, marker } = r
    const dest = target(s, i)
    const ground = footLevel(s, p)
    const height = ground > 0 && ground < 0.5 && p.ground ? ground : p.y
    actor.root.position.set(p.x, height, p.z)
    actor.root.rotation.y = p.yaw
    actor.update(p, t)
    drop.position.set(p.x, ground + 0.028, p.z)
    drop.material.opacity = 0.62 / (1 + Math.max(height - ground, 0) * 0.6)
    drop.visible = ground > -5 && !p.flight
    marker.visible = !!dest && !p.flight && !s.won
    if (dest) {
      const floor = Math.max(dest.y, footLevel(s, dest))
      marker.position.set(dest.x, floor + 0.18, dest.z)
      const radius = (dest.r ?? 1.1) * 0.89
      marker.scale.setScalar(radius * (0.985 + 0.038 * Math.sin(t * 4)))
    }
    const a = snap ? 1 : 1 - Math.exp(-dt * 10)
    const jumping = !p.ground && !p.flight
    const cameraY = jumping ? Math.max(p.y - 0.76, Math.min(0, follow.y)) : p.y
    const desired = V(p.x, cameraY, p.z)
    if (follow.distanceTo(desired) > 7) follow.copy(desired)
    else follow.lerp(desired, a)
    const bias = dest ? clamp((dest.x - p.x) * 0.24, -1.15, 1.15) : 0
    const z = follow.z
    const inset = clamp((5 - Math.abs(p.x)) * 0.9, 0, 1)
    const focusX = follow.x * 0.72 + bias * 0.47
    const isIce = z < -65 && z > -79
    const distance = cam.aspect < 0.6 ? 7 : 5.25
    const raise = isIce ? 5.6 : p.flight ? 5.14 : 3.54
    cam.position.set(follow.x * (0.98 + inset * 0.08), follow.y + raise, z + distance)
    const looking = V(focusX, follow.y + 0.77, z - (isIce ? 2.9 : 2.28))
    look.lerp(looking, snap ? 1 : 1 - Math.exp(-dt * 13))
    cam.lookAt(look)
    cam.updateMatrixWorld()
    const tag = tags[i]
    tag.hidden = !marker.visible
    if (marker.visible) {
      const offset = dest.type === 'fork' || dest.type === 'slot' ? 1.7 : dest.id === 'crank' ? 2.16 : 1.43
      pointer.set(dest.x, dest.y + offset + Math.sin(3 * t) * 0.055, dest.z).project(cam)
      const behind = pointer.z > 1 || pointer.z < 0 || dest.z > p.z + 1.65
      const x = clamp(pointer.x * 0.5 + 0.5, 0.15, 0.85)
      let y = clamp(0.5 - pointer.y * 0.5, 0.195, 0.76)
      const label = behind
        ? '↶ ' + dest.label
        : pointer.x < -0.85
          ? '◀ ' + dest.label
          : pointer.x > 0.85
            ? dest.label + ' ▶'
            : dest.label
      if (behind) y = 0.73
      if (Math.abs(x - 0.5) < 0.135 && y > 0.43) y = 0.43
      if (touch) {
        const panelHeight = stacked ? height / 2 : height
        y = clamp(y, Math.min(0.42, 114 / panelHeight), Math.max(0.5, 1 - 122 / panelHeight))
      }
      if (tag.textContent !== label) tag.textContent = label
      tag.style.left = 100 * x + '%'
      tag.style.top = 100 * y + '%'
    }
  }
  function render(s, t, dt, introTime = null) {
    const movieMode = introTime !== null
    const snap = wasMovie || previousCP < 0 || lastTime > s.time || Math.abs(s.cp - previousCP) > 1
    if (!movieMode && wasMovie) intro(-1, movie)
    wasMovie = movieMode
    previousCP = s.cp
    lastTime = s.time
    kitchen(t)
    counters(s, t)
    const center = movieMode ? -4 : (s.players[0].z + s.players[1].z) * 0.5
    pane.position.z = Math.round(center / 10.6) * 10.6
    sun.target.position.set(0, -1, center - 2)
    sun.position.set(-14, 15, center - 12)
    renderer.shadowMap.needsUpdate = true
    finaleRoot.visible = !movieMode && center < -9
    if (finaleRoot.visible) finale(s, t)
    if (movieMode || s.won) {
      for (const r of players) r.drop.visible = r.marker.visible = false
      let line = ''
      if (movieMode) line = intro(introTime, movie)
      else {
        for (const [i, r] of players.entries()) {
          r.actor.root.position.set(i ? 1 : -1, 0.23 + 0.15 * Math.abs(Math.sin(4 * t + i)), -97)
          r.actor.root.rotation.set(0, i ? -0.24 : 0.24, 0)
          r.actor.update({ ...s.players[i], hard: '', form: 'normal', ground: false }, t)
        }
        movie.position.set(Math.sin(0.6 * t) * 1.6, 3.1, -90.2)
        movie.lookAt(0, 1.48, -97)
      }
      capture(
        scene,
        movie,
        0,
        width,
        height,
        mode !== 'fast' && rate > 0.7,
        movieMode ? movie.position.distanceTo(players[0].actor.root.position) : 6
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
      const other = players[1 - i].marker,
        show = other.visible
      other.visible = false
      // WebGL's origin is at the bottom left. Player one goes on top in portrait.
      const x = stacked ? 0 : i * Math.floor(width / 2)
      const y = stacked && !i ? Math.floor(height / 2) : 0
      const w = stacked || i ? width - x : Math.floor(width / 2)
      const h = stacked && i ? Math.floor(height / 2) : height - y
      capture(scene, players[i].cam, x, w, h, mode !== 'fast' && rate > 0.7, 8.4, y)
      other.visible = show
    }
  }
  return { render, setQuality }
}
