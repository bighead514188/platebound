// Play the deterministic simulation via the same discrete controls as two
// keyboards. Never patch player positions, restore flags or skip transitions.
import assert from 'node:assert/strict'
import { createGame, step } from '../src/sim.js'
import { spots, checkpoints } from '../src/level.js'

export const BREAD = 0
export const NOODLE = 1
const idle = { x: 0, z: 0, jump: false, act: false, skill: false }

export class Driver {
  constructor(cp = 0) {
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

  tap(role, action = 'act') {
    this.single(role, { [action]: true })
    this.frame()
  }

  until(test, maxFrames = 360, reason = 'Timed out') {
    for (let i = 0; i < maxFrames; ++i) {
      if (test(this.game)) return
      this.frame()
    }
    assert.ok(test(this.game), `${reason}. ${this.context()}`)
  }

  // Only cardinal or diagonal inputs. The destination can be any waypoint
  // along the route, or the id of a rendered interaction point.
  move(role, dest, { jump = false, tolerance = 0.2, limit = 360 } = {}) {
    const target = typeof dest === 'string' ? spots[dest] : dest
    assert.ok(target, 'Unknown waypoint ' + dest)
    const axis = (d) => (Math.abs(d) > tolerance ? Math.sign(d) : 0)
    for (let i = 0; i < limit; ++i) {
      const p = this.game.players[role]
      const x = axis(target.x - p.x)
      const z = axis(target.z - p.z)
      if (!x && !z) {
        this.frame()
        return
      }
      this.single(role, { x, z, jump: jump && i === 0 })
    }
    assert.fail(`Unreachable waypoint ${JSON.stringify(dest)}. ${this.context()}`)
  }

  use(role, dest, options) {
    this.move(role, dest, options)
    this.tap(role)
  }
}
