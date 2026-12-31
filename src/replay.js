import recording from './duet.json' with { type: 'json' }

// A zero stick has value 1 on each axis. Each role consumes seven bits.
function decode(v) {
  return { x: (v & 3) - 1, z: ((v >> 2) & 3) - 1, jump: !!(v & 16), act: !!(v & 32), skill: !!(v & 64) }
}
export function* replay() {
  for (const [v, count] of recording) {
    const pair = [decode(v), decode(v >> 7)]
    for (let j = 0; j < count; j++) yield pair
  }
}
