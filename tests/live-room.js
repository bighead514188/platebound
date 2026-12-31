// Optional real-time integration run. Drive two real clients from their
// snapshots, including the network server's normal timing and input sampling.
import test from 'node:test'
import assert from 'node:assert/strict'
import { checkpoints } from '../src/level.js'
import { Driver } from './driver.js'
import { route } from './route.js'
import { connect, runServer } from './ws-client.js'

// Reuse the local solution as a sequence of waypoints and key presses. The
// network run never copies the simulation state, clock, or per-frame log.
class Plan extends Driver {
  commands = []
  follow(...args) {
    this.commands.push(args)
    super.follow(...args)
  }
}

test('two WebSocket clients reach the plate with identical snapshots', { timeout: 360000 }, async (t) => {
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
  async function execute(controls, limit, reason) {
    for (let frame = 0; frame <= limit + 60; frame += 3) {
      const pair = controls(state, frame, 3)
      if (!pair) return
      key(0, pair[0] || {})
      key(1, pair[1] || {})
      await tick()
    }
    assert.fail(`${reason} at CP${state.cp}, ${state.time}s. ${JSON.stringify(state.players)}`)
  }

  for (const [index, play] of route.entries()) {
    assert.equal(state.cp, index)
    play(plan)
    for (const command of plan.commands) await execute(...command)
    plan.commands.length = 0
  }
  assert.deepEqual(
    [...visited],
    checkpoints.map((_, i) => i)
  )
  assert.equal(state.won, true)
  t.diagnostic(`Win at ${state.time.toFixed(2)}s. ${packets} snapshots compared per client.`)
})
