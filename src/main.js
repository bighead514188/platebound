import { replay } from './replay.js'
import { createGame, step, rewind, sectionNames } from './sim.js'
import { checkpoints } from './level.js'
import { icon } from './icons.js'
import { createTouch } from './touch.js'
import * as sfx from './sfx.js'

const $ = (sel) => document.querySelector(sel)
const $$ = (sel) => Array.from(document.querySelectorAll(sel))
const menu = $('#menu'),
  hud = $('#hud'),
  cinema = $('#cinema'),
  modal = $('#modal')
const sides = $$('.side'),
  choices = $$('#choices button')
const touch = navigator.maxTouchPoints > 0 || matchMedia('(pointer: coarse)').matches ? createTouch() : null
if (touch) {
  document.documentElement.classList.add('touch')
  hud.append(touch.element)
  $('#pause').title = '暂停'
  $('#fullscreen').hidden = !document.fullscreenEnabled
}
const config = { music: 0.34, sound: 0.72, quality: touch ? 'fast' : 'auto', mute: false }
const read = (key, defaultValue) => {
  try {
    return JSON.parse(localStorage.getItem('plate.' + key)) ?? defaultValue
  } catch {
    return defaultValue
  }
}
const save = (key, value) => {
  try {
    localStorage.setItem('plate.' + key, JSON.stringify(value))
  } catch {}
}
Object.assign(config, read('options', {}))
let best = Math.min(
  checkpoints.length - 1,
  Math.max(0, Number(read('best4', Math.min(6, Number(read('best', 0)) || 0))) || 0)
)
let demo = null
let vista = null
let firstLook = false
let lessonEnd = 0
const learned = new Set(read('lessons2', []))
const lesson = $('#lesson')
const panorama = $('#panorama')
let view,
  loading,
  selection = 0,
  phase = 'menu',
  onBack,
  paused = false,
  role = null,
  ws = null,
  room = '',
  unlocked = 0
let state,
  oldSnapshot,
  received = 0,
  prevEvent = 0,
  prevCP = 0,
  stamped = 0,
  previousInput = '',
  sent = 0
let current = 0,
  lag = 0,
  introTime = 0,
  celebrate = 0,
  sceneTime = 0
const keys = new Set(),
  taps = new Set()
const album = new Audio('/supper.mp3')
album.loop = true
function volume() {
  album.volume = config.mute ? 0 : config.music
  sfx.setVolume(config.mute ? 0 : config.sound)
  $('#audio').innerHTML = icon(config.mute ? 'mute' : 'sound')
  $('#audio').setAttribute('aria-pressed', String(!config.mute))
  save('options', config)
}
function audio() {
  sfx.unlock()
  if (album.paused && !config.mute) album.play().catch(() => {})
}
function label(el, html) {
  if (el._html === html) return
  el.innerHTML = html
  el._html = html
}
for (const el of $$('[data-icon]')) el.innerHTML = icon(el.dataset.icon)
volume()
for (let i = 0; i < 34; i++) {
  const el = document.createElement('i')
  el.style.cssText =
    'width:' +
    (1 + (i % 4)) +
    'px;aspect-ratio:1;left:' +
    ((i * 31) % 99) +
    '%;top:' +
    ((i * 19) % 100) +
    '%;animation-delay:-' +
    Math.random() * 8 +
    's;animation-duration:' +
    (4 + Math.random() * 6) +
    's'
  $('#motes').append(el)
}
function select(i) {
  if (selection !== i) sfx.play('focus')
  selection = i
  choices.forEach((b, index) => b.classList.toggle('chosen', i === index))
}
select(0)
choices.forEach((el, i) => {
  el.onpointerenter = el.onfocus = () => select(i)
})
document.addEventListener('pointerdown', audio)
document.addEventListener(
  'click',
  (e) => {
    if (e.target.closest('button')) sfx.play('click')
  },
  true
)
$('#audio').onclick = () => {
  config.mute = !config.mute
  volume()
  audio()
}
$('#fullscreen').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch {
    panel('全屏不可用', '<p>浏览器限制了全屏显示。可尝试使用浏览器的全屏快捷键。</p>')
  }
}
function close() {
  if (modal.open) modal.close()
  onBack = null
}
function back() {
  const fn = onBack
  close()
  fn?.()
}
modal.oncancel = (e) => {
  e.preventDefault()
  back()
}
const button = (id, text, main = false) =>
  '<button class="btn ' + (main ? 'primary' : '') + '" id="' + id + '">' + text + '</button>'
function panel(title, body, onCancel) {
  close()
  onBack = onCancel
  modal.innerHTML =
    '<h2 id="panelTitle">' +
    title +
    '</h2>' +
    body +
    '<button class="circle" id="dismiss" aria-label="关闭">' +
    icon('close') +
    '</button>'
  $('#dismiss').onclick = back
  modal.showModal()
}
function settings(returnTo) {
  panel(
    '游戏设置',
    '<label>背景音乐<input id="music" type="range" min="0" max="100" value="' +
      config.music * 100 +
      '"></label>' +
      '<label>动作音效<input id="sound" type="range" min="0" max="100" value="' +
      config.sound * 100 +
      '"></label>' +
      '<label>画面质量<select id="quality"><option value="auto">自适应</option><option value="high">高清</option><option value="fast">流畅</option></select></label>' +
      '<p>分屏画面卡顿时，可选择「流畅」来降低分辨率并关闭动态阴影。</p>' +
      button('done', '完成', true),
    returnTo
  )
  $('#done').onclick = back
  for (const key of ['music', 'sound'])
    $('#' + key).oninput = (e) => {
      config[key] = e.target.value / 100
      config.mute = false
      volume()
      audio()
      if (key === 'sound') sfx.play('focus')
    }
  $('#quality').value = config.quality
  $('#quality').onchange = (e) => {
    config.quality = e.target.value
    volume()
    view?.setQuality(config.quality)
  }
}
const bindings = [
  { move: 'WASD', jump: '空格', act: 'E', skill: 'Q' },
  { move: '方向键', jump: 'J', act: 'K', skill: 'L' },
]
const kbd = (s) => '<kbd>' + s + '</kbd>'
function guide(returnTo) {
  const rows = [
    ['移动', 'W A S D', '↑ ← ↓ →'],
    ['跳跃', '空格', 'J'],
    ['互动', 'E', 'K'],
    ['形变 / 选段', 'Q', 'L'],
    ['转动镜头', 'Z / X', 'U / O'],
    ['俯瞰', 'C', 'I'],
  ]
  const instructions = touch
    ? '<p>拖动左侧摇杆移动，同时点右侧按钮跳跃或互动。面包点「变形」折叠或卷起，挂面点「选段」切换要煮软或烘硬的部位。</p>' +
      '<p>竖屏上下分屏，横屏左右分屏。出桶后拖动画面可转向，点地图图标可俯瞰。点右上角暂停可回溯存档。</p>'
    : '<table><tr><th></th><th>面包 · 1P</th><th>挂面 · 2P</th></tr>' +
      rows
        .map(([title, a, b]) => '<tr><td>' + title + '</td><td>' + kbd(a) + '</td><td>' + kbd(b) + '</td></tr>')
        .join('') +
      '</table><p>面包能折叠、卷曲，吸水后更重。挂面能选择前端、中段、后端或全身，在火焰和水汽旁改变软硬。</p>' +
      '<hr><p>出桶后可独立转动镜头，移动方向跟随画面。联机时双方均用左侧按键，各控制一人。<br>' +
      kbd('R') +
      ' 回溯当前存档　' +
      kbd('Esc') +
      ' 暂停</p>'
  panel(
    '操作指南',
    instructions + button('done', '知道了', true) + (returnTo ? '' : button('show', '观看通关演示 · 含剧透')),
    returnTo
  )
  if (!returnTo) $('#show').onclick = () => prepare(() => start(0, true, true))
  $('#done').onclick = back
}
$('#settings').onclick = () => settings()
$('#guide').onclick = () => guide()
function release() {
  keys.clear()
  taps.clear()
  touch?.reset()
}
function disconnect() {
  if (ws) {
    ws.onclose = ws.onmessage = ws.onerror = ws.onopen = null
    ws.close()
    ws = null
  }
  role = null
  room = ''
}
function home() {
  stopVista()
  sfx.ambience('off')
  close()
  disconnect()
  release()
  phase = 'menu'
  paused = false
  menu.hidden = false
  hud.hidden = cinema.hidden = true
  $('#load').hidden = true
  state = null
}
function load() {
  if (!loading)
    loading = import('./view.js').then((m) => (view = m.createView($('#world'), config.quality, !!touch)))
  return loading
}
async function prepare(next) {
  close()
  phase = 'loading'
  $('#load').hidden = false
  try {
    await load()
  } catch (error) {
    console.error(error)
    home()
    panel('后厨加载失败', '<p>请使用支持 WebGL 2 的浏览器并开启硬件加速，然后刷新重试。</p>')
    return
  }
  $('#load').hidden = true
  next()
}
function start(cp = 0, movie = true, automatic = false) {
  demo = automatic ? replay() : null
  $('#demobar').hidden = !automatic
  close()
  release()
  menu.hidden = true
  paused = false
  unlocked = cp
  firstLook = cp === 0
  stopVista()
  lesson.hidden = true
  phase = movie ? 'intro' : 'play'
  state = createGame(cp)
  prevCP = cp
  prevEvent = 0
  oldSnapshot = null
  previousInput = ''
  stamped = lag = introTime = celebrate = sceneTime = 0
  current = performance.now()
  cinema.hidden = !movie
  hud.hidden = movie
  if (touch) {
    touch.element.hidden = automatic
    for (const pad of touch.element.querySelectorAll('.pad')) {
      pad.hidden = role !== null && Number(pad.dataset.player) !== role
    }
  }
  if (!movie) welcome()
}
$('#local').onclick = () => {
  if (best < 1) return prepare(() => start())
  panel(
    '同屏双人',
    '<p>已保存至「' +
      checkpoints[best].title +
      '」</p>' +
      button('again', '继续冒险', true) +
      button('fromStart', '从头开始')
  )
  $('#again').onclick = () => prepare(() => start(best, false))
  $('#fromStart').onclick = () => prepare(() => start())
}
function skip() {
  welcome()
  cinema.hidden = true
  hud.hidden = false
  phase = 'play'
  current = performance.now()
  lag = 0
  release()
}
$('#skip').onclick = skip
function online(message = '') {
  home()
  panel(
    '联机合作',
    '<p>两台设备打开同一个游戏网址。房主操控面包，搭档操控挂面。</p>' +
      (message ? '<p class="warn">' + message + '</p>' : '') +
      button('create', '创建房间', true) +
      '<hr><input id="roomId" type="text" maxlength="6" placeholder="输入 6 位房间码" autocapitalize="characters" autocorrect="off" spellcheck="false" autocomplete="off" aria-label="房间码">' +
      button('join', '加入房间')
  )
  $('#create').onclick = () => prepare(() => connect())
  $('#join').onclick = () => {
    const code = $('#roomId').value.trim().toUpperCase()
    if (!/^[A-Z0-9]{6}$/.test(code)) return online('请填写 6 位字母或数字')
    prepare(() => connect(code))
  }
  $('#roomId').onkeydown = (e) => {
    if (e.key === 'Enter') $('#join').click()
  }
}
$('#online').onclick = () => {
  if (location.protocol === 'file:')
    panel('联机合作', '<p>单文件版可直接同屏游玩。两台设备联机时，请打开服务器上的游戏网页，选择联机合作。</p>')
  else online()
}
const send = (payload) => {
  if (ws?.readyState === 1) ws.send(JSON.stringify(payload))
}
function connect(code) {
  phase = 'waiting'
  panel('连接中', '<p>正在连接后厨…</p>', home)
  ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/play')
  const socket = ws
  setTimeout(() => {
    if (ws === socket && !room) online('连接超时，请检查游戏服务')
  }, 10500)
  ws.onopen = () => send(code ? { type: 'join', code } : { type: 'create' })
  ws.onclose = () => online('连接已断开，请重新创建或加入房间')
  ws.onerror = () => online('无法连接房间服务，请确认服务器已启动')
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data)
    if (m.type === 'room') {
      room = m.code
      role = m.role
      if (role === 0) {
        panel(
          '等待搭档',
          '<p>请把房间码告诉搭档</p><output id="code">' +
            room +
            '</output>' +
            '<p>搭档加入后将直接从垃圾桶开始。<br>你负责面包，' +
            (touch ? '拖动摇杆移动。' : '用 WASD 移动。') +
            '</p>' +
            button('cancel', '离开房间'),
          home
        )
        $('#cancel').onclick = home
      }
    } else if (m.type === 'start') start(0, false)
    else if (m.type === 'state') {
      oldSnapshot = state
      state = m.state
      received = performance.now()
      unlocked = m.max
      if (state.time < oldSnapshot.time || state.cp !== oldSnapshot.cp) oldSnapshot = null
    } else if (m.type === 'pause') setPause(m.paused)
    else if (m.type === 'left') online('搭档已离开，本次联机已结束')
    else if (m.type === 'error') online(m.message)
  }
}
function togglePause(value) {
  if (ws) send({ type: 'pause', paused: value })
  else setPause(value)
}
function setPause(value) {
  paused = value
  if (paused) sfx.ambience('off')
  release()
  close()
  if (paused) pausePanel()
  else current = performance.now()
}
function pausePanel() {
  if (demo) {
    panel(
      '通关演示',
      '<p>正在回放两名玩家的按键，演示不会改动你的存档。</p>' +
        button('resume', '继续观看', true) +
        button('home', '结束演示'),
      () => togglePause(false)
    )
    $('#resume').onclick = () => togglePause(false)
    $('#home').onclick = home
    return
  }
  panel(
    '冒险暂停',
    '<p>' +
      checkpoints[state.cp].title +
      '</p>' +
      button('resume', '继续冒险', true) +
      button('saves', '回溯存档点') +
      button('control', '操作指南') +
      button('prefs', '游戏设置') +
      button('home', ws ? '离开房间' : '返回主菜单'),
    () => togglePause(false)
  )
  $('#resume').onclick = () => togglePause(false)
  $('#saves').onclick = () => {
    panel(
      '回溯存档点',
      '<p>两人将一起返回选定的位置。</p><select id="saved">' +
        checkpoints
          .slice(0, unlocked + 1)
          .map(({ title }, i) => '<option value="' + i + '">' + title + '</option>')
          .join('') +
        '</select>' +
        button('reset', '一起回溯', true),
      pausePanel
    )
    $('#saved').value = state.cp
    $('#reset').onclick = () => {
      reset(Number($('#saved').value))
      togglePause(false)
    }
  }
  $('#home').onclick = home
  $('#control').onclick = () => guide(pausePanel)
  $('#prefs').onclick = () => settings(pausePanel)
}
function reset(cp) {
  release()
  if (ws) send({ type: 'rewind', cp })
  else rewind(state, cp)
}
$('#pause').onclick = () => togglePause(true)
$('#demobar').onclick = home
function victory() {
  phase = 'won'
  sfx.ambience('off')
  const n = Math.round(state.time)
  panel(
    '成功上桌！',
    '<p>「出餐啦！一份烤面包，一份长寿面！」</p><p>两位搭档一起回到了餐盘。<br>本段计时　' +
      Math.floor(n / 60) +
      ' 分 ' +
      (n % 60) +
      ' 秒</p>' +
      button('home', '返回主菜单', true),
    home
  )
  $('#home').onclick = home
}

for (const [i, s] of sides.entries()) {
  s.innerHTML =
    '<div class="identity"></div><button class="overlook" aria-pressed="false" aria-label="' +
    (i ? '挂面' : '面包') +
    '俯瞰" title="俯瞰 · ' +
    (i ? 'I' : 'C') +
    '"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linejoin="round"><path d="M2 6l7-3 6 3 7-3v15l-7 3-6-3-7 3zM9 3v15m6-12v15"/></svg></button>'
  s.querySelector('button').onclick = (e) => {
    view?.turn(i, 0)
    e.currentTarget.blur()
  }
}
const softNames = ['硬直', '前端软', '中段软', '前中软', '后端软', '两端软', '中后软', '全软']
function status(p, i) {
  if (p.mount)
    return { union: '密封', drive: '驱动轮', reins: '掌舵', fan: '迎风', clutch: '传动带', cage: '吊篮' }[
      p.mount
    ]
  const surface = { frozen: '冰冻', baked: '烘硬' }[p.hard]
  const shape = { fold: '折叠', roll: '卷曲', cut: '半片' }[p.form]
  if (i) return (surface || softNames[p.soft]) + ' · 选' + sectionNames[p.section]
  return [p.wet ? '吸水' : surface, shape].filter(Boolean).join(' · ') || '松软'
}
// Abilities are explained once when the material first appears. No objective
// text, suggested input, waypoint or puzzle state is consulted by this layer.
const discoveries = {
  1: ['吸水', '面包遇水会变重，跳跃高度也会改变。'],
  2: ['软硬', '挂面可分段受热。湿热让它变软，干热让它变硬。'],
  3: ['烘烤', '面包受热后会整体变硬，暂时无法变形。'],
  4: ['切分', '切下的部分也有重量。'],
  6: ['回温', '温水能化冰。接入机械后，按跳跃松开。'],
  7: ['悬轨车', '行车时面包控制前后，挂面控制左右。'],
  8: ['气流', '折起的面包可以借风滑翔。'],
  5: ['冷冻', '冻结会让身体变硬，在冰面上也更难停下。'],
}
function teach(html, seconds) {
  lesson.innerHTML = html
  lessonEnd = performance.now() + seconds * 1000
  lesson.hidden = false
}
function welcome() {
  if (demo || state.cp !== 0 || learned.has('controls')) return
  const lines = touch
    ? '<span>摇杆移动　右侧跳跃、互动</span><span>面包可折叠、卷曲　挂面可选段</span>'
    : bindings
        .slice(0, role === null ? 2 : 1)
        .map(
          (b, i) =>
            '<span><b>' +
            ((role ?? i) ? '挂面' : '面包') +
            '</b> ' +
            kbd(b.move) +
            ' 移动 ' +
            kbd(b.jump) +
            ' 跳跃 ' +
            kbd(b.act) +
            ' 互动 ' +
            kbd(b.skill) +
            ((role ?? i) ? ' 选段' : ' 折叠/卷曲') +
            '</span>'
        )
        .join('')
  teach(lines, 5)
  learned.add('controls')
  save('lessons2', [...learned])
}
function stopVista() {
  panorama.hidden = true
  vista = null
  lag = 0
  release()
}
panorama.onclick = stopVista
function updateHUD(s) {
  hud.dataset.cp = String(s.cp)
  label($('#location'), s.cp === 0 && s.players.some((p) => p.mid) ? '桶壁上方' : checkpoints[s.cp].title)
  label($('#note'), sceneTime < stamped ? '✓ 已存档' : '')
  if (!lesson.hidden && performance.now() >= lessonEnd) lesson.hidden = true
  if (!demo && vista === null && lesson.hidden && discoveries[s.cp] && !learned.has(s.cp)) {
    const [name, line] = discoveries[s.cp]
    teach('<span><b>' + name + '</b>　' + line + '</span>', 3.75)
    learned.add(s.cp)
    save('lessons2', [...learned])
  }
  s.players.forEach((p, i) => {
    const side = sides[i]
    const cam = view?.orientation(i)
    if (cam) {
      const yaw = cam.yaw.toFixed(3)
      if (side.dataset.yaw !== yaw) side.dataset.yaw = yaw
      const wide = String(cam.overhead)
      if (side.dataset.overhead !== wide) {
        side.dataset.overhead = wide
        side.querySelector('.overlook').setAttribute('aria-pressed', wide)
      }
    }
    for (const axis of ['x', 'y', 'z']) {
      const value = p[axis].toFixed(2)
      if (side.dataset[axis] !== value) side.dataset[axis] = value
    }
    const badge = i === 0 ? '面包' : '挂面'
    label(
      side.querySelector('.identity'),
      '<b>' + (role === i ? '我' : i + 1 + 'P') + '</b> ' + badge + ' <span>' + status(p, i) + '</span>'
    )
  })
}
function feedback() {
  unlocked = Math.max(unlocked, state.cp)
  if (state.event !== prevEvent) {
    sfx.play(state.sound)
    prevEvent = state.event
  }
  if (!demo && state.cp !== prevCP) {
    prevCP = state.cp
    if (!ws && state.cp > best) {
      best = state.cp
      save('best4', best)
    }
    stamped = sceneTime + 1.4
    if (firstLook && state.cp === 1) {
      firstLook = false
      panorama.hidden = false
      vista = 0
      release()
      if (ws) {
        previousInput = ''
        send({ type: 'input', input: { x: 0, z: 0 } })
      }
      sfx.play('vista')
    }
  }
}
const controls = [
  ['KeyA', 'KeyD', 'KeyW', 'KeyS', 'Space', 'KeyE', 'KeyQ'],
  ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyJ', 'KeyK', 'KeyL'],
]
// Embedded browsers can expose the Gamepad API but forbid access to it.
let gamepadsAvailable = !!navigator.getGamepads
function readGamepad(i) {
  if (!gamepadsAvailable) return
  try {
    return navigator.getGamepads()[i]
  } catch {
    gamepadsAvailable = false
  }
}
function inputs(i) {
  // A network guest uses the second touch pad but the first keyboard/gamepad.
  const pad = touch?.read(role ?? i)
  const gamepad = readGamepad(i)
  const active = (k) => keys.has(k) || taps.has(k)
  const [left, right, up, down, jump, act, skill] = controls[i].map(active)
  const axis = (j) => (Math.abs(gamepad?.axes[j]) > 0.2 ? gamepad.axes[j] : 0)
  const button = (j) => !!gamepad?.buttons[j]?.pressed
  return view.orient(role ?? i, {
    x: right - left || pad?.x || axis(0),
    z: down - up || pad?.z || axis(1),
    jump: jump || !!pad?.jump || button(0),
    act: act || !!pad?.act || button(2),
    skill: skill || !!pad?.skill || button(3),
  })
}
window.addEventListener('blur', release)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    release()
    album.pause()
    sfx.ambience('off')
    if (phase === 'play' && !paused && !ws && !state.won) setPause(true)
  } else if (!config.mute) album.play().catch(() => {})
})
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return
  audio()
  if (modal.open) return
  const k = e.code
  if (phase === 'menu') {
    if (['ArrowDown', 'ArrowUp', 'KeyW', 'KeyS'].includes(k)) {
      e.preventDefault()
      select((selection + (['KeyS', 'ArrowDown'].includes(k) ? 1 : 2)) % 3)
      choices[selection].focus()
    } else if (k === 'Enter' && !e.repeat && !e.target.closest('#tools')) {
      e.preventDefault()
      choices[selection].click()
    }
    return
  }
  if (phase === 'intro' && ['Enter', 'Space', 'Escape'].includes(k)) {
    e.preventDefault()
    if (!e.repeat) skip()
    return
  }
  if (phase !== 'play' || paused || state.won) return
  if (vista !== null) {
    e.preventDefault()
    if (!e.repeat) stopVista()
    return
  }
  if (!e.repeat && k === 'Escape') {
    e.preventDefault()
    togglePause(true)
    return
  }
  if (!demo && !e.repeat && k === 'KeyR') {
    e.preventDefault()
    reset(state.cp)
    return
  }
  const cameraKeys = ['KeyZ', 'KeyX', 'KeyC', 'KeyU', 'KeyO', 'KeyI']
  const cmd = cameraKeys.indexOf(k)
  if (cmd >= 0) {
    e.preventDefault()
    if (!e.repeat) view.turn(role ?? Math.floor(cmd / 3), [1, -1, 0][cmd % 3])
    return
  }
  if (controls.flat().includes(k)) {
    e.preventDefault()
    if (!e.repeat) {
      keys.add(k)
      taps.add(k)
    }
  }
})
addEventListener('keyup', (e) => keys.delete(e.code))
function interpolate(now) {
  if (!oldSnapshot || state.won) return state
  const f = Math.min(1, Math.max(0, (now - received) / 50))
  const players = state.players.map((p, i) => {
    const q = oldSnapshot.players[i]
    if (Math.hypot(q.x - p.x, q.z - p.z) > 2) return p
    return {
      ...p,
      x: q.x + (p.x - q.x) * f,
      y: q.y + (p.y - q.y) * f,
      z: q.z + (p.z - q.z) * f,
      yaw: q.yaw + (p.yaw - q.yaw) * f,
    }
  })
  const cart = { ...state.cart }
  if (state.flags.riding && oldSnapshot.flags.riding) {
    for (const key of ['x', 'y', 'z', 'spin'])
      cart[key] = oldSnapshot.cart[key] + (cart[key] - oldSnapshot.cart[key]) * f
  }
  return { ...state, players, cart }
}
function frame(now) {
  requestAnimationFrame(frame)
  if (!state || paused || !['play', 'intro'].includes(phase)) return
  const dt = Math.min(0.125, Math.max((now - current) / 1000, 0))
  current = now
  sceneTime += dt
  sfx.ambience(
    phase === 'intro'
      ? introTime > 9
        ? 'bin'
        : 'kitchen'
      : state.cp === 0
        ? 'bin'
        : state.cp === 3
          ? 'oven'
          : state.cp === 5
            ? 'ice'
            : 'kitchen',
    dt
  )
  if (phase === 'intro') {
    const was = introTime
    introTime += dt
    for (const [sec, sound] of [
      [2.48, 'spill'],
      [3.75, 'light'],
      [6.72, 'knife'],
      [8.14, 'fall'],
      [10.06, 'splash'],
    ]) {
      if (was < sec && introTime >= sec) sfx.play(sound)
    }
    label($('#line'), view.render(state, sceneTime, dt, introTime))
    if (introTime >= 14) skip()
    return
  }
  if (vista !== null) {
    hud.hidden = true
    vista += dt
    view.render(state, sceneTime, dt, null, vista / 3.6)
    if (vista >= 3.6 || state.cp !== 1) stopVista()
    return
  }
  if (ws) {
    const input = inputs(0)
    taps.clear()
    const packed = JSON.stringify(input)
    if (packed !== previousInput || now - sent > 300) {
      send({ type: 'input', input })
      previousInput = packed
      sent = now
    }
    feedback()
  } else {
    lag += dt
    while (lag >= 1 / 60 && vista === null) {
      step(state, demo ? demo.next().value || [] : [inputs(0), inputs(1)], 1 / 60)
      feedback()
      taps.clear()
      lag -= 1 / 60
    }
  }
  if (vista !== null) return
  updateHUD(state)
  view.render(ws ? interpolate(now) : state, sceneTime, dt)
  if (state.won) {
    hud.hidden = true
    celebrate += dt
    if (celebrate > 4.3) victory()
  } else if (hud.hidden) {
    hud.hidden = false
    celebrate = 0
  }
}
requestAnimationFrame(frame)
