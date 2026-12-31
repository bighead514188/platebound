import * as T from 'three'
import { spots, boiler } from './level.js'

const { sin, cos } = Math
const { smoothstep, lerp } = T.MathUtils

// Backlit kitchen vapour. Each particle expands and rolls at its own rate,
// inheriting the heat and colour of its own vent. One draw call for all vents.
function vapour(scene) {
  const points = [],
    seed = [],
    tint = []
  for (const [x, y, z, r, h, n, shade] of [
    [39, 0.14, -10.2, 0.79, 2.75, 27, 0xbafaff],
    [25, 0.09, -8.8, 1.06, 1.85, 19, 0xffeec8],
    [9, 4.34, 18.45, 0.85, 2.69, 20, 0xfff4da],
    [19, 8.1, 35, 1.94, 1.4, 30, 0xa1ebff],
    [2.5, 0.23, -20.5, 1.41, 4.46, 27, 0xffdfa4],
    [spots.steam.x, spots.steam.y + 0.22, spots.steam.z, 0.8, 3.5, 27, 0xe0faff],
    [spots.boil.x, spots.boil.y + 0.31, spots.boil.z, 0.74, 2.87, 19, 0xffe8cb],
    [spots.freezeL.x, spots.freezeL.y + 0.2, spots.freezeL.z, 1.13, 1.28, 19, 0xb1f5ff],
    [spots.freezeR.x, spots.freezeR.y + 0.2, spots.freezeR.z, 1.13, 1.28, 19, 0xb1f5ff],
    [boiler.x, 8.95, boiler.z, 0.62, 6.8, 28, 0xffe4b7],
    [-17.8, 8.1, -29.4, 1.28, 7.9, 20, 0xffc885],
    [47, 8.1, -23.5, 1.3, 8, 19, 0xd9edfa],
  ]) {
    const color = new T.Color(shade)
    for (let i = 0; i < n; i++) {
      const angle = 2.39996 * i
      points.push(x + r * cos(angle) * 0.73, y, z + r * sin(angle) * 0.63)
      seed.push((i + 1) / n, h, 0.41 + r * 0.29, cos(angle * 3.47))
      tint.push(color.r, color.g, color.b)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  geo.setAttribute('cycle', new T.Float32BufferAttribute(seed, 4))
  geo.setAttribute('tint', new T.Float32BufferAttribute(tint, 3))
  const uniforms = {
    time: { value: 0 },
    pressure: { value: 0 },
    boil: { value: 0 },
    resolution: { value: 640 },
  }
  const mat = new T.ShaderMaterial({
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    uniforms,
    vertexShader: `
      uniform float time,resolution,boil,pressure;
      attribute vec4 cycle;
      attribute vec3 tint;
      varying vec4 color;
      varying float angle;
      void main(){
        float u=fract(cycle.x+time*(.29+.08*cycle.w));
        angle=cycle.w+time*.42+u*.6;
        float scale=cycle.z*(.4+2.3*u);
        vec3 drift=vec3(sin(angle+u*4.)*.44*u+u*u*.81,u*cycle.y,cycle.w*.48*u);
        vec4 pos=modelViewMatrix*vec4(position+drift,1.);
        gl_Position=projectionMatrix*pos;
        gl_PointSize=clamp(resolution*scale/max(.1,-pos.z),1.,360.);
        float flow=distance(position.xz,vec2(29.5,-36.))<1.0?boil:(position.y>8.7?pressure:1.);
        color=vec4(tint,flow*.122*smoothstep(0.,.21,u)*(1.-smoothstep(.39,1.,u))*smoothstep(2.,5.,-pos.z));
      }`,
    fragmentShader: `
      varying vec4 color;
      varying float angle;
      void main(){
        vec2 point=gl_PointCoord-.5;
        point=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*point;
        float d=length(point*vec2(1.13,1.));
        float mist=1.-smoothstep(.0,.493,d);
        mist*=.69+.19*sin(15.*point.x+sin(12.*point.y))+.12*sin(22.*point.y+angle);
        gl_FragColor=vec4(color.rgb,mist*color.a);
      }`,
  })
  const steam = new T.Points(geo, mat)
  steam.onBeforeRender = (_, __, camera) => {
    uniforms.resolution.value = camera.projectionMatrix.elements[5] * Math.min(960, innerHeight) * 0.61
  }
  scene.add(steam)
  return (t, s) => {
    uniforms.pressure.value = 0.28 + 1.42 * s.pressure
    uniforms.boil.value = +s.flags.cut
    uniforms.time.value = t
  }
}

// Cross the path at an angle instead of following the player. Stray flour and
// moisture catch a succession of warm and cool windows at different heights.
function lightWells(scene) {
  const geometry = new T.BufferGeometry()
  const positions = [],
    uv = [],
    col = [],
    indices = []
  for (const [z, from, temp, origin = 0] of [
    [-13.8, -1, 0xffbe70],
    [-23, 1, 0xffd39b],
    [-42.3, -1, 0xffb164],
    [-48, 1, 0xffdba8, 30],
    [-22, 1, 0x9cdeff, 32],
    [2, 1, 0xffc982, 32],
    [16, 1, 0xffcc8e, 10],
    [33, 1, 0xade3f2, 14],
    [58, 1, 0xffc783, 32],
  ]) {
    const c = new T.Color(temp)
    for (let i = -1; i <= 1; i++) {
      const w = i === 0 ? 3.36 : 1.7
      const offset = 3.19 * i
      const b = positions.length / 3
      for (const v of [0, 1])
        for (const u of [0, 1]) {
          const dz = offset + (u - 0.5) * w * (v ? 0.55 : 1)
          positions.push(origin + from * (-6 + 19 * v + dz), -2.2 + 14.2 * v, z + 3 - 5 * v + dz * 0.32)
          uv.push(u, v)
          col.push(c.r, c.g, c.b)
        }
      indices.push(b, b + 1, b + 2, b + 1, b + 2, b + 3)
    }
  }
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geometry.setAttribute('tint', new T.Float32BufferAttribute(col, 3))
  geometry.setIndex(indices)
  const rays = new T.Mesh(
    geometry,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
      blending: T.AdditiveBlending,
      vertexShader: `varying vec3 shade;varying vec3 coord;attribute vec3 tint;
    void main(){
      shade=tint;
      vec4 eye=modelViewMatrix*vec4(position,1.);
      coord=vec3(uv,-eye.z);
      gl_Position=projectionMatrix*eye;
    }`,
      fragmentShader: `varying vec3 shade; varying vec3 coord;
      void main(){
        float radiance=smoothstep(.0,.35,min(coord.x,1.-coord.x));
        radiance*=smoothstep(.01,.54,coord.y)*(1.-smoothstep(.74,1.,coord.y));
        radiance*=smoothstep(1.2,6.,coord.z)*(1.-smoothstep(16.,32.,coord.z));
        gl_FragColor=vec4(shade,.122*radiance);
      }`,
    })
  )
  scene.add(rays)
  return rays
}

export function createAtmosphere(scene, sun, rim, fill, renderer) {
  const fog = scene.fog
  const steam = vapour(scene),
    rays = lightWells(scene),
    moisture = droplets(scene)
  const fire = new T.PointLight(0xff6c20, 1, 13, 1.72)
  const pool = new T.PointLight(0xffda9e, 1, 16, 1.86)
  scene.add(fire, pool)
  const night = new T.Color(0x293d45),
    gold = new T.Color(0x715849)
  const blue = new T.Color(0x598896),
    ash = new T.Color(0x624233)
  return (s, time, intro, center) => {
    const movie = intro !== null
    const depth = movie ? -10.4 * smoothstep(intro, 8.2, 10.1) : (s.players[0].y + s.players[1].y) * 0.5
    const below = 1 - smoothstep(depth, -8.4, -0.9)
    const x = movie ? 0 : (s.players[0].x + s.players[1].x) * 0.5
    const cool = smoothstep(x, 22, 28) * smoothstep(center, -35, -26) * (1 - smoothstep(center, -15, -8))
    const heat = smoothstep(x, 7, 14) * (1 - smoothstep(x, 18, 26)) * (1 - smoothstep(center, -38, -31))
    const indoor = 1 - below
    rays.visible = below < 0.98
    steam(time, s)
    moisture(s.players[0], time, movie)
    fog.color.copy(gold).lerp(night, below).lerp(blue, cool).lerp(ash, heat)
    fog.near = lerp(10, 6, below)
    fog.far = lerp(74, 24, below)
    scene.background.copy(fog.color)
    scene.environmentIntensity = 0.14 + 0.074 * indoor
    sun.target.position.set(x, depth * 0.63 - 0.6, center - 2)
    sun.position.set(x - 14 + below * 7, 15 + Math.max(depth, 0), center - 11 + below * 6)
    sun.color.set(0xffd19b).lerp(new T.Color(0xc4eaff), cool)
    sun.intensity = (4.65 - heat * 2.41 - cool * 1.54 - below * 2.35) * (renderer.shadowMap.enabled ? 1 : 0.76)
    rim.color.set(0xaad6ff).lerp(new T.Color(0x85cbdc), below)
    rim.intensity = movie ? 0.61 : 0.42
    fill.color.set(0xc0e6ff)
    fill.groundColor.set(0xc4733b).lerp(night, below)
    fill.intensity = 0.55 - 0.17 * below
    if (below > 0.38) {
      pool.position.set(-3.6, -6.62, 3.27)
      pool.color.set(0xffb15b)
      pool.intensity = 18 * below
      fire.position.set(4.06, -7.22, 0.87)
      fire.color.set(0x77dfff)
      fire.intensity = 11 * below
    } else {
      if (movie) {
        pool.position.set(-3.42, 6.11, -6.06)
        pool.color.set(0xffbc79)
        pool.intensity = 39
      } else {
        pool.position.set(x + 1.68, depth + 5.9, center - 2)
        pool.color.set(0xffdd9e).lerp(new T.Color(0x88deff), cool)
        pool.intensity = 19 + cool * 9
      }
      if (s.cp >= 9 && !movie) {
        pool.position.set(33.3, 5.8, 67.6)
        pool.color.set(0xffdbac)
        pool.intensity = 63
      }
      fire.color.set(0xff6616)
      const burner =
        heat > 0.05
          ? { x: 16, y: 1.7, z: -42 }
          : s.cp === 6
            ? spots.dryPad
            : s.cp === 7
              ? { x: s.cart.x, y: s.cart.y, z: s.cart.z }
              : s.cp === 8
                ? spots.fan
                : x > 20
                  ? spots.dryer
                  : spots.fire
      if (s.cp === 8 || s.cp === 7) fire.color.set(0x67dfff)
      fire.position.set(burner.x, burner.y + 1.1, burner.z)
      fire.intensity = (6 + heat * 16) * (1 + 0.079 * sin(time * 35) + 0.054 * cos(time * 23))
    }
  }
}

// A wet slice sheds water under its own weight. Give the press a short
// outward spray when the rollers close. All drops share one instanced draw.
function droplets(scene) {
  const water = new T.MeshStandardMaterial({
    color: 0x8acbd9,
    metalness: 0.13,
    roughness: 0.12,
    emissive: 0x0f3036,
    transparent: true,
    depthWrite: false,
    opacity: 0.79,
  })
  const drops = new T.InstancedMesh(new T.SphereGeometry(1, 7, 5), water, 24)
  drops.frustumCulled = false
  drops.instanceMatrix.setUsage(T.DynamicDrawUsage)
  scene.add(drops)
  const particle = new T.Object3D()
  return (p, t, movie) => {
    const squeeze = p.action === 'rollers'
    const splash = p.action === 'bowl'
    drops.visible = !movie && (p.wet || squeeze)
    if (!drops.visible) return
    drops.count = squeeze || splash ? 24 : 7
    drops.position.set(p.x, p.y, p.z)
    const base = p.form === 'roll' ? 0.39 : 0.64
    for (let i = 0; i < drops.count; i++) {
      const burst = squeeze || (splash && i >= 7)
      const angle = i * 2.39996
      const f = burst ? 1 - p.actionTime / 0.4 : (t * (1.41 + 0.37 * sin(i * 3.31)) + i * 0.38197) % 1
      const r = burst ? 0.41 + f * (0.6 + 0.42 * sin(i * 3.2)) : 0.39
      const size = (0.031 + 0.015 * cos(i * 2.2)) * Math.pow(Math.max(0.001, sin(f * Math.PI)), 0.42)
      const y = burst
        ? 0.24 + (squeeze ? 0.33 : 0.57) * sin(f * Math.PI) * (1 + 0.54 * sin(i * 3))
        : base * (1 - f * f)
      particle.position.set(cos(angle) * r - p.vx * f * 0.11, y, sin(angle) * r - p.vz * f * 0.11)
      particle.scale.set(size, size * (1 + f), size)
      particle.updateMatrix()
      drops.setMatrixAt(i, particle.matrix)
    }
    drops.instanceMatrix.needsUpdate = true
  }
}
