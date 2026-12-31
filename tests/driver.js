// Play the deterministic simulation via the same discrete controls as two
// keyboards. Never patch player positions, restore flags or skip transitions.
import assert from 'node:assert/strict'
import { createGame, step } from '../src/sim.js'
import { spots, checkpoints } from '../src/level.js'

export const BREAD = 0
export const NOODLE = 1
const idle = { x: 0, z: 0, jump: false, act: false, skill: false }

export class Driver {
  constructor(cp = 0, interval = 1) {
    this.interval = interval
    this.game = createGame(cp)
    this.log = []
    this.visited = [cp]
    this.landings = [[], []]
    this.launches = [[], []]
    this.failures = []
  }

  context() {
    const { cp, players, time } = this.game
    const position = (p) => [p.x, p.y, p.z].map((n) => n.toFixed(2)).join(',')
    const status = players.map((p) => `[${position(p)}] ${p.ground ? 'ground' : 'air'} ${p.action || p.form}`)
    return `CP${cp} at ${time.toFixed(2)}s — ${status.join(' / ')}`
  }

  frame(a, b) {
    const pair = [
      { ...idle, ...a },
      { ...idle, ...b },
    ]
    const s = this.game
    const airborne = s.players.map((p) => !p.ground)
    const inFlight = s.players.map((p) => !!p.flight)
    const previousEvent = s.event
    step(s, pair, 1 / 60)
    if (previousEvent !== s.event && ['caught', 'fall', 'hot'].includes(s.sound)) {
      this.failures.push({ cp: s.cp, frame: this.log.length, event: s.sound })
    }
    s.players.forEach((p, role) => {
      if (p.flight && !inFlight[role]) {
        this.launches[role].push({ cp: s.cp, kind: p.flight.kind, broomX: s.chefs[role] })
      }
      if (airborne[role] && p.ground) {
        this.landings[role].push({ cp: s.cp, floor: p.floor, x: p.x, y: p.y, z: p.z })
      }
    })
    this.log.push(pair)
    if (this.visited.at(-1) !== s.cp) this.visited.push(s.cp)
    assert.ok(checkpoints[s.cp], 'Invalid checkpoint')
    for (const p of s.players) {
      assert.ok([p.x, p.y, p.z, p.vx, p.vy, p.vz, p.yaw].every(Number.isFinite))
    }
  }

  hold(frames, a, b) {
    for (let i = 0; i < frames; ++i) this.frame(a, b)
  }

  single(role, input) {
    this.frame(role === BREAD ? input : null, role === NOODLE ? input : null)
  }

  // The WebSocket integration runner uses the same feedback controls, sampled
  // once per snapshot. Never derive a remote move from the local clock or pose.
  follow(controls, limit, reason) {
    for (let i = 0; i <= limit; i += this.interval) {
      const pair = controls(this.game, i, this.interval)
      if (!pair) return
      this.hold(this.interval, ...pair)
    }
    assert.fail(`${reason}. ${this.context()}`)
  }

  pair(a, b) {
    this.follow((s, i, dt) => (i === 0 ? [a, b] : i === dt ? [] : null), 6, 'Key release')
  }

  tap(role, action = 'act') {
    const input = { [action]: true }
    this.pair(role === BREAD ? input : null, role === NOODLE ? input : null)
  }

  until(test, maxFrames = 360, reason = 'Timed out') {
    this.follow((s) => (test(s) ? null : []), maxFrames, reason + ': ' + test)
  }

  // One controller per side. Players can cover different distances in the
  // same command and brake independently, including on slippery surfaces.
  together(left, right, { jump = false, tolerance = 0.2, limit = 360 } = {}) {
    const targets = [left, right].map((dest) => {
      if (!dest) return null
      const target = typeof dest === 'string' ? spots[dest] : dest
      assert.ok(Number.isFinite(target?.x) && Number.isFinite(target?.z), 'Unknown waypoint ' + dest)
      return target
    })
    this.follow(
      (s, i, dt) => {
        if (s.won) return null
        const axis = (d) => (Math.abs(d) > Math.max(tolerance, dt === 1 ? 0 : 0.23) ? Math.sign(d) : 0)
        const inputs = targets.map((dest, role) => {
          if (!dest) return null
          const p = s.players[role]
          const x = axis(dest.x - p.x)
          const z = axis(dest.z - p.z)
          const hop = i === 0 && (dest.jump ?? jump)
          return x || z || hop ? { x, z, jump: hop } : null
        })
        return inputs.some(Boolean) ? inputs : null
      },
      limit,
      'Unreachable ' + JSON.stringify([left, right])
    )
    this.follow((s, i) => (i ? null : []), 3, 'Brake')
  }

  move(role, dest, options) {
    this.together(role === BREAD ? dest : null, role === NOODLE ? dest : null, options)
  }

  use(role, dest, options) {
    this.move(role, dest, options)
    this.tap(role)
  }
}
