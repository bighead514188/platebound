// Regenerate the in-engine demonstration from a verified input-only playthrough.
import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
import { checkpoints } from '../src/level.js'
import { Driver } from '../tests/driver.js'
import { route } from '../tests/route.js'

assert.equal(checkpoints.length, 11, 'The duet must cover all eleven save points')
assert.equal(route.length, checkpoints.length)
const d = new Driver()
for (const [i, play] of route.entries()) {
  assert.equal(d.game.cp, i, d.context())
  play(d)
  assert.equal(d.game.cp, Math.min(i + 1, checkpoints.length - 1), d.context())
}
assert.ok(d.game.won, 'Cannot export an incomplete route')
for (const key of [
  'open',
  'wound',
  'ladder',
  'water',
  'drain',
  'belt',
  'dry',
  'baked',
  'cut',
  'drawer',
  'ice',
  'flood',
  'docked',
  'aloft',
  'raised',
  'gale',
  'flipL',
  'flipR',
  'pass',
]) {
  assert.equal(d.game.flags[key], true, 'The demonstration skipped ' + key)
}
assert.deepEqual(
  d.visited,
  checkpoints.map((_, i) => i)
)
assert.deepEqual(d.failures, [], 'The demo must finish without a fall, a sweep, an oven reset or a steam jet')

const runs = []
const encode = ({ x, z, jump, act, skill }) => {
  assert.ok([-1, 0, 1].includes(x) && [-1, 0, 1].includes(z))
  assert.ok([jump, act, skill].every((v) => typeof v === 'boolean'))
  return (1 + x) | ((1 + z) << 2) | (jump << 4) | (act << 5) | (skill << 6)
}
for (const pair of d.log) {
  const v = encode(pair[0]) | (encode(pair[1]) << 7)
  if (runs.at(-1)?.[0] === v) runs.at(-1)[1]++
  else runs.push([v, 1])
}
await writeFile(new URL('../src/duet.json', import.meta.url), JSON.stringify(runs) + '\n')
console.log(`${d.log.length} frames compressed to ${runs.length} runs`)
