// Cartesian world coordinates. Each surface specifies the height at the feet.
const landing = (id, x, y, z, w, d, flag = '') => ({ cp: 0, id, type: id, x, y, z, w, d, flag, inBin: true })
export const binRadius = 8.6
export const binClimb = [
  { ...landing('bin', 0, -10.4, 0, 17.2, 17.2), radius: binRadius },
  landing('lid', -3.8, -9.1, 0.85, 3.4, 2.5, 'open'),
  landing('tin', -4.35, -7.8, -2.15, 3.2, 2.5),
  landing('carton', -1.25, -6.5, -2.45, 3, 2.4),
  landing('tray', 2.55, -5.2, -2.05, 4.3, 2.8),
  landing('foldout', 4.3, -3.9, -4.8, 2.8, 2.1, 'ladder'),
  landing('wrap', 1.35, -2.6, -5.5, 2.85, 2.3, 'ladder'),
  landing('crate', -1.6, -1.3, -6.1, 2.85, 2.3, 'ladder'),
]

// The workshop is one continuous U-shaped space. cp marks the part of the
// kitchen a surface belongs to, branch identifies the side of each machine.
const deck = (cp, id, type, x, z, w, d, y, branch = '', flag = '') => ({
  cp,
  id,
  type,
  x,
  z,
  w,
  d,
  y,
  branch,
  flag,
})
export const boiler = { x: 0, z: -32.4, radius: 4.48 }
const round = (id, type, x, z, radius, y, branch) => ({
  ...deck(6, id, type, x, z, radius * 2, radius * 2, y, branch),
  radius,
  custom: true,
})
export const platforms = [
  ...binClimb,
  deck(1, 'chop', 'wood', 0, -12.75, 12, 9.5, 0),
  deck(1, 'spoon', 'bridge', -2.5, -20.5, 3.5, 6, 0.75, '', 'drain'),

  // Pressure lifts the east run. The crank catches both runs mechanically.
  deck(2, 'press', 'steel', 0, -25.25, 18, 3.5, 1.5),
  deck(2, 'sump', 'steel', -7, -30, 4, 6, 0.75, 'west'),
  deck(2, 'stove', 'steel', 7, -30, 4, 6, 2.5, 'east'),
  deck(2, 'steamBridge', 'bridge', 7, -35.5, 3.7, 5, 3.5, 'east', 'pressure'),
  deck(2, 'counterBridge', 'bridge', -7, -35.5, 3.7, 5, 1.45, 'west', 'belt'),
  deck(2, 'westBank', 'steel', -6.5, -41, 5, 6, 2.2, 'west'),
  deck(2, 'eastBank', 'steel', 6.5, -41, 5, 6, 3.15, 'east'),
  deck(2, 'mill', 'steel', 0, -41, 8, 6, 3.15),
  deck(3, 'kiln', 'oven', 15.5, -42, 13, 10, 1.7),

  // A high cutting balcony wraps around a lower simmering courtyard.
  deck(4, 'board', 'wood', 24.5, -42, 5, 6, 2.7),
  deck(4, 'carver', 'wood', 24.5, -48, 5, 6, 3.8, 'north'),
  deck(4, 'shelf', 'steel', 29.5, -48, 5, 6, 4.9, 'north'),
  deck(4, 'clamp', 'wood', 34.5, -46, 5, 6, 5.95, 'north'),
  deck(4, 'lowBoard', 'wood', 24.5, -35, 5, 8, 1.65, 'south'),
  deck(4, 'simmer', 'steel', 29.5, -36, 5, 6, 2.55, 'south'),
  deck(4, 'pull', 'wood', 34.5, -38, 5, 8, 3.5, 'south'),
  deck(4, 'drawer', 'drawer', 32, -31.5, 5, 5, 4.6, '', 'drawer'),

  deck(5, 'cooler', 'ice', 32, -26, 12, 6, 5.6),
  deck(5, 'ice1', 'ice', 29.6, -20.4, 4.4, 3.2, 4.3, 'west', 'ice'),
  deck(5, 'ice2', 'ice', 34.4, -15.15, 4.4, 2.8, 2.8, 'east', 'ice'),
  deck(6, 'grill', 'steel', 32, -6, 12, 12, 0),
  round('panL', 'skillet', 24.6, -9.6, 1.85, 1.1, 'west'),
  round('panR', 'skillet', 39.4, -5.45, 1.85, 1.1, 'east'),
  round('dishL', 'stack', 28.1, -1.08, 1.3, 1.45, 'west'),
  round('dishR', 'stack', 35.9, -1.08, 1.3, 1.45, 'east'),
  deck(7, 'service', 'wood', 32, 6, 12, 12, 0),
  { ...deck(7, 'plates', 'plates', 32, 6, 8.14, 8.14, 1.2), radius: 4.07 },
]
export const surfaces = Object.fromEntries(platforms.map((q) => [q.id, q]))

const cp = (x, z, title, surface, yaw) => ({ x, y: surfaces[surface].y, z, title, surface, yaw })
export const checkpoints = [
  cp(0, 5.5, '垃圾桶底', 'bin', Math.PI),
  cp(0, -9.5, '案台边缘', 'chop', Math.PI),
  cp(0, -25, '蒸汽台', 'press', Math.PI),
  cp(10.8, -42, '烤炉', 'kiln', Math.PI / 2),
  cp(24, -42, '备菜区', 'board', Math.PI / 2),
  cp(32, -27.6, '冷藏架', 'cooler', 0),
  cp(32, -10.85, '忙碌的后厨', 'grill', 0),
  cp(32, 1.05, '重返餐盘', 'service', 0),
]

const spot = (id, type, x, z, role, label, surface, r = 1.45) => ({
  id,
  type,
  x,
  y: surfaces[surface].y,
  z,
  role,
  label,
  surface,
  r,
  cp: surfaces[surface].cp,
  branch: surfaces[surface].branch || '',
})
export const stations = [
  spot('slot', 'slot', -2.6, 3, 0, '卡扣', 'bin'),
  spot('fork', 'fork', 2.6, 3, 1, '餐叉', 'bin'),
  spot('socket', 'socket', 1.5, -2.05, 0, '卡槽', 'tray', 0.98),
  spot('pin', 'pin', 3.8, -2.05, 1, '插销', 'tray', 0.98),
  spot('tap', 'tap', 3, -12, 1, '阀门', 'chop'),
  spot('bowl', 'water', -3, -12, 0, '水碗', 'chop'),
  spot('weight', 'weight', -2.5, -15.5, 0, '锅铲', 'chop'),
  spot('launch', 'launch', 2.5, -15.5, 1, '锅铲前端', 'chop'),
  spot('pot', 'pot', 2.5, -20.5, 1, '锅底', 'chop', 1.9),

  spot('ballast', 'ballast', -7, -30, 0, '配重', 'sump', 1.55),
  spot('steam', 'steam', 7, -28.45, 1, '蒸汽', 'stove', 1.25),
  spot('fire', 'fire', 7, -31.5, 1, '火焰', 'stove', 1.25),
  spot('rollers', 'rollers', -2.5, -41, 0, '滚轮', 'mill'),
  spot('crank', 'crank', 2.5, -41, 1, '摇柄', 'mill'),

  spot('spray', 'water', 10.9, -46, 0, '冷水喷头', 'kiln', 0.95),
  spot('feedL', 'feed', 12.4, -44, 0, '北风箱', 'kiln', 1.28),
  spot('feedR', 'feed', 12.4, -40, 1, '南风箱', 'kiln', 1.28),
  spot('ovenL', 'oven', 16, -44, 0, '北侧烤道', 'kiln', 1.65),
  spot('ovenR', 'oven', 16, -40, 1, '南侧烤道', 'kiln', 1.65),
  spot('knife', 'knife', 24.5, -48, 0, '切刀', 'carver'),
  spot('latch', 'latch', 34.5, -46, 0, '安全锁', 'clamp'),
  spot('dryer', 'fire', 24.5, -35, 1, '烘干盘', 'lowBoard'),
  spot('boil', 'steam', 29.5, -36, 1, '小锅', 'simmer'),
  spot('handle', 'handle', 33.6, -35.5, 1, '抽屉', 'pull', 1.35),
  spot('freezeL', 'freeze', 29.5, -25.5, 0, '西侧冷气', 'cooler'),
  spot('freezeR', 'freeze', 34.5, -25.5, 1, '东侧冷气', 'cooler'),
  spot('panL', 'skillet', 24.6, -9.6, 0, '西侧煎锅', 'panL', 1.7),
  spot('panR', 'skillet', 39.4, -5.45, 1, '东侧煎锅', 'panR', 1.7),
  spot('plateL', 'plate', 30.7, 6, 0, '瓷盘', 'plates', 1.7),
  spot('plateR', 'plate', 33.3, 6, 1, '瓷盘', 'plates', 1.7),
]
export const spots = Object.fromEntries(stations.map((s) => [s.id, s]))

export const boundaries = [-8, -23.5, 9, 22, -29, -12, 0]
export const sweeps = [-7.7, -3.6]
// Brush centres travel from x=27.6 to x=36.4. The offset steel end of each
// handle sits 1.6 units under the outside bristles as they approach the rim.
export const handles = [26.42, 37.58]
