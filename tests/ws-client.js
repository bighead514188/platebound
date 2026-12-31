import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createInterface } from 'node:readline'
import WebSocket from 'ws'

export async function runServer(t) {
  const server = spawn(process.execPath, ['server.js'], {
    cwd: new URL('..', import.meta.url),
    env: { ...process.env, PORT: '0' },
    stdio: ['ignore', 'pipe', 'inherit'],
  })
  t.after(() => server.kill())
  for await (const line of createInterface({ input: server.stdout })) {
    const port = line.match(/\b(\d{4,5})\b/)?.[1]
    if (port) return 'ws://127.0.0.1:' + port + '/play'
  }
  assert.fail('Server exited before accepting WebSocket connections')
}

// Keep packets arriving between awaits, including 'start' immediately after
// 'room'. Discard old snapshots after a match so requests see fresh packets.
export async function connect(t, url) {
  const ws = new WebSocket(url)
  t.after(() => ws.terminate())
  const queue = []
  let check
  ws.on('message', (bytes) => {
    queue.push(JSON.parse(bytes))
    check?.()
  })
  await once(ws, 'open')
  const next = (type, where = () => true) =>
    new Promise((resolve, reject) => {
      assert.equal(check, undefined)
      const timer = setTimeout(() => {
        check = undefined
        reject(new Error(`Missing packet ${type}. Latest packet ${JSON.stringify(queue.at(-1))}`))
      }, 3000)
      check = () => {
        const i = queue.findIndex((packet) => packet.type === type && where(packet))
        if (i < 0) return
        clearTimeout(timer)
        check = undefined
        resolve(queue.splice(0, i + 1)[i])
      }
      check()
    })
  return {
    next,
    state: async (where = () => true) => (await next('state', (packet) => where(packet.state))).state,
    send: (type, data) => ws.send(JSON.stringify({ type, ...data })),
    close: () => ws.close(),
  }
}
