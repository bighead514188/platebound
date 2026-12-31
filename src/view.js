import { createAnnex } from './annex-view.js'
import { createWorkshop } from './workshop.js'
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
import { platforms, surfaces, spots, checkpoints } from './level.js'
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
  const cam = new T.PerspectiveCamera(53, 1, 0.065, 100)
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
  for (const [id, r, h] of [
    ['soak', 1.53, 0.16],
    ['jug', 1.45, 0.16],
    ['kettle', 1.24, 0.18],
    ['dryPad', 1.09, 0.13],
    ['fan', 1.49, 0.22],
    ['basket', 1.42, 0.15],
    ['frost', 2.32, 0.15],
    ['ram', 1.25, 0.136],
    ['clutch', 1.02, 0.14],
    ['cage', 1.25, 0.097],
    ['pot', 1.94, 0.32],
    ['bowl', 1.3, 0.31],
    ['boil', 1.08, 0.28],
    ['knife', 1.08, 0.14],
    ['freezeL', 1.15, 0.16],
    ['freezeR', 1.15, 0.16],
    ['ballast', 1.49, 0.14],
    ['latch', 1.1, 0.11],
    ['feedL', 1.1, 0.1],
    ['feedR', 1.1, 0.1],
    ['dryer', 1.09, 0.14],
    ['steam', 1.09, 0.14],
    ['fire', 1.09, 0.14],
  ]) {
    if (id === 'cage' && (s.flags.raised || s.players[1].flight?.kind === 'lift')) continue
    const q = spots[id]
    if (Math.hypot(p.x - q.x, p.z - q.z) < r) y = q.y + h
  }
  if (Math.hypot(p.x - surfaces.plates.x, p.z - surfaces.plates.z) < 3.5) y = surfaces.plates.y + 0.075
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
  const annex = createAnnex(set)
  const counters = createCounters(set)
  const workshop = createWorkshop(set)
  const machinery = createMachinery(set),
    pantry = createPantry(set)
  const bin = createBin(scene)
  const lighting = createAtmosphere(scene, sun, rim, fill, renderer)
  const finaleRoot = new T.Group()
  scene.add(finaleRoot)
  const finale = createFinale(finaleRoot)
  const shadow = shadowTexture()
  const players = [0, 1].map((i) => buildPlayer(scene, i, shadow))
  // Only the bird's-eye lens uses these coloured locators. They mark
  // the two actors, so the camera never gives away a puzzle destination.
  const locators = [0xf17451, 0x43e0cf].map((color) => {
    const circle = new T.Mesh(
      new T.RingGeometry(0.61, 0.734, 40),
      new T.MeshBasicMaterial({
        color,
        transparent: true,
        depthWrite: false,
        depthTest: false,
        toneMapped: false,
      })
    )
    circle.rotation.x = -Math.PI / 2
    circle.renderOrder = 20
    circle.visible = false
    scene.add(circle)
    return circle
  })
  const movie = new T.PerspectiveCamera(44, 1, 0.065, 135)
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
  // Each viewport owns its own orbit. Replays and the server see only
  // world-space input and never depend on either player's camera angle.
  const drags = new Map()
  const quarter = Math.PI / 2
  const shortest = (a) => Math.atan2(Math.sin(a), Math.cos(a))
  for (const r of players)
    Object.assign(r, { orbit: 0, target: 0, tilt: 0, wide: 0, overhead: false, cp: -1, peek: { x: 0, y: 0 } })
  function turn(i, step) {
    const r = players[i]
    if (r.cp <= 0) return
    if (!step) r.overhead = !r.overhead
    else r.target = quarter * (Math.round(r.target / quarter) + step)
  }
  function orientation(i) {
    const { orbit, overhead } = players[i]
    return { yaw: orbit, overhead }
  }
  function orient(i, input) {
    const { x, z } = input,
      a = players[i].orbit,
      c = Math.cos(a),
      s = Math.sin(a)
    input.x = x * c + z * s
    input.z = z * c - x * s
    return input
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || document.querySelector('#hud')?.hidden) return
    const i = stacked ? Number(e.clientY >= height / 2) : Number(e.clientX >= width / 2)
    const r = players[i]
    drags.set(e.pointerId, { r, x: e.clientX, y: e.clientY, start: r.target, tilt: r.tilt })
    canvas.setPointerCapture(e.pointerId)
    r.peek.held = true
  })
  canvas.addEventListener('pointermove', (e) => {
    const d = drags.get(e.pointerId)
    if (!d) return
    const { r } = d
    const dx = (e.clientX - d.x) / (stacked ? width : width / 2),
      dy = (e.clientY - d.y) / (stacked ? height / 2 : height)
    if (r.cp === 0) {
      r.peek.x = clamp(-dx * 12, -4, 4)
      r.peek.y = clamp(dy * 8, -2.2, 3.1)
    } else {
      r.target = d.start + dx * 4.4
      r.tilt = clamp(d.tilt - dy * 7, -1.65, 3)
    }
  })
  canvas.addEventListener('lostpointercapture', (e) => {
    const d = drags.get(e.pointerId)
    if (!d) return
    const r = d.r
    r.peek.held = false
    const aligned = quarter * Math.round(r.target / quarter)
    if (Math.abs(aligned - r.target) < 0.19) r.target = aligned
    drags.delete(e.pointerId)
  })

  // Clip foreground architecture independently for each half of the screen.
  // Hide a raised deck only if the ray from the actor actually crosses it.
  const blockers = [],
    hidden = []
  scene.traverse((node) => {
    const { overhead, obstacle, deck } = node.userData
    if (overhead || obstacle || deck) blockers.push({ node, overhead, obstacle, deck })
  })
  function sightline(camera, p, wide = false) {
    const dx = camera.position.x - p.x,
      dz = camera.position.z - p.z
    const base = p.y + 0.055,
      rise = camera.position.y - base
    for (const { node, overhead, obstacle: o, deck: q } of blockers) {
      if (!node.visible) continue
      let hide =
        overhead &&
        (wide || (node.userData.rack && camera.position.y > 7 && Math.abs(camera.position.z + 20.4) < 6))
      if (!hide && o) {
        const u = clamp(((o.x - p.x) * dx + (o.z - p.z) * dz) / (dx * dx + dz * dz + 0.001), 0.025, 1)
        hide = base + u * rise < o.y + 0.36 && Math.hypot(o.x - p.x - u * dx, o.z - p.z - u * dz) < o.r + 0.32
      }
      if (!hide && q && q.y > base && rise > 0) {
        const u = clamp((q.y - base) / rise, 0, 1)
        hide = Math.abs(p.x + dx * u - q.x) < q.w / 2 + 0.1 && Math.abs(p.z + dz * u - q.z) < q.d / 2 + 0.1
      }
      if (hide) {
        hidden.push(node)
        node.visible = false
      }
    }
  }
  function restore() {
    while (hidden.length) hidden.pop().visible = true
  }
  function track(r, p, i, s, t, dt, snap) {
    const { actor, drop, cam, look, follow, peek } = r
    cam.userData.binTarget = follow
    let ground = s.flags.riding ? p.y : footLevel(s, p)
    if (p.floor === 'sluiceL' && Math.abs(p.x - 25) < 1.25 && p.z >= -2.5 && p.z <= 3) ground = p.y + 0.144
    if (p.floor === 'carriage' || p.floor === 'carriageEnd' || s.flags.riding) ground = p.y + 0.117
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
    const climbing = s.cp === 0
    if (r.cp !== s.cp || snap) {
      r.target = checkpoints[s.cp].yaw - Math.PI
      r.cp = s.cp
      r.tilt = 0
      r.overhead = false
      if (snap || climbing) {
        r.orbit = r.target
        r.wide = 0
      }
    }
    if (s.flags.riding) {
      r.target = Math.PI / 2
      r.tilt = 0
    }
    r.orbit += shortest(r.target - r.orbit) * (1 - Math.exp(-dt * (peek.held ? 19 : 7.3)))
    r.wide += ((r.overhead ? 1 : 0) - r.wide) * (1 - Math.exp(-dt * 6.8))
    const angle = r.baseFov + (climbing && p.y < -0.45 ? 8 : 0)
    if (Math.abs(cam.fov - angle) > 0.01) {
      cam.fov = snap ? angle : T.MathUtils.lerp(cam.fov, angle, a)
      cam.updateProjectionMatrix()
    }
    const mix = (x, y) => T.MathUtils.lerp(x, y, r.wide)
    let looking
    if (climbing) {
      const high = s.flags.wound && !s.flags.ladder ? 1 : s.flags.ladder && p.y < -4.5 ? 0.6 : 0
      r.bird = T.MathUtils.lerp(r.bird || 0, +high, a)
      const bird = r.bird
      if (!peek.held) {
        peek.x *= Math.exp(-dt * 5)
        peek.y *= Math.exp(-dt * 5)
      }
      cam.position.set(
        follow.x * (0.98 + clamp((5 - Math.abs(p.x)) * 0.9, 0, 1) * 0.08),
        follow.y + 4.24 + bird * 3.27,
        follow.z + (cam.aspect < 0.6 ? 7 : 5.25) - 2.31 * bird
      )
      looking = V(
        follow.x * 0.84 + clamp(p.vx * 0.115, -0.53, 0.53) + peek.x,
        follow.y + 0.91 + peek.y,
        follow.z - 1.58 + bird * 2.36
      )
    } else {
      const room = s.cp === 2 || s.cp === 4 || (s.cp >= 6 && s.cp <= 9)
      const riding = s.flags.riding
      const staging = s.cp === 6 || s.cp === 8
      const entry =
        s.cp === 6
          ? (1 - T.MathUtils.smoothstep(Math.abs(p.x - 32), 0.8, 6)) *
            (1 - T.MathUtils.smoothstep(p.z, -10, -6))
          : s.cp === 8
            ? (1 - T.MathUtils.smoothstep(Math.abs(p.x - 7), 1, 6)) * (1 - T.MathUtils.smoothstep(p.z, 18, 21))
            : s.cp === 9
              ? (1 - T.MathUtils.smoothstep(Math.abs(p.x - 32), 2.8, 6)) *
                (1 - T.MathUtils.smoothstep(p.z, 48, 52))
              : s.cp === 2
                ? (1 - T.MathUtils.smoothstep(Math.abs(p.x), 1, 6)) * (1 - T.MathUtils.smoothstep(-p.z, 26, 29))
                : s.cp === 4
                  ? (1 - T.MathUtils.smoothstep(Math.abs(p.z + 42), 1.5, 5.5)) *
                    (1 - T.MathUtils.smoothstep(p.x, 25, 28))
                  : 0
      const dist = mix(
        riding
          ? i
            ? 6.23
            : 7.3
          : (cam.aspect < 0.6 ? 7 : 5.48) + entry * (staging ? 4.33 : s.cp === 9 ? 3.36 : 1.85),
        6.35
      )
      const rise = mix(
        (riding
          ? i
            ? 12.45
            : 5.8
          : p.flight
            ? 5.5
            : room
              ? 5.25 + entry * (staging ? 3.89 : s.cp === 9 ? 4.03 : 2.34)
              : s.cp === 5
                ? 6.3
                : 4.05) + r.tilt,
        Math.min(25, 20.5 / Math.min(1, cam.aspect + 0.03))
      )
      const sx = Math.sin(r.orbit),
        sz = Math.cos(r.orbit)
      const ahead = mix(riding ? (i ? 3.75 : 2.16) : 1.82 + entry * 1.06, 0)
      // Pan toward the middle of the local courtyard when inspecting it.
      const pivot =
        s.cp === 6
          ? [32, -1]
          : s.cp === 7
            ? [14, 13]
            : s.cp === 8
              ? [10, 28]
              : s.cp === 2
                ? [0, -33]
                : s.cp === 4
                  ? [29.5, -41.4]
                  : s.cp === 5
                    ? [32, -20.9]
                    : s.cp === 9
                      ? [32, 50]
                      : s.cp === 1
                        ? [0, -16.2]
                        : [follow.x, follow.z]
      const cx =
          follow.x +
          mix(s.cp === 9 ? entry * (i ? 1 : -1) * 0.91 : 0, clamp(0.77 * (pivot[0] - follow.x), -6.4, 6.4)),
        cz =
          follow.z +
          mix(
            riding ? (i ? (13 - follow.z) * 0.84 : (s.cart.z - follow.z) * 0.92) : 0,
            clamp(0.77 * (pivot[1] - follow.z), -6.4, 6.4)
          )
      cam.position.set(cx + sx * dist, follow.y + rise, cz + sz * dist)
      looking = V(
        cx - sx * ahead + clamp(p.vx * 0.12, -0.6, 0.6),
        follow.y + mix(0.8, 0),
        cz - sz * ahead + clamp(p.vz * 0.12, -0.6, 0.6)
      )
    }
    look.lerp(looking, snap ? 1 : 1 - Math.exp(-dt * 15))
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
    const bottom = movieMode ? introTime >= 9.35 : s.players.every((p) => p.y < -5.6)
    set.visible = !bottom
    if (set.visible) {
      kitchen(t, s)
      annex(s, t)
      counters(s, t)
      workshop(s, t)
      pantry(s, t)
      machinery(s, t)
    }
    bin(s, t, movieMode)
    const center = movieMode ? -4 : (s.players[0].z + s.players[1].z) * 0.5
    pane.position.x = movieMode ? 0 : (s.players[0].x + s.players[1].x) * 0.5
    pane.position.z = Math.round(center / 10.6) * 10.6
    lighting(s, t, introTime, center)
    pane.visible = !bottom
    renderer.shadowMap.needsUpdate = true
    finaleRoot.visible = !movieMode && !bottom && s.cp >= 1
    if (finaleRoot.visible) finale(s, t)
    if (movieMode || s.won || vista !== null) {
      movie.zoom = vista !== null ? 1 - 0.275 * T.MathUtils.smootherstep(vista, 0, 1) : 1
      movie.updateProjectionMatrix()
    }
    if (vista !== null) {
      for (let i = 0; i < 2; i++) track(players[i], s.players[i], i, s, t, dt, true)
      const u = T.MathUtils.smootherstep(vista, 0, 1)
      const tall = height > width
      movie.position.set(-2.8 - 4.1 * u, 1.34 + 13.6 * u, (tall ? 1.75 : -2.71) + 3.33 * u)
      movie.lookAt(9 * u, 1.66 + 0.35 * u, -11.1 - u * 12)
      sightline(movie, s.players[0], u > 0.52)
      capture(scene, movie, 0, width, height, mode !== 'fast', 12 + u * 18)
      restore()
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
            surfaces.plates.x + (i ? 1 : -1),
            surfaces.plates.y + 0.23 + 0.15 * Math.abs(Math.sin(4 * t + i)),
            surfaces.plates.z
          )
          r.actor.root.rotation.set(0, Math.PI + (i ? 0.24 : -0.24), 0)
          r.actor.update({ ...s.players[i], hard: '', form: 'normal', ground: false }, t)
        }
        movie.position.set(
          surfaces.plates.x + Math.sin(0.6 * t) * 1.6,
          3.1 + surfaces.plates.y,
          surfaces.plates.z - 6.8
        )
        movie.lookAt(surfaces.plates.x, 1.48 + surfaces.plates.y, surfaces.plates.z)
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
      const r = players[i]
      if (r.wide > 0.34)
        locators.forEach((circle, index) => {
          circle.visible = true
          circle.position.copy(players[index].actor.root.position)
          circle.material.opacity = 0.95 * r.wide
        })
      sightline(r.cam, s.players[i], r.wide > 0.15)
      capture(
        scene,
        players[i].cam,
        x,
        w,
        h,
        mode !== 'fast' && rate > 0.7,
        r.cam.position.distanceTo(r.look),
        y
      )
      for (const circle of locators) circle.visible = false
      restore()
    }
  }
  return { render, setQuality, turn, orient, orientation }
}
