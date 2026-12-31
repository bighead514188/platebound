// Regenerate the in-engine demonstration from a verified input-only playthrough.
import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
import { checkpoints } from '../src/level.js'
import { Driver } from '../tests/driver.js'
import { route } from '../tests/route.js'

const d = new Driver()
for (const [i, play] of route.entries()) {
  assert.equal(d.game.cp, i, d.context())
  play(d)
}
assert.ok(d.game.won, 'Cannot export an incomplete route')
assert.deepEqual(
  d.visited,
  checkpoints.map((_, i) => i)
)
assert.deepEqual(d.failures, [], 'The demo must finish without a fall, a sweep or an oven reset')

const runs = []
const encode = ({ x, z, jump, act, skill }) => {
  assert.ok([-1, 0, 1].includes(x) && [-1, 0, 1].includes(z))
  return (1 + x) | ((1 + z) << 2) | (jump << 4) | (act << 5) | (skill << 6)
}
for (const pair of d.log) {
  const v = encode(pair[0]) | (encode(pair[1]) << 7)
  if (runs.at(-1)?.[0] === v) runs.at(-1)[1]++
  else runs.push([v, 1])
}
await writeFile(new URL('../src/duet.json', import.meta.url), JSON.stringify(runs) + '\n')
console.log(`${d.log.length} frames compressed to ${runs.length} runs`)
