import test from 'node:test'
import assert from 'node:assert/strict'
import { connect, runServer } from './ws-client.js'

test(
  'real room — co-op, shared state, capacity, pause, rewind and disconnect',
  { timeout: 15000 },
  async (t) => {
    const url = await runServer(t)
    const host = await connect(t, url)
    const guest = await connect(t, url)
    const extra = await connect(t, url)

    host.send('create')
    const room = await host.next('room')
    assert.equal(room.role, 0)
    assert.ok(room.code)
    const code = room.code
    guest.send('join', { code: ' ' + code.toLowerCase() + ' ' })
    const join = await guest.next('room')
    assert.equal(join.role, 1)
    assert.equal(join.code, code)
    await Promise.all([host.next('start'), guest.next('start')])
    const start = await host.state()
    assert.equal(start.cp, 0)
    const x0 = start.players[0].x
    const x1 = start.players[1].x
    extra.send('join', { code })
    assert.ok((await extra.next('error')).message)
    host.send('rewind', { cp: 10 })
    assert.ok((await host.next('error')).message)

    // A quick press/release may be delivered in the same 60 Hz server tick.
    guest.send('input', { input: { skill: true } })
    guest.send('input', { input: { skill: false } })
    const changed = await host.state((s) => s.players[1].section !== start.players[1].section)
    assert.equal(changed.players[0].form, start.players[0].form)

    host.send('input', { input: { x: -1, z: 0 } })
    guest.send('input', { input: { x: 1, z: 0 } })
    const moved = await host.state((s) => s.players[0].x < x0 - 0.2 && s.players[1].x > x1 + 0.2)
    assert.deepEqual(await guest.state((s) => s.time === moved.time), moved)
    for (const client of [host, guest]) client.send('input', { input: { x: 0, z: 0 } })

    guest.send('pause', { paused: true })
    for (const client of [host, guest]) assert.equal((await client.next('pause')).paused, true)
    host.send('pause', { paused: false })
    for (const client of [host, guest]) assert.equal((await client.next('pause')).paused, false)
    host.send('rewind', { cp: 0 })
    const restored = await host.state((s) => s.cp === 0 && s.players[0].x === x0 && s.players[1].x === x1)
    assert.deepEqual(await guest.state((s) => s.time === restored.time && s.players[0].x === x0), restored)
    guest.close()
    await host.next('left')
    extra.send('join', { code })
    assert.ok((await extra.next('error')).message)
  }
)
