// Procedural Foley. All transient sources stop on the audio clock, so a paused
// render loop cannot leave an oscillator or a noise loop running.
let audio, noise, master
let volume = 0.72

export function unlock() {
  const Context = globalThis.AudioContext || globalThis.webkitAudioContext
  if (!Context) return
  if (!audio) {
    audio = new Context({ latencyHint: 'interactive' })
    master = audio.createGain()
    master.gain.value = volume
    const limiter = audio.createDynamicsCompressor()
    limiter.threshold.value = -13
    limiter.ratio.value = 6
    limiter.attack.value = 0.002
    limiter.release.value = 0.09
    master.connect(limiter).connect(audio.destination)
    noise = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate)
    const data = noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  }
  if (audio.state === 'suspended') audio.resume().catch(() => {})
}

export function setVolume(value) {
  volume = Math.min(1, Math.max(0, Number(value) || 0))
  if (master) master.gain.setTargetAtTime(volume, audio.currentTime, 0.016)
}

function envelope(t, duration, gain, attack) {
  const amp = audio.createGain()
  amp.gain.setValueAtTime(0, t)
  amp.gain.linearRampToValueAtTime(gain, t + attack)
  amp.gain.exponentialRampToValueAtTime(0.00001, t + duration)
  amp.connect(master)
  return amp
}

function chirp(t, from, to, duration, gain, shape = 'sine') {
  const source = audio.createOscillator()
  source.type = shape
  source.frequency.setValueAtTime(from, t)
  source.frequency.exponentialRampToValueAtTime(to, t + duration * 0.85)
  source.connect(envelope(t, duration, gain, 0.004))
  source.start(t)
  source.stop(t + duration)
}

function rustle(t, from, to, duration, gain, attack = 0.01, q = 0.9) {
  const source = audio.createBufferSource()
  source.buffer = noise
  const filter = audio.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.setValueAtTime(from, t)
  filter.frequency.exponentialRampToValueAtTime(to, t + duration)
  filter.Q.value = q
  source.connect(filter).connect(envelope(t, duration, gain, attack))
  source.start(t, Math.random() * 0.35)
  source.stop(t + duration)
}

function tap(t, pitch, strength = 1) {
  chirp(t, pitch, pitch * 0.61, 0.1, 0.22 * strength, 'triangle')
  rustle(t, 2900, 580, 0.067, 0.31 * strength, 0.002)
}

// An inharmonic set of partials gives a ladle or kitchen bell its metal edge.
function clang(t, pitch, strength = 1, decay = 0.65) {
  rustle(t, 4700, 1500, 0.07, 0.16 * strength, 0.002)
  for (const [k, mult] of [1, 1.518, 2.76, 4.022, 5.213].entries()) {
    const f = pitch * mult
    chirp(t, f, f * 0.995, decay / (1 + k * 0.25), (0.108 * strength) / (1 + k))
  }
}

function bubbles(t, count) {
  for (let i = 0; i < count; i++) {
    const pitch = 215 + 540 * Math.random()
    chirp(t + (i + Math.random() * 0.4) * 0.041, pitch, pitch * 2.24, 0.113, 0.1)
  }
}

export function play(name) {
  if (!audio || !volume || audio.state === 'closed') return
  const t = audio.currentTime + 0.004
  switch (name) {
    case 'focus':
      tap(t, 840, 0.32)
      break
    case 'click':
      tap(t, 520, 0.68)
      tap(t + 0.052, 760, 0.36)
      break
    case 'skill':
      rustle(t, 6200, 820, 0.17, 0.3)
      chirp(t + 0.02, 310, 580, 0.12, 0.12)
      break
    case 'jump':
      tap(t, 180, 0.6)
      chirp(t + 0.01, 243, 630, 0.22, 0.13)
      rustle(t, 360, 2900, 0.28, 0.26, 0.055)
      break
    case 'slot':
    case 'fork':
    case 'open':
      tap(t, 349)
      clang(t + 0.06, 585, 0.65, 0.35)
      if (name === 'open') {
        rustle(t + 0.1, 390, 1700, 0.46, 0.53, 0.08)
        clang(t + 0.41, 217, 0.86)
      }
      break
    case 'bowl':
    case 'steam':
    case 'splash':
    case 'boil':
    case 'rollers':
      rustle(t, name === 'splash' ? 3200 : 1050, 500, 0.49, 0.48)
      bubbles(t, name === 'splash' ? 11 : 7)
      break
    case 'launch':
      tap(t, 128)
      chirp(t + 0.01, 108, 830, 0.54, 0.27, 'triangle')
      rustle(t, 560, 4800, 0.85, 0.43, 0.11)
      break
    case 'pipe':
      rustle(t, 1200, 260, 0.81, 0.62, 0.1)
      chirp(t, 680, 170, 0.55, 0.13)
      bubbles(t + 0.26, 7)
      break
    case 'fall':
    case 'caught':
    case 'hot':
    case 'light':
      rustle(t, 3500, 450, 0.34, 0.43, 0.05)
      chirp(t, 370, 86, 0.31, 0.21, 'triangle')
      tap(t + 0.2, 128, 0.74)
      break
    case 'crank':
    case 'handle': {
      const span = name === 'handle' ? 1.58 : 0.92
      rustle(t, 290, 1300, span, 0.4, span * 0.42)
      for (let i = 0; i < 7; i++) tap(t + span * (i / 7) ** 1.43, 355 - i * 23, 0.52)
      break
    }
    case 'drain':
    case 'belt':
    case 'drawer':
      tap(t, 165)
      tap(t + 0.055, 338, 0.73)
      clang(t, 290, 0.54, 0.33)
      break
    case 'fire':
    case 'bake':
      rustle(t, 270, 2500, 0.57, 0.7, 0.041)
      rustle(t, 4200, 6600, 0.54, 0.21)
      for (let i = 0; i < 6; i++) tap(t + i * 0.044, 780 + 600 * Math.random(), 0.16)
      break
    case 'knife':
      rustle(t, 1400, 5900, 0.12, 0.34, 0.034)
      tap(t + 0.065, 183)
      clang(t + 0.07, 1430, 0.39, 0.25)
      break
    case 'freeze':
    case 'ice':
      rustle(t, 3900, 7900, 0.52, 0.29, 0.14)
      for (let i = 0; i < 5; i++) clang(t + i * 0.065, 890 + 1200 * Math.random(), 0.38)
      break
    case 'rewind':
      rustle(t, 312, 3300, 0.41, 0.41, 0.31)
      chirp(t, 510, 136, 0.31, 0.14)
      tap(t + 0.33, 606)
      break
    case 'spill':
      rustle(t, 1100, 370, 1.06, 0.54, 0.046)
      clang(t, 268)
      clang(t + 0.116, 476, 0.7)
      clang(t + 0.296, 184, 1.32)
      for (let i = 0; i < 10; i++) tap(t + 0.1 + Math.random() * 0.81, 105 + Math.random() * 375, 0.56)
      tap(t + 0.88, 99)
      clang(t + 0.9, 138, 0.8)
      break
    case 'checkpoint':
      tap(t, 472, 0.42)
      clang(t + 0.03, 1050, 1.04, 0.84)
      break
    case 'win':
      // A service bell, a second strike, then confetti tearing open.
      clang(t, 1112, 1.4, 1.67)
      clang(t + 0.19, 1112, 1.76, 1.98)
      rustle(t + 0.4, 3200, 620, 1.38, 0.35, 0.08)
      for (let i = 0; i < 26; i++) tap(t + 0.45 + Math.random() * 0.85, 250 + 1000 * Math.random(), 0.25)
      break
  }
}
