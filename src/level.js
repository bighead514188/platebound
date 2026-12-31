// Y up, -Z forward. All heights describe the walkable top face of the mesh.
const platform = (id, type, x, w, back, front, y = 0, flag = '') => ({
  id,
  type,
  x,
  y,
  z: (front + back) / 2,
  w,
  d: back - front,
  flag,
})
const landing = (id, x, y, z, w, d, flag = '') => ({ id, type: id, x, y, z, w, d, flag, inBin: true })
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

export const platforms = [
  ...binClimb,
  platform('chop', 'wood', 0, 12, -8, -17.5),
  platform('spoon', 'bridge', -2.5, 3.5, -17.5, -23.5, 0.75, 'drain'),
  platform('press', 'steel', 0, 12, -23.5, -35.5, 1.5),
  platform('kiln', 'oven', 0, 12, -35.5, -47.5, -0.8),
  platform('board', 'wood', 0, 12, -47.5, -55.5, 0.4),
  platform('drawer', 'drawer', 2.55, 4.6, -55.5, -61, 1.6, 'drawer'),
  platform('cooler', 'ice', 0, 12, -61, -68, 2.8),
  platform('ice1', 'ice', -2.55, 4, -69.2, -71.95, 1.5, 'ice'),
  platform('ice2', 'ice', 2.55, 4, -74.45, -76.8, 0.3, 'ice'),
  platform('grill', 'steel', 0, 12, -78, -91),
  platform('service', 'wood', 0, 12, -91, -102),
  { ...platform('plates', 'plates', 0, 8.14, -92.93, -101.07, 1.2), radius: 4.07 },
]
export const surfaces = Object.fromEntries(platforms.map((q) => [q.id, q]))

const cp = (z, title, surface) => ({ x: 0, y: surfaces[surface].y, z, title })
export const checkpoints = [
  cp(5.5, '垃圾桶底', 'bin'),
  cp(-9.5, '案台边缘', 'chop'),
  cp(-25, '蒸汽台', 'press'),
  cp(-37, '烤炉', 'kiln'),
  cp(-49, '备菜区', 'board'),
  cp(-62.5, '冷藏架', 'cooler'),
  cp(-79.5, '忙碌的后厨', 'grill'),
  cp(-92.5, '重返餐盘', 'service'),
]

const spot = (id, type, x, z, role, label, surface, r = 1.45) => ({
  id,
  type,
  x,
  y: surfaces[surface].y,
  z,
  role,
  label,
  r,
})

export const stations = [
  spot('slot', 'slot', -2.6, 3, 0, '卡扣', 'bin'),
  spot('fork', 'fork', 2.6, 3, 1, '餐叉', 'bin'),
  spot('socket', 'socket', 1.5, -2.05, 0, '卡槽', 'tray', 0.98),
  spot('pin', 'pin', 3.8, -2.05, 1, '插销', 'tray', 0.98),
  spot('bowl', 'water', -3, -12, 0, '水碗', 'chop'),
  spot('weight', 'weight', -2.5, -15.5, 0, '锅铲', 'chop'),
  spot('launch', 'launch', 2.5, -15.5, 1, '锅铲前端', 'chop'),
  spot('pot', 'pot', 2.5, -20.5, 1, '锅底', 'chop', 1.9),
  spot('fire', 'fire', 2.5, -27.8, 1, '火焰', 'press'),
  spot('steam', 'steam', -0.65, -27.8, 1, '蒸汽', 'press', 1.25),
  spot('rollers', 'rollers', -2.5, -32, 0, '滚轮', 'press'),
  spot('crank', 'crank', 2.5, -32, 1, '摇柄', 'press'),
  spot('spray', 'water', -4.8, -37.9, 0, '冷水喷头', 'kiln', 1.12),
  spot('ovenL', 'oven', -2, -41.5, 0, '左侧烤道', 'kiln', 1.65),
  spot('ovenR', 'oven', 2, -41.5, 1, '右侧烤道', 'kiln', 1.65),
  spot('knife', 'knife', -2.5, -52.5, 0, '切刀', 'board'),
  spot('boil', 'steam', 2.5, -51.6, 1, '小锅', 'board'),
  spot('handle', 'handle', 1, -54.25, 1, '抽屉', 'board', 1.2),
  spot('freezeL', 'freeze', -2.5, -65.5, 0, '左侧冷气', 'cooler'),
  spot('freezeR', 'freeze', 2.5, -65.5, 1, '右侧冷气', 'cooler'),
  spot('plateL', 'plate', -1.3, -97, 0, '瓷盘', 'plates', 1.7),
  spot('plateR', 'plate', 1.3, -97, 1, '瓷盘', 'plates', 1.7),
]
export const spots = Object.fromEntries(stations.map((s) => [s.id, s]))

export const boundaries = [-8, -23.5, -35.5, -47.5, -61, -78, -91]
export const sweeps = [-83, -87.6]
