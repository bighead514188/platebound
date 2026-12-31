import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Scene, Raycaster, Texture, TextureLoader, Vector3 } from 'three'
import { createAnnex } from '../src/annex-view.js'
import { Driver } from './driver.js'
import { lift, route, sail } from './route.js'
import { createFinale } from '../src/finale.js'
import { surfaces } from '../src/level.js'
import { createGame, step } from '../src/sim.js'

test('each pan and receiving stack has a solid rendered bed at its landing height', () => {
  const scene = new Scene()
  const draw = createFinale(scene)
  const game = createGame(9)
  const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0), 0.001, 1)
  for (let frame = 0; frame < 180; frame++) {
    step(game)
    if (frame % 12) continue
    draw(game, game.time)
    scene.updateMatrixWorld()
    for (const id of ['panL', 'panR', 'dishL', 'dishR']) {
      const q = surfaces[id]
      const meshes = []
      scene.traverseVisible((node) => {
        if (node.userData.deck === q) meshes.push(node)
      })
      // Avoid the luminous rings, coiled spring, wire guides and handles.
      // A pan whose geometry was never batched has no bed at these points.
      for (const dx of [-0.57, 0.57]) {
        ray.ray.origin.set(q.x + dx, q.y + 0.49, q.z + 0.19)
        const hit = ray.intersectObjects(meshes, true)[0]
        assert.ok(hit && Math.abs(hit.point.y - q.y) < 0.17, id + ' missing a supporting surface')
      }
    }
  }
})

test('rising pontoons, the moving car and the climbing cage support the simulated feet', (t) => {
  // Node has no image decoder. Replace only texture fetches, keeping the
  // actual geometry, batching, visibility, animation and world transforms.
  t.mock.method(TextureLoader.prototype, 'load', () => new Texture())
  const scene = new Scene()
  const draw = createAnnex(scene)
  const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0), 0.01, 0.42)
  const d = new Driver(6)
  const checked = { cork: 0, cart: 0, lift: 0 }
  const frame = d.frame.bind(d)
  d.frame = (...inputs) => {
    frame(...inputs)
    if (d.log.length % 18) return
    const s = d.game
    const passenger = s.players[1]
    const floating = s.cp === 6 && s.flags.flood
    const riding = s.flags.riding
    const lifting = passenger.flight?.kind === 'lift'
    if (!floating && !riding && !lifting) return
    draw(s, s.time)
    scene.updateMatrixWorld(true)
    const visible = []
    scene.traverseVisible((node) => {
      if (node.isMesh) visible.push(node)
    })
    const bed = ({ x, y, z }, dx, dz, height = 0) => {
      ray.ray.origin.set(x + dx, y + 0.23, z + dz)
      const hit = ray.intersectObjects(visible, false)[0]
      assert.ok(hit && Math.abs(hit.point.y - y - height) < 0.04, 'Missing moving surface. ' + d.context())
    }
    if (floating) {
      for (const id of ['corkL', 'corkR']) {
        bed(surfaces[id], -1.24, -0.71)
        bed(surfaces[id], 1.24, 0.71)
      }
      checked.cork++
    }
    if (riding) {
      bed(s.cart, 1.48, 2.45)
      bed(s.cart, -1.48, -2.45)
      checked.cart++
    }
    if (lifting) {
      bed(passenger, 0, -0.75, 0.1)
      bed(passenger, 0, 0.75, 0.1)
      checked.lift++
    }
  }
  for (const cp of [6, 7, 8]) route[cp](d)
  assert.ok(checked.cork >= 5 && checked.cart >= 12 && checked.lift >= 6, JSON.stringify(checked))
  assert.deepEqual(d.failures, [])
})

test('the full width of the moving basket clears the receiving platform before touchdown', (t) => {
  t.mock.method(TextureLoader.prototype, 'load', () => new Texture())
  const scene = new Scene()
  const draw = createAnnex(scene)
  const d = new Driver(8)
  sail(d)
  const s = d.game
  const passenger = s.players[1]
  assert.equal(passenger.mount, 'cage')
  const platform = surfaces.condenser
  const entry = platform.z - platform.d / 2
  const bounds = new Box3()
  const point = new Vector3()
  const pose = new Vector3()
  const update = () => {
    draw(s, s.time)
    scene.updateMatrixWorld(true)
    pose.set(passenger.x, passenger.y, passenger.z)
  }
  update()
  // Find the actual mesh group at the boarding point. Track that same
  // geometry, including its leading edge, rather than testing a centre line.
  const baskets = []
  scene.traverseVisible((node) => {
    if (node.isGroup && node.getWorldPosition(point).distanceTo(pose) < 1e-5) baskets.push(node)
  })
  assert.equal(baskets.length, 1)
  const [basket] = baskets
  const frame = d.frame.bind(d)
  let straddling = 0
  d.frame = (...inputs) => {
    frame(...inputs)
    if (passenger.flight?.kind !== 'lift' && !s.flags.raised) return
    update()
    assert.ok(basket.getWorldPosition(point).distanceTo(pose) < 1e-5, 'The lift detached from its rider')
    bounds.setFromObject(basket, true)
    assert.ok(bounds.max.z - bounds.min.z > 2.4)
    if (bounds.max.z < entry) return
    assert.ok(bounds.min.y >= platform.y - 1e-5, 'Basket intersects the front of the counter. ' + d.context())
    if (bounds.min.z < entry) straddling++
  }
  lift(d)
  assert.ok(straddling > 20, 'The check must cover the entire platform crossing')
  assert.equal(passenger.floor, platform.id)
  assert.ok(Math.abs(bounds.min.y - platform.y) < 0.01, 'The basket must rest on the receiving platform')
})
