// Optional real-time integration run. Drive two real clients from their
// snapshots, including the network server's normal timing and input sampling.
import test from 'node:test'
import assert from 'node:assert/strict'
import { checkpoints, spots } from '../src/level.js'
import { Driver } from './driver.js'
import { route } from './route.js'
import { connect, runServer } from './ws-client.js'

// Reuse the local solution as a sequence of waypoints and key presses. The
// network run never copies the simulation state, clock, or per-frame log.
class Plan extends Driver {
  commands = []
  move(...args) {
    this.commands.push(['move', args])
    super.move(...args)
  }
  tap(...args) {
    this.commands.push(['tap', args])
    super.tap(...args)
  }
  until(...args) {
    this.commands.push(['until', args])
    super.until(...args)
  }
}

test('two WebSocket clients reach the plate with identical snapshots', { timeout: 200000 }, async (t) => {
  const plan = new Plan()
  const url = await runServer(t)
  const host = await connect(t, url)
  const guest = await connect(t, url)
  const peers = [host, guest]
  host.send('create')
  const { code } = await host.next('room')
  guest.send('join', { code })
  await Promise.all(peers.map((p) => p.next('start')))

  let state,
    packets = 0
  const visited = new Set()
  async function tick() {
    const [a, b] = await Promise.all(peers.map((p) => p.state()))
    assert.deepEqual(a, b)
    visited.add(a.cp)
    assert.ok(!['fall', 'caught', 'hot'].includes(a.sound), 'Unexpected ' + a.sound + ' at ' + a.time)
    packets++
    state = a
  }
  await tick()
  const key = (role, input) => peers[role].send('input', { input })
  const controls = {
    async tap(role, action = 'act') {
      key(role, { [action]: true })
      await tick()
      key(role, {})
      await tick()
    },
    async until(test, frames = 360) {
      const end = state.time + frames / 60 + 1
      while (!test(state)) {
        assert.ok(state.time < end, 'Timed out waiting for ' + test)
        await tick()
      }
    },
    async move(role, dest, { jump = false } = {}) {
      const target = typeof dest === 'string' ? spots[dest] : dest
      const end = state.time + 6
      // At 20 snapshots/s a character advances up to .313 units per update.
      const axis = (delta) => (Math.abs(delta) > 0.23 ? Math.sign(delta) : 0)
      while (!state.won) {
        const p = state.players[role]
        const x = axis(target.x - p.x),
          z = axis(target.z - p.z)
        if (!x && !z) {
          key(role, {})
          return
        }
        assert.ok(state.time < end, 'Unreachable ' + JSON.stringify(target) + ' from ' + JSON.stringify(p))
        key(role, { x, z, jump })
        jump = false
        await tick()
      }
    },
  }
  for (const [index, play] of route.entries()) {
    assert.equal(state.cp, index)
    play(plan)
    for (const [name, args] of plan.commands) await controls[name](...args)
    plan.commands.length = 0
  }
  assert.deepEqual(
    [...visited],
    checkpoints.map((_, i) => i)
  )
  assert.equal(state.won, true)
  t.diagnostic(`Win at ${state.time.toFixed(2)}s. ${packets} snapshots compared per client.`)
})
