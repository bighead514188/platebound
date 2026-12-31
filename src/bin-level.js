// The drum contains two parallel stacks of packaging. Geometry, contacts,
// spawn points and the rigging use this same list (metres, Y at the feet).
export const binRadius = 8.6
const deck = (id, x, y, z, w, d, thickness, flag = '') => ({
  id,
  x,
  y,
  z,
  w,
  d,
  thickness,
  flag,
  cp: 0,
  inBin: true,
  type: id,
})
const twins = (id, x, ...args) => [-1, 1].map((side) => deck(id + (side > 0 ? 'R' : ''), side * x, ...args))
export const binClimb = [
  { ...deck('bin', 0, -10.4, 0, 17.2, 17.2, 0.2), radius: binRadius },
  ...twins('lid', 4.9, -9.1, 1.05, 3.08, 2.44, 1.3, 'open'),
  ...twins('tin', 4.8, -7.8, -2.75, 3.48, 2.76, 2.6),
  deck('carton', 0, -6.5, -2.75, 3.78, 2.84, 3.9, 'wound'),
  deck('tray', 0, -5.2, 1.35, 5.84, 2.8, 0.36, 'wound'),
  ...twins('foldout', 5.24, -3.9, 1.35, 2.7, 2.45, 0.28, 'ladder'),
  ...twins('wrap', 4.91, -2.6, -2.75, 2.65, 2.34, 0.46, 'ladder'),
  ...twins('crate', 2.46, -1.3, -5.96, 2.58, 2.12, 0.4, 'ladder'),
]
const byId = Object.fromEntries(binClimb.map((q) => [q.id, q]))
const spot = (id, x, z, role, label, surface, r) => ({
  id,
  type: id,
  x,
  z,
  role,
  label,
  surface,
  r,
  cp: 0,
  y: byId[surface].y,
  branch: role ? 'east' : 'west',
})
export const binStations = [
  spot('slot', -2.25, 3.1, 0, '弹簧楔槽', 'bin', 0.86),
  spot('fork', 2.25, 3.1, 1, '餐叉长柄', 'bin', 0.98),
  spot('drumStart', -5.79, -2.75, 0, '卷筒外侧', 'tin', 0.61),
  spot('drumEnd', -3.8, -2.75, 0, '卷筒内侧', 'tin', 0.61),
  spot('pin', 4.8, -2.75, 1, '止逆齿', 'tinR', 0.86),
  spot('socket', -1.48, 1.35, 0, '左弹簧', 'tray', 0.92),
  spot('socketR', 1.48, 1.35, 1, '右弹簧', 'tray', 0.92),
]
const scrap = (x, z, r, h) => ({ x, z, r, y: -10.4, top: -10.4 + h })
export const binObstacles = [
  scrap(-7.24, 0.06, 0.55, 1.74),
  scrap(7.28, -0.26, 0.62, 1.78),
  scrap(-4.35, -5.54, 0.94, 1.53),
  scrap(4.39, -5.55, 0.94, 1.53),
  scrap(0, -5.61, 0.65, 1.45),
  { x: 0, z: -2.75, y: -10.4, top: -9.95, w: 3.78, d: 2.84, floor: 'bin', unless: 'wound' },
  { x: 0, z: -4.39, y: -8.31, top: -8.09, w: 11.3, d: 0.22 },
  ...[-1, 1].flatMap((side) => [
    { x: 4.9 * side, z: 1.05, w: 3.08, d: 2.44, y: -10.4, top: -10.15, floor: 'bin', unless: 'open' },
    { x: 1.634 * side, z: -4.39, r: 0.16, y: -10.4, top: -6.02 },
    { x: 5.33 * side, z: -4.39, w: 0.22, d: 0.88, y: -8.645, top: -7.765 },
  ]),
]
