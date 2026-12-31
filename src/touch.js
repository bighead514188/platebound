// Each pointer stays bound to the control on which it started, even if a
// finger moves across the split or off the original button.
export function createTouch() {
  const element = document.createElement('div')
  element.id = 'touch'
  element.hidden = true
  const pointers = new Map()
  const players = [0, 1].map((i) => {
    const pad = document.createElement('div')
    pad.className = 'pad'
    pad.dataset.player = String(i)
    pad.setAttribute('role', 'group')
    pad.setAttribute('aria-label', i ? '挂面操作' : '面包操作')
    pad.innerHTML =
      '<div class="stick" role="img" aria-label="移动摇杆"><div class="thumb"></div></div>' +
      '<button type="button" data-action="jump">跳跃</button>' +
      '<button type="button" data-action="act">互动</button>' +
      '<button type="button" data-action="skill">' + (i ? '选段' : '变形') + '</button>'
    element.append(pad)
    const stick = pad.querySelector('.stick')
    const thumb = stick.querySelector('.thumb')
    const buttons = [...pad.querySelectorAll('button')].map((el) => {
      el.setAttribute('aria-pressed', 'false')
      return { el, count: 0, pending: 0, last: false }
    })
    return { stick, thumb, buttons, owner: null, x: 0, z: 0 }
  })

  function move(event) {
    const pointer = pointers.get(event.pointerId)
    if (!pointer || pointer.button) return
    const { player, cx, cy, radius, travel } = pointer
    let dx = event.clientX - cx
    let dz = event.clientY - cy
    // Straight jumps on narrow counters should tolerate a slight thumb drift.
    if (Math.abs(dx) < Math.abs(dz) * 0.16) dx = 0
    if (Math.abs(dz) < Math.abs(dx) * 0.16) dz = 0
    const distance = Math.hypot(dx, dz)
    // Radial dead zone, with equal maximum speed on axes and diagonals.
    const power = Math.max(0, Math.min(1, (distance / radius - 0.12) / 0.88))
    player.x = power ? (dx / distance) * power : 0
    player.z = power ? (dz / distance) * power : 0
    player.thumb.style.transform =
      'translate3d(' + player.x * travel + 'px,' + player.z * travel + 'px,0)'
  }

  function down(event) {
    if (event.button !== 0 || pointers.has(event.pointerId)) return
    const control = event.target.closest('.stick,button')
    if (!control) return
    event.preventDefault()
    const player = players[control.parentElement.dataset.player]
    const button = player.buttons.find((b) => b.el === control)
    const pointer = { player, control, button }
    if (button) {
      if (button.count++ === 0) button.pending++
      control.setAttribute('aria-pressed', 'true')
    } else {
      if (player.owner !== null) return
      player.owner = event.pointerId
      const bounds = control.getBoundingClientRect()
      const size = Math.min(bounds.width, bounds.height)
      pointer.cx = bounds.left + bounds.width / 2
      pointer.cy = bounds.top + bounds.height / 2
      pointer.radius = Math.max(1, size * 0.35)
      pointer.travel = Math.max(size * 0.18, (size - player.thumb.getBoundingClientRect().width) / 2)
    }
    pointers.set(event.pointerId, pointer)
    control.classList.add('pressed')
    // Window listeners also cover browsers that cannot capture this pointer.
    try {
      control.setPointerCapture(event.pointerId)
    } catch {}
    move(event)
  }

  function release(id, cancelled) {
    const pointer = pointers.get(id)
    if (!pointer) return
    pointers.delete(id)
    const { control, button, player } = pointer
    if (button) {
      if (--button.count === 0) {
        if (cancelled) button.pending = 0
        control.setAttribute('aria-pressed', 'false')
        control.classList.remove('pressed')
      }
    } else {
      player.x = player.z = 0
      player.owner = null
      player.thumb.style.transform = ''
      control.classList.remove('pressed')
    }
    if (control.hasPointerCapture?.(id)) control.releasePointerCapture(id)
  }

  function reset() {
    for (const id of pointers.keys()) release(id, true)
    for (const player of players) {
      for (const button of player.buttons) {
        button.pending = 0
        button.last = false
      }
    }
  }

  function read(i) {
    const player = players[i]
    const input = { x: player.x, z: player.z }
    for (const button of player.buttons) {
      // Preserve taps shorter than a simulation frame. Insert a sampled release
      // between quick successive presses so the simulation sees both edges.
      if (button.pending) {
        button.last = !button.last
        if (button.last) button.pending--
      } else {
        button.last = button.count > 0
      }
      input[button.el.dataset.action] = button.last
    }
    return input
  }

  element.addEventListener('pointerdown', down)
  element.addEventListener('contextmenu', (e) => e.preventDefault())
  element.addEventListener('lostpointercapture', (e) => release(e.pointerId, true))
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', (e) => release(e.pointerId, false))
  window.addEventListener('pointercancel', (e) => release(e.pointerId, true))
  window.addEventListener('resize', reset)
  window.addEventListener('pagehide', reset)
  return { element, read, reset }
}
