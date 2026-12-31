// World coordinates use Y-up. Moving forward decreases Z. Coordinates on all
// platforms denote the centre of the walkable TOP face. Station y is foot level.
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

export const platforms = [
  platform('bin', 'bin', 0, 12, 6, -6, -3.6),
  platform('lid', 'lid', 0, 8, -3, -5.6, -2.4, 'open'),
  platform('tin', 'tin', 0, 7, -5.6, -8, -1.2, 'open'),
  platform('chop', 'wood', 0, 12, -8, -17.5),
  platform('spoon', 'bridge', -2.5, 3.5, -17.5, -23.5, 0, 'drain'),
  platform('press', 'steel', 0, 12, -23.5, -35.5),
  platform('kiln', 'oven', 0, 12, -35.5, -47.5),
  platform('board', 'wood', 0, 12, -47.5, -55.5),
  platform('drawer', 'drawer', 0, 6.5, -55.5, -61, 0, 'drawer'),
  platform('cooler', 'ice', 0, 12, -61, -68),
  platform('ice1', 'ice', -1.65, 4.6, -69.2, -72.4, 0, 'ice'),
  platform('ice2', 'ice', 1.65, 4.6, -73.6, -76.8, 0, 'ice'),
  platform('grill', 'steel', 0, 12, -78, -91),
  platform('service', 'wood', 0, 12, -91, -102),
]

const cp = (z, title, goal, y = 0) => ({ x: 0, y, z, title, goal })
export const checkpoints = [
  cp(2.5, '垃圾桶底', '解开两侧的卡扣，踩着罐头爬出垃圾桶', -3.6),
  cp(-9.5, '锅铲弹射', '用湿面包把挂面弹进沸锅，打开排水暗道'),
  cp(-25, '滚轮水闸', '弯出挂面摇柄，用滚轮挤干面包'),
  cp(-37, '炉火间隙', '趁炉门开启，一起穿过烤箱烘硬全身'),
  cp(-49, '砧板暗格', '面包分身压住开关，挂面勾出抽屉'),
  cp(-62.5, '冰柜断桥', '冻结身体，跳过两块浮冰'),
  cp(-79.5, '忙碌的后厨', '避开厨师的扫帚，冲向出餐台'),
  cp(-92.5, '重返餐盘', '一起站上白瓷盘，准备上桌'),
]

const spot = (id, type, x, z, role, label, r = 1.45, y = 0) => ({ id, type, x, y, z, role, label, r })

export const stations = [
  spot('slot', 'slot', -2.5, -1, 0, '桶盖卡扣', 1.45, -3.6),
  spot('fork', 'fork', 2.5, -1, 1, '撬动叉子', 1.45, -3.6),
  spot('bowl', 'water', -3, -12, 0, '吸水增重'),
  spot('weight', 'weight', -2.5, -15.5, 0, '起跳压铲'),
  spot('launch', 'launch', 2.5, -15.5, 1, '锅铲前端'),
  spot('pot', 'pot', 2.5, -20.5, 1, '排水暗道', 1.9),
  spot('fire', 'fire', 2.5, -27.8, 1, '局部烘烤'),
  spot('steam', 'steam', -0.65, -27.8, 1, '蒸汽回软', 1.25),
  spot('rollers', 'rollers', -2.5, -32, 0, '挤水滚轮'),
  spot('crank', 'crank', 2.5, -32, 1, '弯曲摇柄'),
  spot('spray', 'water', -4.8, -37.9, 0, '冷水喷头', 1.12),
  spot('ovenL', 'oven', -2, -41.5, 0, '左侧烤道', 1.65),
  spot('ovenR', 'oven', 2, -41.5, 1, '右侧烤道', 1.65),
  spot('knife', 'knife', -2.5, -52.5, 0, '面包切片'),
  spot('boil', 'steam', 2.5, -51.6, 1, '局部水煮'),
  spot('handle', 'handle', 1, -54.25, 1, '拉动抽屉', 1.2),
  spot('freezeL', 'freeze', -2.5, -65.5, 0, '左侧冷气'),
  spot('freezeR', 'freeze', 2.5, -65.5, 1, '右侧冷气'),
  spot('plateL', 'plate', -1.3, -97, 0, '面包归位', 1.7),
  spot('plateR', 'plate', 1.3, -97, 1, '挂面归位', 1.7),
]
export const spots = Object.fromEntries(stations.map((s) => [s.id, s]))

// Each unlocked counter physically meets the next. No scene loads or teleporting.
export const boundaries = [-8, -23.5, -35.5, -47.5, -61, -78, -91]
export const sweeps = [-83, -87.6]
