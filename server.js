import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { resolve, extname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { randomInt } from 'node:crypto'
import { WebSocketServer, WebSocket } from 'ws'
import { createGame, step, rewind } from './src/sim.js'

const root = fileURLToPath(new URL('./dist/', import.meta.url))
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.mp3': 'audio/mpeg',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
}
const server = createServer(async (req, res) => {
  try {
    if (req.url === '/health') return res.end('ok')
    const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname)
    const file = resolve(root, '.' + (path === '/' ? '/index.html' : path))
    if (!file.startsWith(root) || !mime[extname(file)]) throw Error()
    const bytes = await readFile(file)
    res.writeHead(200, {
      'Content-Type': mime[extname(file)],
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': path.startsWith('/assets/') ? 'public,max-age=31536000,immutable' : 'no-cache',
    })
    res.end(bytes)
  } catch {
    res.writeHead(404).end('Not found')
  }
})

const wss = new WebSocketServer({ server, path: '/play', maxPayload: 1024 })
const rooms = new Map()
const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
function generateCode() {
  let code
  do {
    code = Array.from({ length: 6 }, () => alphabet[randomInt(alphabet.length)]).join('')
  } while (rooms.has(code))
  return code
}
function send(ws, msg) {
  if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg))
}
function broadcast(room, msg) {
  for (const peer of room.peers) send(peer, msg)
}
function resetInputs(room) {
  room.inputs = [{}, {}]
  room.taps = [{}, {}]
}
function snapshot(room) {
  const data = JSON.stringify({ type: 'state', state: room.state, max: room.max })
  for (const peer of room.peers) {
    if (peer.readyState === WebSocket.OPEN && peer.bufferedAmount < 65536) peer.send(data)
  }
}
const axis = (n) => (Number.isFinite(n) ? Math.max(-1, Math.min(1, n)) : 0)
wss.on('connection', (ws) => {
  ws.alive = true
  ws.budget = 150
  ws.on('pong', () => {
    ws.alive = true
  })
  ws.on('error', () => ws.terminate())
  const error = (message) => send(ws, { type: 'error', message })
  ws.on('message', (raw) => {
    if (--ws.budget < 0) return ws.close(1008)
    let msg
    try {
      msg = JSON.parse(raw)
    } catch {
      return error('无法识别的数据')
    }
    if (!msg || typeof msg.type !== 'string') return
    let room = ws.room
    if (!room) {
      if (msg.type === 'create') {
        if (rooms.size >= 128) return error('厨房已满，请稍后重试')
        const code = generateCode()
        room = { code, peers: [], paused: false, max: 0 }
        rooms.set(code, room)
        resetInputs(room)
      } else if (msg.type === 'join') {
        room = rooms.get(String(msg.code).trim().toUpperCase())
        if (!room) return error('没有找到房间，请核对房间码')
        if (room.peers.length >= 2) return error('这个房间已有两位玩家')
      } else return
      ws.room = room
      ws.role = room.peers.length
      room.peers.push(ws)
      send(ws, { type: 'room', code: room.code, role: ws.role })
      if (room.peers.length === 2) {
        room.state = createGame()
        broadcast(room, { type: 'start' })
        snapshot(room)
      }
      return
    }
    if (!room.state || !rooms.has(room.code)) return
    if (msg.type === 'input' && msg.input && !room.paused) {
      const p = msg.input
      const input = { x: axis(p.x), z: axis(p.z) }
      for (const key of ['jump', 'act', 'skill']) {
        input[key] = p[key] === true
        if (input[key] && !room.inputs[ws.role][key]) room.taps[ws.role][key] = true
      }
      room.inputs[ws.role] = input
      ws.lastInput = Date.now()
    } else if (msg.type === 'rewind') {
      const cp = msg.cp ?? room.state.cp
      if (!Number.isInteger(cp) || cp < 0 || cp > room.max) return error('这个存档点尚未到达')
      resetInputs(room)
      rewind(room.state, cp)
      snapshot(room)
    } else if (msg.type === 'pause' && typeof msg.paused === 'boolean') {
      room.paused = msg.paused
      resetInputs(room)
      broadcast(room, { type: 'pause', paused: room.paused })
    }
  })
  ws.on('close', () => {
    const room = ws.room
    if (!room || rooms.get(room.code) !== room) return
    rooms.delete(room.code)
    for (const peer of room.peers)
      if (peer !== ws) {
        send(peer, { type: 'left' })
        peer.close()
      }
  })
})
// Fixed 60 Hz simulation. Even a tap that arrived between ticks lasts one step.
let tick = 0,
  prev = performance.now(),
  lag = 0
setInterval(() => {
  const now = performance.now()
  lag += Math.min(200, now - prev)
  prev = now
  while (lag >= 1000 / 60) {
    lag -= 1000 / 60
    tick++
    if (tick % 60 === 0) for (const ws of wss.clients) ws.budget = 150
    for (const room of rooms.values()) {
      if (!room.state || room.paused || room.state.won) continue
      const inputs = room.inputs.map((input, i) =>
        Date.now() - room.peers[i].lastInput > 1200 ? {} : { ...input, ...room.taps[i] }
      )
      room.taps = [{}, {}]
      step(room.state, inputs, 1 / 60)
      room.max = Math.max(room.max, room.state.cp)
      if (tick % 3 === 0 || room.state.won) snapshot(room)
    }
  }
}, 8)
setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.alive) ws.terminate()
    else {
      ws.alive = false
      ws.ping()
    }
  }
}, 20000)
server.listen(Number(process.env.PORT ?? 3000), '0.0.0.0', () =>
  console.log('Listening on', server.address().port)
)
