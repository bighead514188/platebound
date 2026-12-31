// Wet side of the kitchen. The cart's two moorings share a single moving mesh.
const deck = (cp, id, type, x, z, w, d, y, flag = '', branch = '') => ({
  cp,
  id,
  type,
  x,
  z,
  w,
  d,
  y,
  flag,
  branch,
})
export const annexDecks = [
  deck(6, 'cistern', 'steel', 32, -9, 18, 6, 0),
  deck(6, 'sluiceL', 'wood', 25, -0.45, 4, 8.1, 0.55, '', 'west'),
  deck(6, 'sluiceR', 'steel', 39, -0.45, 4, 8.1, 0.55, '', 'east'),
  ...[-1, 1].map((i) => ({
    ...deck(
      6,
      i < 0 ? 'corkL' : 'corkR',
      'float',
      32 + i * 7,
      6.25,
      3.8,
      3.1,
      1.35,
      'flood',
      i < 0 ? 'west' : 'east'
    ),
    custom: true,
  })),
  deck(7, 'pier', 'wood', 32, 13, 18, 8, 2),
  { ...deck(7, 'carriage', 'trolley', 20, 13, 4, 6, 2, 'moored'), custom: true },
  { ...deck(7, 'carriageEnd', 'trolley', 6, 13, 4, 6, 4, 'docked'), custom: true },
  deck(8, 'dock', 'steel', 7.5, 20, 16, 6, 4),
  deck(8, 'loft', 'wood', 4, 35, 8, 7, 8),
  deck(8, 'scale', 'steel', 10.7, 35, 3.4, 5, 8),
  deck(8, 'condenser', 'ice', 18, 35, 8, 6, 8),
  deck(8, 'slideA', 'ice', 25.9, 36.5, 4.3, 4.6, 6.3, 'gale'),
  deck(8, 'slideB', 'ice', 31.2, 40, 4.2, 4.4, 3.55, 'gale'),
]
export const annexPoints = [
  [32, -10, '回温水闸', 'cistern', 0],
  [32, 13, '悬轨送餐车', 'pier', -Math.PI / 2],
  [6, 18.3, '逆风塔', 'dock', 0],
]
export const annexStations = [
  ['soak', 'water', 25, -8.8, 0, '温水池', 'cistern', 1.55],
  ['mist', 'steam', 39, -10.2, 1, '热雾', 'cistern', 1.16],
  ['dryPad', 'fire', 39, -7.4, 1, '烘干盘', 'cistern', 1.12],
  ['ram', 'ram', 25, -1.8, 0, '压水辊', 'sluiceL', 1.12],
  ['union', 'union', 39, -1.8, 1, '双弯接头', 'sluiceR', 1.16],
  ['drive', 'drive', 20, 11.7, 0, '驱动轮', 'carriage', 1.25],
  ['reins', 'reins', 20, 14.3, 1, '双舵柄', 'carriage', 1.25],
  ['fan', 'fan', 3, 21, 0, '风口', 'dock', 1.42],
  ['kettle', 'pot', 9, 18.45, 1, '沸水', 'dock', 1.28],
  ['clutch', 'clutch', 9, 21.6, 1, '传动轴', 'dock', 1.13],
  ['cage', 'cage', 13.45, 21, 1, '绳梯', 'dock', 1.27],
  ['jug', 'water', 4, 36, 0, '集水槽', 'loft', 1.5],
  ['basket', 'basket', 10.7, 35, 0, '配重筐', 'scale', 1.45],
  ['frost', 'freeze', 19, 35, -1, '冷凝环', 'condenser', 2.52],
]
export const steamGates = [
  { x: 16, dir: 1 },
  { x: 10, dir: -1 },
]
export const extraObstacles = [
  { x: 20, z: 38.05, y: 8, top: 10.1, w: 4, d: 0.18 },
  { x: 25.9, z: 38.86, y: 6.3, top: 8.4, w: 4.3, d: 0.18, flag: 'gale' },
  { x: 32, z: -6.94, r: 1.1, y: 0, top: 3.8 },
  { x: 22.6, z: 0.3, w: 0.44, d: 5.5, y: -1, top: 1.2 },
  { x: 27.4, z: 0.3, w: 0.44, d: 5.5, y: -1, top: 1.2 },
  { x: 39, z: 0.05, r: 0.72, y: 0.55, top: 2.34 },
  { x: 6, z: 22.35, r: 0.69, y: 4, top: 6.46 },
  { x: 14.85, z: 22.35, r: 0.48, y: 4, top: 7.2 },
  { x: 11.85, z: 36.95, r: 0.48, y: 8, top: 11.23 },
  { x: 1.0, z: 37.55, r: 0.66, y: 8, top: 9.85 },
]
