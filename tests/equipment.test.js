import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Scene, Raycaster, Vector3 } from 'three'
import { createFinale } from '../src/finale.js'
import { surfaces } from '../src/level.js'
import { createGame, step } from '../src/sim.js'

test('each pan and receiving stack has a solid rendered bed at its landing height', () => {
  const scene = new Scene()
  const draw = createFinale(scene)
  const game = createGame(6)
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
