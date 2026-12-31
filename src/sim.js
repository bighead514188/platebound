// Deterministic simulation shared between offline split-screen and the room server.
// Only JSON-safe values enter the state, so a snapshot never depends on a renderer.
import { platforms, checkpoints, spots, boundaries, sweeps } from './level.js'

const { abs, min, max, hypot, PI, sin } = Math
const clamp = (x, lo, hi) => min(hi, max(lo, x))
const mix = (a, b, u) => a + (b - a) * u
const sections = [1, 2, 4, 7]
export const sectionNames = { 1: '前端', 2: '中段', 4: '后端', 7: '全身' }
const forms = ['normal', 'fold', 'roll']
const shift = (role) => (role ? 1.3 : -1.3)

function stand(p, x, y, z) {
  Object.assign(p, {
    x,
    y,
    z,
    vx: 0,
    vy: 0,
    vz: 0,
    ground: true,
    coyote: 0.1,
    buffer: 0,
    flight: null,
    jumped: false,
  })
}
function spawn(s, role) {
  const overBridge = role === 1 && s.cp === 1 && s.flags.drain
  const p = s.players[role],
    c = checkpoints[overBridge ? 2 : s.cp]
  stand(p, c.x + shift(role), c.y, c.z)
  p.yaw = Math.PI
}

function completed(cp) {
  return {
    slot: cp > 0,
    fork: cp > 0,
    open: cp > 0,
    launched: cp > 1,
    drain: cp > 1,
    belt: cp > 2,
    dry: cp > 2,
    baked: cp > 3,
    cut: cp > 4,
    drawer: cp > 4,
    ice: cp > 5,
  }
}

export function createGame(cp = 0) {
  cp = Number.isInteger(cp) ? clamp(cp, 0, checkpoints.length - 1) : 0
  const s = {
    players: [],
    time: 0,
    cp,
    flags: completed(cp),
    chefs: [0, 0],
    oven: true,
    ovenLeft: 3,
    won: false,
    served: 0,
    sound: '',
    event: 0,
  }
  for (let role = 0; role < 2; role++) {
    const bread = role === 0
    const p = {
      wet: bread && cp === 2,
      hard: cp > 5 ? 'frozen' : cp === 4 || (cp === 5 && bread) ? 'baked' : '',
      form: bread && cp === 5 ? 'cut' : 'normal',
      soft: bread ? 0 : [0, 0, 7, 2, 0, 1, 0, 0][cp],
      section: 1,
      action: '',
      actionTime: 0,
      notice: '',
      noticeTime: 0,
      held: 0,
    }
    s.players.push(p)
    spawn(s, role)
  }
  clocks(s)
  return s
}

export function rewind(s, cp = s.cp) {
  const event = s.event + 1
  Object.assign(s, createGame(cp), { sound: 'rewind', event })
  return s
}

function clocks(s) {
  const cycle = s.time % 5
  s.oven = cycle < 3
  s.ovenLeft = (s.oven ? 3 : 5) - cycle
  s.chefs[0] = 4.4 * sin((s.time * PI) / 2.6)
  s.chefs[1] = -4.4 * sin((s.time * PI) / 2.2 + 0.7)
}
function cue(s, sound, p, message = '') {
  s.sound = sound
  s.event++
  if (p) {
    p.action = sound
    p.actionTime = 0.4
    p.notice = message
    p.noticeTime = message ? 1.35 : 0
  }
}
function near(p, id) {
  const o = spots[id]
  return p.ground && abs(p.y - o.y) < 0.6 && hypot(p.x - o.x, p.z - o.z) <= o.r
}
function skill(s, role) {
  const p = s.players[role]
  if (role === 1) {
    p.section = sections[(sections.indexOf(p.section) + 1) % sections.length]
  } else {
    if (p.hard || p.form === 'cut') return
    p.form = forms[(forms.indexOf(p.form) + 1) % forms.length]
  }
  cue(s, 'skill', p)
}

function fall(s, role, why) {
  const p = s.players[role]
  spawn(s, role)
  cue(s, why, p, why === 'caught' ? '被扫回来了！' : '回到了落脚点')
}

function move(s, role, i, dt) {
  const p = s.players[role]
  const ax = clamp(Number(i.x) || 0, -1, 1),
    az = clamp(Number(i.z) || 0, -1, 1)
  const len = hypot(ax, az),
    norm = max(1, len)
  const speed = p.wet ? 4 : p.form === 'roll' ? 6.25 : 5.5
  const response = p.ground ? (p.hard === 'frozen' && s.cp === 5 ? 9 : 17) : 9
  const blend = min(1, dt * response)
  p.vx = mix(p.vx, (ax * speed) / norm, blend)
  p.vz = mix(p.vz, (az * speed) / norm, blend)
  if (len > 0.01) {
    const angle = Math.atan2(ax, az) - p.yaw
    p.yaw += Math.atan2(sin(angle), Math.cos(angle)) * min(1, dt * 18)
  }
  const wasGrounded = p.ground
  p.buffer = max(0, p.buffer - dt)
  p.coyote = wasGrounded ? 0.1 : max(0, p.coyote - dt)
  if (p.buffer > 0 && p.coyote > 0) {
    p.vy = p.wet ? 7.5 : 8.7
    p.buffer = p.coyote = 0
    p.jumped = true
    cue(s, 'jump', p)
  }
  p.x = clamp(p.x + p.vx * dt, -5.62, 5.62)
  p.z = min(5.6, p.z + p.vz * dt)
  const oldY = p.y
  p.y += p.vy * dt - 11 * dt * dt
  p.vy -= 22 * dt
  // Prevent tunnelling under the newly raised tin steps.
  if (s.cp === 0 && oldY < -0.01) {
    if (!s.flags.open || (p.y < -2.4 && oldY < -2.4)) p.z = max(p.z, -2.94)
    else if (p.y < -1.2 && oldY < -1.2) p.z = max(p.z, -5.54)
    else if (p.y < 0 && oldY < 0) p.z = max(p.z, -7.94)
  }
  // Keep the pair on the same task while the partner finishes their crossing.
  if (s.cp < boundaries.length) p.z = max(p.z, boundaries[s.cp] - 2.7)
  if (s.cp === 2 && !s.flags.dry) p.z = max(p.z, -35)
  if (s.cp === 3) heat(s, p, role)
  p.ground = false
  if (p.vy <= 0) {
    // One-way landing surfaces, with a small allowance at toes and heels.
    let top = -Infinity
    for (const q of platforms) {
      if (q.flag && !s.flags[q.flag]) continue
      if (abs(p.x - q.x) > q.w / 2 + 0.08 || abs(p.z - q.z) > q.d / 2 + 0.08) continue
      if (oldY >= q.y - 1e-5 && p.y <= q.y) top = max(top, q.y)
    }
    if (Number.isFinite(top)) {
      p.y = top
      p.vy = 0
      p.ground = true
    }
  }
  if (s.cp === 6 && sweeps.some((z, k) => abs(z - p.z) < 0.75 && abs(p.x - s.chefs[k]) < 1.6 && p.y < 1.06)) {
    fall(s, role, 'caught')
  } else if (p.y < (s.cp === 0 ? -5.8 : -2.5)) {
    fall(s, role, 'fall')
  }
}

function heat(s, p, role) {
  if (p.hard === 'baked') {
    p.z = min(p.z, -43.5)
    if (!s.flags.baked) p.z = max(p.z, -47)
    return
  }
  if (p.z > -39.5) return
  if (!s.oven || abs(p.x - (role ? 2 : -2)) > 1.65) {
    if (p.z < -39.65) {
      stand(p, role ? 2 : -2, 0, -38.6)
      cue(s, 'hot', p, '炉门关闭，等下次绿灯')
    } else {
      p.z = -39.45
      p.vz = 0
    }
  } else if (p.z <= -43.5) {
    const soaked = p.wet
    p.hard = 'baked'
    p.form = 'normal'
    p.wet = false
    p.soft = 0
    cue(s, 'bake', p, soaked ? '水分蒸发，烤硬了！' : '烘烤定型！')
  }
}

function arc(p, kind, x, z, duration, height) {
  p.flight = { kind, x, z, fromX: p.x, fromZ: p.z, duration, height, t: 0 }
  p.vx = p.vz = p.vy = 0
  p.ground = false
  p.yaw = Math.atan2(x - p.x, z - p.z)
}
function flight(s, p, dt) {
  const a = p.flight
  a.t += dt
  const u = min(1, a.t / a.duration)
  p.x = mix(a.fromX, a.x, u)
  p.z = mix(a.fromZ, a.z, u)
  p.y = 4 * a.height * u * (1 - u)
  p.vy = (4 * a.height * (1 - 2 * u)) / a.duration
  if (u < 1) return
  stand(p, a.x, 0, a.z)
  if (a.kind === 'launch') {
    p.soft = 7
    cue(s, 'splash', p, '沸水煮软了全身')
  } else {
    s.flags.drain = true
    cue(s, 'drain', p, '木勺桥已放下')
  }
}

function bin(s, acts) {
  const [b, n] = s.players,
    f = s.flags
  if (acts[0] && !f.slot && near(b, 'slot') && b.form === 'fold') {
    f.slot = true
    cue(s, 'slot', b, '左扣已解开')
  }
  if (acts[1] && !f.fork && near(n, 'fork') && !n.soft) {
    f.fork = true
    cue(s, 'fork', n, '右扣已撬开')
  }
  if (!f.open && f.fork && f.slot) {
    f.open = true
    cue(s, 'open')
  }
}
function seesaw(s, acts) {
  const [b, n] = s.players,
    f = s.flags
  if (!b.wet && near(b, 'bowl')) {
    b.wet = true
    b.form = 'normal'
    cue(s, 'bowl', b, '吸饱了水，重量翻倍')
  }
  if (!f.launched && b.jumped && near(b, 'weight')) {
    if (!b.wet) cue(s, 'light', b, '太轻了！先去水碗吸水')
    else if (!near(n, 'launch')) cue(s, 'light', b, '等挂面站上另一端')
    else {
      f.launched = true
      arc(n, 'launch', spots.pot.x, spots.pot.z, 1.08, 4.6)
      cue(s, 'launch', n)
    }
  }
  if (acts[1] && f.launched && !f.drain && !n.flight && near(n, 'pot')) {
    arc(n, 'pipe', 1.3, -25, 0.95, -1.65)
    cue(s, 'pipe', n)
  }
}

function rollers(s, acts) {
  const [b, n] = s.players,
    f = s.flags
  if (acts[1] && !f.belt) {
    if (near(n, 'fire')) {
      n.soft &= ~n.section
      cue(s, 'fire', n, sectionNames[n.section] + '已烘硬')
    } else if (near(n, 'steam')) {
      n.soft = 7
      cue(s, 'steam', n, '蒸汽让全身回软')
    } else if (near(n, 'crank') && n.soft === 2) {
      stand(n, 2.5, 0, -30.85)
      n.yaw = PI
      cue(s, 'crank', n)
      n.actionTime = 0.95
    }
  }
  if (f.belt && !f.dry && b.form === 'roll' && near(b, 'rollers')) {
    b.wet = false
    b.form = 'normal'
    f.dry = true
    cue(s, 'rollers', b, '水挤干了！')
  }
}

function slice(s, acts) {
  const [b, n] = s.players,
    f = s.flags
  if (!f.cut && acts[0] && near(b, 'knife')) {
    b.form = 'cut'
    f.cut = true
    cue(s, 'knife', b, '分出的半片压住了开关')
  }
  if (acts[1] && !f.drawer) {
    if (near(n, 'boil')) {
      // The unimmersed sections rest against the hot rim and dry again.
      n.soft = n.section
      n.hard = ''
      cue(s, 'boil', n, sectionNames[n.section] + '已煮软')
    } else if (near(n, 'handle') && f.cut && n.soft === 1) {
      stand(n, 1, 0, -53.3)
      n.yaw = PI
      cue(s, 'handle', n)
      n.actionTime = 1.6
    }
  }
}

function freeze(s) {
  for (const [role, p] of s.players.entries()) {
    if (p.hard !== 'frozen' && near(p, role ? 'freezeR' : 'freezeL')) {
      p.hard = 'frozen'
      p.soft = 0
      p.form = 'normal'
      cue(s, 'freeze', p, '冻结定型！')
    }
  }
  if (!s.flags.ice && s.players.every((p) => p.hard === 'frozen')) {
    s.flags.ice = true
    cue(s, 'ice')
  }
}

export function step(s, inputs = [], dt = 1 / 60) {
  if (s.won) return s
  s.time += dt
  clocks(s)
  const acts = []
  for (const [role, p] of s.players.entries()) {
    const i = inputs[role] || {}
    p.actionTime = max(0, p.actionTime - dt)
    p.noticeTime = max(0, p.noticeTime - dt)
    if (!p.actionTime) {
      if (p.action === 'crank') {
        s.flags.belt = true
        cue(s, 'belt', p, '滚轮转起来了！')
      } else if (p.action === 'handle') {
        s.flags.drawer = true
        cue(s, 'drawer', p, '抽屉拉出来了！')
      } else p.action = ''
    }
    if (!p.noticeTime) p.notice = ''
    const held = (i.jump ? 1 : 0) | (i.act ? 2 : 0) | (i.skill ? 4 : 0)
    const pressed = held & ~p.held
    p.held = held
    if (p.action === 'crank' || p.action === 'handle') continue
    if (p.flight) {
      flight(s, p, dt)
      continue
    }
    if (pressed & 4) skill(s, role)
    acts[role] = !!(pressed & 2)
    if (role && s.cp === 1 && s.flags.launched && !s.flags.drain) continue
    if (pressed & 1) p.buffer = 0.14
    move(s, role, i, dt)
  }
  const f = s.flags
  if (s.cp === 0) bin(s, acts)
  if (s.cp === 1) seesaw(s, acts)
  if (s.cp === 2) rollers(s, acts)
  if (s.cp === 3) {
    const bread = s.players[0]
    if (!bread.wet && !bread.hard && near(bread, 'spray')) {
      bread.wet = true
      bread.form = 'normal'
      cue(s, 'bowl', bread, '吸饱水了，去炉里烘干！')
    }
    f.baked = s.players.every((p) => p.hard === 'baked')
  }
  if (s.cp === 4) slice(s, acts)
  if (s.cp === 5) freeze(s)
  if (s.cp === 7) {
    s.served = near(s.players[0], 'plateL') && near(s.players[1], 'plateR') ? s.served + dt : 0
    if (s.served >= 0.5) {
      s.won = true
      cue(s, 'win')
    }
  }
  for (const p of s.players) if (p.ground) p.jumped = false
  const unlocked = [f.open, f.drain, f.dry, f.baked, f.drawer, f.ice, true][s.cp]
  if (unlocked && s.players.every((p) => p.ground && p.y === 0 && p.z <= boundaries[s.cp])) {
    s.cp++
    for (const p of s.players) {
      p.section = 1
      p.notice = ''
      p.noticeTime = 0
      if (p.form !== 'cut') p.form = 'normal'
    }
    cue(s, 'checkpoint')
  }
  return s
}

// Context shared by local and remote HUDs. The next landmark is derived from
// the same authoritative state as the puzzle. Key bindings stay in the UI.
function waypoint(role, x, y, z, label) {
  return { id: 'waypoint', type: 'waypoint', x, y, z, role, label, r: 1.1 }
}
function beyond(s, p) {
  return p.z <= boundaries[s.cp] && p.y === 0 && p.ground
}
function exit(s, role) {
  if (beyond(s, s.players[role])) return null
  const c = checkpoints[s.cp + 1]
  return waypoint(role, shift(role), c.y, c.z, '会合')
}

export function target(s, role) {
  const p = s.players[role],
    f = s.flags
  if (s.won || p.flight) return null
  if (s.cp === 0) {
    if (!f.open) {
      if (role) return f.fork ? null : spots.fork
      return f.slot ? null : spots.slot
    }
    if (p.y < -2.41 || p.z > -2.9) return waypoint(role, shift(role), -2.4, -4.3, '桶盖')
    if (p.y < -1.21 || p.z > -5.5) return waypoint(role, shift(role), -1.2, -6.8, '罐头')
  }
  if (s.cp === 1) {
    if (!f.launched) return role ? spots.launch : p.wet ? spots.weight : spots.bowl
    if (!f.drain) return role ? spots.pot : null
    if (p.z > -21) return waypoint(role, -2.5, 0, -20.5, '木勺桥')
  }
  if (s.cp === 2 && !f.dry) {
    if (!role) return spots.rollers
    if (f.belt) return null
    if (!(p.soft & 2)) return spots.steam
    return p.soft === 2 ? spots.crank : spots.fire
  }
  if (s.cp === 3 && p.hard !== 'baked') {
    return p.z > -39.5 ? (role ? spots.ovenR : spots.ovenL) : waypoint(role, role ? 2 : -2, 0, -45, '炉门')
  }
  if (s.cp === 4 && !f.drawer) {
    if (!role) return f.cut ? null : spots.knife
    return p.soft === 1 ? spots.handle : spots.boil
  }
  if (s.cp === 5) {
    if (p.hard !== 'frozen') return role ? spots.freezeR : spots.freezeL
    if (!f.ice) return null
    if (p.z > -69.2) return waypoint(role, -1.25, 0, -71.15, '左侧浮冰')
    if (p.z > -73.6) return waypoint(role, 1.25, 0, -75.55, '右侧浮冰')
    if (p.z > -78) return waypoint(role, 1, 0, -79.5, '灶台')
  }
  if (s.cp === 7) return role ? spots.plateR : spots.plateL
  return exit(s, role)
}

function burnTip(n) {
  if (!(n.soft & 2)) return '中段也硬了，去蒸汽口回软'
  if (n.soft === 2) return '弯成摇柄，启动滚轮'
  return '烘硬' + (n.soft === 7 ? '前后两端' : n.soft & 1 ? '前端' : '后端') + '，保留软中段'
}

export function hint(s, role) {
  const p = s.players[role],
    f = s.flags
  if (s.won) return '成功上桌！'
  if (beyond(s, p)) return '已到达，等搭档会合'
  switch (s.cp) {
    case 0:
      if (f.open) return '向前连跳三级，爬上案台'
      if (role) return f.fork ? '等面包解开左扣' : '用硬面条撬开右边的叉子'
      return f.slot ? '等挂面撬开右扣' : '折叠身体，解开左边的卡扣'
    case 1:
      if (f.drain) return '踩着左边的木勺桥过来'
      if (f.launched) return role ? (p.flight ? '煮软后钻进排水管' : '钻进锅底的排水暗道') : '等挂面放下木勺桥'
      if (role) return near(p, 'launch') ? '站稳，等面包起跳' : '站到锅铲右端，准备弹射'
      return p.wet ? '跳起，重重落在锅铲左端' : '走进左侧的水碗吸水增重'
    case 2:
      if (f.dry) return '水闸已开，向烤箱前进'
      if (role) return f.belt ? '等面包卷进滚轮' : burnTip(p)
      return near(p, 'rollers') && p.form === 'roll' ? '等挂面开动滚轮' : '卷起身体，钻进左侧滚轮'
    case 3:
      if (f.baked) return '通过炉门，前往砧板'
      if (p.hard === 'baked') return '已烘硬，等搭档出炉'
      return role ? '趁绿灯从右边穿过烤箱' : '趁绿灯从左边穿过烤箱'
    case 4:
      if (f.drawer) return '踩上抽屉，穿过缺口'
      if (role) return p.soft === 1 ? '用软面头勾住把手' : '只把前端浸进沸水'
      return f.cut ? '半片已压好，等挂面拉抽屉' : '切下半片，压住机关'
    case 5:
      if (!f.ice) return p.hard === 'frozen' ? '等搭档一起冻结' : '站到冷气口，冻硬身体'
      return '先左再右，跳过浮冰'
    case 6:
      return '绕过扫帚，或跳过刷头'
    case 7:
      return role ? '站到白瓷盘右边' : '站到白瓷盘左边'
    default:
      return ''
  }
}

export function prompt(s, role) {
  const p = s.players[role],
    f = s.flags
  if (s.won) return ''
  if (p.action === 'handle') return '勾住把手，拉！'
  if (p.action === 'crank') return '转动摇柄…'
  if (p.noticeTime > 0) return p.notice
  if (p.flight || beyond(s, p)) return ''
  if (s.cp === 0) {
    if (f.open) return '{jump} 跳上台阶'
    if (role && !f.fork && near(p, 'fork')) return '{act} 撬动叉子'
    if (!role && !f.slot && near(p, 'slot')) return p.form === 'fold' ? '{act} 解开卡扣' : '{skill} 切换到折叠'
  }
  if (s.cp === 1) {
    if (role && f.launched && !f.drain) return '{act} 钻入排水管'
    if (!role && !f.launched && near(p, 'weight')) {
      if (!p.wet) return '太轻了，先去吸水'
      return near(s.players[1], 'launch') ? '{jump} 起跳压铲' : '等挂面站上锅铲'
    }
  }
  if (s.cp === 2) {
    if (!role && !f.dry && near(p, 'rollers') && p.form !== 'roll') return '{skill} 切换到卷曲'
    if (role && !f.belt) {
      if (near(p, 'fire') && p.soft !== 2) {
        if (!(p.soft & 2)) return '去蒸汽口回软'
        if (p.section & 2 || !(p.section & p.soft)) return '{skill} 切换至' + (p.soft & 1 ? '前端' : '后端')
        return '{act} 烘硬' + sectionNames[p.section]
      }
      if (near(p, 'steam') && p.soft !== 7) return '{act} 全身回软'
      if (near(p, 'crank') && p.soft === 2) return '{act} 转动摇柄'
    }
  }
  if (s.cp === 3 && p.hard !== 'baked') {
    const remaining = s.ovenLeft.toFixed(1) + 's'
    if (!s.oven) return '等待开门  ' + remaining
    return (s.ovenLeft < 0.8 && p.z > -39.5 ? '即将关门  ' : '炉门开启  ') + remaining
  }
  if (s.cp === 4 && !f.drawer) {
    if (!role && !f.cut && near(p, 'knife')) return '{act} 切成两片'
    if (role && near(p, 'boil') && p.soft !== 1)
      return p.section === 1 ? '{act} 煮软前端' : '{skill} 切换至前端'
    if (role && near(p, 'handle') && p.soft === 1) return f.cut ? '{act} 勾住抽屉' : '等面包压住开关'
  }
  if (s.cp === 5 && f.ice) return '{jump} 跳过冰缝'
  if (s.cp === 7 && near(p, role ? 'plateR' : 'plateL')) return '原地站稳'
  return ''
}
