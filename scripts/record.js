// Regenerate the in-engine demonstration from a verified input-only playthrough.
import { Driver } from '../tests/driver.js'
import { route } from '../tests/route.js'
import { writeFile } from 'node:fs/promises'

const d = new Driver()
for (const play of route) play(d)
if (!d.game.won) throw Error('Cannot export an incomplete route')
const runs = []
const encode = ({ x, z, jump, act, skill }) =>
  (1 + x) | ((1 + z) << 2) | (jump << 4) | (act << 5) | (skill << 6)
for (const pair of d.log) {
  const v = encode(pair[0]) | (encode(pair[1]) << 7)
  if (runs.at(-1)?.[0] === v) runs.at(-1)[1]++
  else runs.push([v, 1])
}
console.log(d.log.length + ' frames compressed to ' + runs.length + ' runs')
await writeFile('src/duet.json', JSON.stringify(runs) + '\n')
