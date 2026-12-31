import { binRadius, binClimb, binStations, binObstacles } from './bin-level.js'
import { annexDecks, annexPoints, annexStations, extraObstacles } from './annex-level.js'
export { binRadius, binClimb, binObstacles, extraObstacles }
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
  ...deck(9, id, type, x, z, radius * 2, radius * 2, y, branch),
  radius,
  custom: true,
})
export const platforms = [
  ...binClimb,
  deck(1, 'chop', 'wood', 0, -12.75, 12, 9.5, 0),
  deck(1, 'spoon', 'bridge', -2.5, -20.5, 3.5, 3.6, 0.75, '', 'drain'),

  // Pressure lifts the east run. The crank catches both runs mechanically.
  deck(2, 'press', 'steel', 0, -25.25, 18, 3.5, 1.5),
  deck(2, 'sump', 'steel', -7, -30, 4, 4.9, 0.75, 'west'),
  deck(2, 'stove', 'steel', 7, -30, 4, 4.9, 2.5, 'east'),
  deck(2, 'steamBridge', 'bridge', 7, -35.5, 3.7, 3.15, 3.5, 'east', 'pressure'),
  deck(2, 'counterBridge', 'bridge', -7, -35.5, 3.7, 3.15, 1.45, 'west', 'belt'),
  deck(2, 'westBank', 'steel', -6.7, -41, 4, 6, 2.2, 'west'),
  deck(2, 'eastBank', 'steel', 6.5, -41, 5, 6, 3.15, 'east'),
  deck(2, 'mill', 'steel', 0, -41, 8, 6, 3.15),
  deck(3, 'kiln', 'oven', 15.5, -42, 13, 10, 1.7),

  // A high cutting balcony wraps around a lower simmering courtyard.
  deck(4, 'board', 'wood', 24.5, -42, 4, 4.5, 2.7),
  deck(4, 'carver', 'wood', 24.5, -48, 3.8, 4.5, 3.8, 'north'),
  deck(4, 'shelf', 'steel', 29.5, -48, 3.65, 4.8, 4.9, 'north'),
  deck(4, 'clamp', 'wood', 34.5, -46, 4, 5, 5.95, 'north'),
  deck(4, 'lowBoard', 'wood', 24.5, -35, 4, 6.2, 1.65, 'south'),
  deck(4, 'simmer', 'steel', 29.5, -36, 3.6, 5, 2.55, 'south'),
  deck(4, 'pull', 'wood', 34.5, -38, 4, 7, 3.5, 'south'),
  deck(4, 'drawer', 'drawer', 32, -31.5, 5, 3.4, 4.6, '', 'drawer'),

  deck(5, 'cooler', 'ice', 32, -26, 12, 6, 5.6),
  deck(5, 'ice1', 'ice', 29.6, -20.76, 4.4, 3.2, 4.3, 'west', 'ice'),
  deck(5, 'ice2', 'ice', 34.4, -15.15, 4.4, 2.8, 2.8, 'east', 'ice'),
  ...annexDecks,
  deck(9, 'grill', 'steel', 32, 50, 12, 12, 0),
  round('panL', 'skillet', 24.6, 46.4, 1.85, 1.1, 'west'),
  round('panR', 'skillet', 39.4, 50.55, 1.85, 1.1, 'east'),
  round('dishL', 'stack', 28.1, 54.92, 1.3, 1.45, 'west'),
  round('dishR', 'stack', 35.9, 54.92, 1.3, 1.45, 'east'),
  deck(10, 'service', 'wood', 32, 62, 12, 12, 0),
  { ...deck(10, 'plates', 'plates', 32, 62, 8.14, 8.14, 1.2), radius: 4.07 },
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
  ...annexPoints.map((args) => cp(...args)),
  cp(32, 45.15, '忙碌的后厨', 'grill', 0),
  cp(32, 57.05, '重返餐盘', 'service', 0),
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
  ...binStations,
  ...annexStations.map((args) => spot(...args)),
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
  spot('feedL', 'feed', 12.4, -44, 0, '北风箱', 'kiln', 0.64),
  spot('feedR', 'feed', 12.4, -40, 1, '南风箱', 'kiln', 0.64),
  spot('ovenL', 'oven', 16, -44, 0, '北侧烤道', 'kiln', 1.65),
  spot('ovenR', 'oven', 16, -40, 1, '南侧烤道', 'kiln', 1.65),
  spot('knife', 'knife', 24.5, -48, 0, '切刀', 'carver'),
  spot('latch', 'latch', 34.5, -46, 0, '安全锁', 'clamp'),
  spot('dryer', 'fire', 24.5, -35, 1, '烘干盘', 'lowBoard'),
  spot('boil', 'steam', 29.5, -36, 1, '小锅', 'simmer'),
  spot('handle', 'handle', 33.6, -35.5, 1, '抽屉', 'pull', 1.35),
  spot('freezeL', 'freeze', 29.5, -25.5, 0, '西侧冷气', 'cooler'),
  spot('freezeR', 'freeze', 34.5, -25.5, 1, '东侧冷气', 'cooler'),
  spot('panL', 'skillet', 24.6, 46.4, 0, '西侧煎锅', 'panL', 1.7),
  spot('panR', 'skillet', 39.4, 50.55, 1, '东侧煎锅', 'panR', 1.7),
  spot('plateL', 'plate', 30.7, 62, 0, '瓷盘', 'plates', 1.7),
  spot('plateR', 'plate', 33.3, 62, 1, '瓷盘', 'plates', 1.7),
]
export const spots = Object.fromEntries(stations.map((s) => [s.id, s]))

export const boundaries = [-8, -23.5, 9, 22.5, -29, -12, 9, 17, 44, 56]
export const sweeps = [48.3, 52.4]
// Brush centres travel from x=27.6 to x=36.4. The offset steel end of each
// handle sits 1.6 units under the outside bristles as they approach the rim.
export const handles = [26.42, 37.58]
