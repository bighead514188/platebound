import test from 'node:test'
import assert from 'node:assert/strict'
import { Box3, PerspectiveCamera, Scene, Vector3 } from 'three'
import { createActor, createChef } from '../src/actors.js'
import { createIntro } from '../src/intro.js'
import { createGame } from '../src/sim.js'

// Measure actual deformed vertices after each animation settles, without a GPU.
function bounds(root) {
  root.updateMatrixWorld(true)
  const box = new Box3()
  root.traverseVisible((object) => {
    if (object.isMesh) box.expandByObject(object, true)
  })
  const size = box.getSize(new Vector3())
  assert.ok(size.toArray().every((n) => Number.isFinite(n) && n > 0))
  return size
}
function measure(actor, pose) {
  for (let j = 1; j <= 50; ++j) actor.update(pose, j / 60)
  return bounds(actor.root)
}

test('bread folds, rolls and splits in 3D', () => {
  const bread = createActor(0)
  const start = measure(bread, { form: 'normal' })
  const fold = measure(bread, { form: 'fold' })
  const roll = measure(bread, { form: 'roll' })
  const cut = measure(bread, { form: 'cut', hard: 'baked' })
  assert.ok(fold.y < start.y && roll.y < fold.y)
  assert.ok(roll.z > start.z)
  const piece = measure(bread, { form: 'slice', hard: 'baked' })
  assert.ok(cut.x < start.x && piece.x < start.x)
})

test('all noodle bends and the chef animation have finite mesh bounds', () => {
  const noodle = createActor(1)
  const rigid = measure(noodle, { soft: 0 })
  for (let soft = 1; soft < 8; ++soft) {
    const bent = measure(noodle, { soft })
    assert.ok(bent.y < rigid.y)
  }
  const hook = measure(noodle, { soft: 1, action: 'handle', actionTime: 0.8 })
  const crank = measure(noodle, { soft: 2, action: 'crank', actionTime: 0.5 })
  assert.ok(hook.z > rigid.z && crank.z > rigid.z)
  measure(noodle, { soft: 0, hard: 'frozen', vy: 2, ground: false })
  const chef = createChef()
  for (const action of ['idle', 'chop', 'panic', 'serve', 0.5]) {
    chef.update(2, action)
    bounds(chef.root)
  }
})

test('the wheat strand stays thin in all material combinations and during co-op moves', () => {
  const noodle = createActor(1)
  const strand = noodle.root.getObjectByName('wheat-strand')
  assert.ok(strand?.isMesh)
  const { position, uv } = strand.geometry.attributes
  const poses = [
    ...Array.from({ length: 8 }, (_, soft) => ({ soft })),
    { soft: 1, action: 'handle', actionTime: 0.8 },
    { soft: 2, action: 'crank', actionTime: 0.5 },
    { soft: 0, hard: 'frozen' },
  ]
  for (const pose of poses) {
    measure(noodle, pose)
    // Cross-sections are the rows of the UV map. Measure the longest chord
    // of each ring, so leaning or bending the noodle cannot inflate the result.
    const rings = new Map()
    for (let i = 0; i < position.count; i++) {
      const row = uv.getY(i)
      if (!rings.has(row)) rings.set(row, [])
      rings.get(row).push(strand.localToWorld(new Vector3().fromBufferAttribute(position, i)))
    }
    let diameter = 0
    for (const ring of rings.values()) {
      for (const v of ring) for (const w of ring) diameter = Math.max(diameter, v.distanceTo(w))
    }
    assert.ok(diameter > 0 && diameter <= 0.098, JSON.stringify({ pose, diameter }))
  }
})

test('the opening keeps both heroes in frame and lands them at the gameplay spawn', () => {
  const scene = new Scene()
  const actors = [0, 1].map(createActor)
  scene.add(...actors.map((a) => a.root))
  const camera = new PerspectiveCamera(50, 16 / 9, 0.1, 140)
  const play = createIntro(scene, actors)
  const subtitles = new Set()
  for (let frame = 0; frame <= 140; frame++) {
    subtitles.add(play(frame / 10, camera))
    camera.updateMatrixWorld()
    for (const [i, { root }] of actors.entries()) {
      const center = root.localToWorld(new Vector3(0, i ? 1.15 : 0.7, 0)).project(camera)
      assert.ok(
        center.toArray().every((axis) => Math.abs(axis) <= 1),
        'Out of shot at ' + frame / 10
      )
    }
  }
  assert.ok(subtitles.size > 3)
  const { players } = createGame()
  for (const [i, { root }] of actors.entries()) {
    const { x, y, z } = players[i]
    assert.ok(root.position.distanceTo(new Vector3(x, y, z)) < 0.02)
  }
  assert.equal(play(-1, camera), '')
  assert.ok(actors.every((a) => a.root.visible))
})

test('phone cameras keep both actors in shot and the side shelves outside the camera path', () => {
  const actors = [0, 1].map(createActor)
  const play = createIntro(new Scene(), actors)
  for (const aspect of [9 / 21, 390 / 844, 3 / 4, 844 / 390]) {
    const camera = new PerspectiveCamera(aspect < 1 ? 64 : 44, aspect, 0.065, 75)
    for (let frame = 0; frame <= 140; frame++) {
      const t = frame / 10
      play(t, camera)
      camera.updateMatrixWorld()
      const context = 'aspect ' + aspect + ' at ' + t + ' seconds'
      assert.ok(Math.abs(camera.position.x) < 8.03, 'Camera beyond worktop, ' + context)
      assert.ok(camera.position.y < 15.8, 'Camera beyond ceiling, ' + context)
      for (const [i, { root }] of actors.entries()) {
        const p = root.localToWorld(new Vector3(0, i ? 1.15 : 0.7, 0)).project(camera)
        assert.ok(
          p.toArray().every((v) => Math.abs(v) <= 1),
          'Outside camera, ' + context + ' ' + p.toArray()
        )
      }
    }
  }
})
