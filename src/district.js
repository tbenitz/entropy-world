import { PI, S } from './map.js'
import { hash, random } from './history.js'
const dark = '#363d40',
  pave = '#aaa79f',
  sand = '#aa8258',
  white = '#e4dfca',
  green = '#647637',
  steel = '#788389'
const paint = [
  '#ebe5d8',
  '#761f1a',
  '#385d79',
  '#393e43',
  '#a19686',
  '#205856',
  '#ddba74',
  '#202631',
  '#9da5ae',
  '#693d32',
]
export const fleet = [
  'Sedan',
  'Crossover',
  'Coupe',
  'Pickup',
  'Police cruiser',
  'Ambulance',
  'Service van',
  'Fire engine',
  'City bus',
  'Tractor trailer',
  'Utility truck',
  'Estate',
  'Roadster',
  'Motorcycle',
  'Farm tractor',
  'Front loader',
].flatMap((name, i) =>
  Array.from({ length: 4 }, (_, j) => ({
    name,
    kind: i,
    body: [0, 1, 2, 3, 0, 3, 3, 3, 3, 3, 3, 1, 2, 4, 5, 5][i],
    length: 0.93 + 0.048 * j,
    height: 0.97 + 0.043 * ((i + j) % 3),
    color: paint[(i * 3 + j * 7) % 10],
  })),
)
function car(add, k, x, z, turn, id, near, covered = false, y = 0.126) {
  const car = fleet[k % fleet.length],
    { body, name, kind, length, height } = car,
    col = kind === 4 ? '#263546' : kind === 5 ? '#e2e3df' : kind === 7 ? '#a6281d' : car.color
  const end = (0.75 + hash(id) * 0.68) * (covered ? 185 : 85),
    a = (turn * PI) / 2
  const ex = { vehicle: name, interior: covered }
  function piece(n, c, m, t, option = {}) {
    add('motor' + body + n, x, y, z, c, m, t * end, length, height, 1, a, { ...ex, ...option })
  }
  if (near)
    add('sheet', x, y + 0.012, z, dark, 'stone', end * 1.65, 7 * length, 1, 3.2, a, { strength: 0.94 })
  if (near && kind === 13) {
    for (let [n, c, m, t] of [
      ['bikeRubber', '#1c2022', 'rubber', 0.74],
      ['bikeTank', col, 'iron', 0.91],
      ['bikeFrame', steel, 'iron', 1.31],
    ])
      add(n, x, y, z, c, m, t * end, length, height, 1, a, { ...ex, rx: 0.12 })
    return
  }
  if (near && kind >= 14) {
    for (let [n, c, m, t] of [
      ['tractorTires', dark, 'rubber', 0.91],
      ['tractorHubs', '#d2a22b', 'iron', 1.18],
      ['tractorCab', '#486375', 'glass', 0.61],
      ['tractorBody', kind === 14 ? '#4c763e' : '#c78426', 'iron', 1.61],
    ])
      add(n, x, y, z, c, m, t * end, length, height, 1, a, ex)
    if (kind === 15) add('bucket', x, y, z, '#c48632', 'iron', end * 1.32, length, height, 1, a, ex)
    return
  }
  if (!near) {
    add('box', x, y + 0.64, z, col, 'iron', end, 4.49 * length, 0.84, 1.9, a, ex)
    add('box', x, y + 1.21, z, '#384853', 'glass', end * 0.48, 2.8 * length, 0.59, 1.71, a, ex)
    return
  }
  piece('bodywork', col, 'iron', 1.39)
  piece('windscreen', '#32414c', 'glass', 0.37)
  piece('roofcap', col, 'iron', 0.69)
  piece('doors', col, 'iron', 0.82)
  piece('wheels', steel, 'iron', 1.52)
  piece('tires', '#1c2022', 'rubber', 0.86, { tire: true })
  piece('trim', '#c7cac9', 'iron', 0.74)
  piece('brake', '#a41d12', 'glass', 0.44)
  piece('seating', '#543e32', 'cloth', 0.56)
  piece('frame', dark, 'iron', 1.94)
  const detail = (u, v, w, l, h, d, c, t = 1) =>
    add(
      'box',
      x + u * Math.cos(a) + w * Math.sin(a),
      y + v,
      z - u * Math.sin(a) + w * Math.cos(a),
      c,
      'iron',
      t * end,
      l,
      h,
      d,
      a,
      ex,
    )
  if (body === 3) {
    const boxy = [5, 6, 7, 8, 9].includes(kind),
      L = kind === 8 ? 6 : kind === 9 ? 7.7 : 3.3
    if (boxy) {
      detail(-L / 2 + 0.01, 1.48, 0, L, 2.18, 2.16, col)
      detail(-L / 2, 1.39, 0, L * 1.01, 0.28, 2.21, kind === 5 ? '#ad3025' : white, 0.63)
      if (kind === 8)
        for (let i = 0; i < 6; i++) detail(-i - 0.45, 1.98, 0, 0.78, 0.64, 2.21, '#314858', 0.46)
      if (L > 4)
        for (let side of [-1, 1])
          add(
            'pole',
            x + (-L + 1) * Math.cos(a) + side * 0.9 * Math.sin(a),
            0.59,
            z - (-L + 1) * Math.sin(a) + side * 0.9 * Math.cos(a),
            dark,
            'rubber',
            end,
            0.86,
            0.35,
            0.86,
            a,
            { rx: PI / 2 },
          )
    } else for (let side of [-1, 1]) detail(-1.31, 1.24, side * 0.83, 2.45, 0.36, 0.151, col)
  }
  if ([4, 5, 7].includes(kind))
    for (let side of [-1, 1])
      detail(
        0.43,
        height * (body === 3 ? 2.28 : 1.57),
        side * 0.28,
        0.25,
        0.183,
        0.54,
        side === 1 ? '#b62b24' : '#376ab8',
        0.52,
      )
}
export function district(reg, L, make, s) {
  const { x, z, id, i, j, zone, low } = reg,
    add = make(x, z, 0, reg),
    r = random(id * 37 + 21),
    river = i === 3
  const urban = [
    'tower',
    'apartment',
    'store',
    'industrial',
    'mall',
    'library',
    'hotel',
    'hospital',
    'school',
    'garage',
    'dealer',
    'airport',
    'station',
  ].includes(zone)
  const box = (a, y, b, w, h, d, c, m = 'stone', end = 0, rot = 0, ext = {}) =>
    add('box', a, y, b, c, m, end, w, h, d, rot, ext)
  const roadLife = 180 / (s.road * s.erosion),
    road = '#43474a'
  if (!river) {
    if (zone === 'garage') {
      // Full-depth excavation and a drivable grade under the street-level deck.
      const wall = '#8d928e'
      for (let s of [-1, 1]) {
        box(s * 40, -1.75, 0, 16, 3.73, 95, wall)
        box(s * 18, -1.75, 30, 28, 3.73, 28, wall)
        box(s * 4.1, -1.75, 29, 0.2, 3.7, 26, pave)
        box(s * 18, -1.92, 16, 28, 3.84, 0.26, wall)
        for (let k = -2; k <= 2; k++) {
          box(k * 12, -1.76, s * 9 - 5, 0.68, 3.65, 0.63, '#c7bb98')
          box(k * 12, -1.61, s * 9 - 5, 0.695, 0.47, 0.65, '#dfaf51', 'paint', 68)
          box(k * 12, 0.01, s * 9 - 5, 4, 0.068, 0.32, '#ffedb9', 'light', 42)
        }
      }
      box(0, -1.75, -37, 64, 3.73, 22, wall)
      box(0, -3.69, -5, 64, 0.28, 42, '#787673')
      box(0, -1.83, 29, 8, 0.19, 26.35, '#888985', 'stone', 0, 0, { rx: -Math.atan(3.67 / 26), ramp: true })
      box(0, 0.022, 44.75, 9, 0.18, 5.5, wall)
      for (let k = -8; k <= 8; k++) {
        box(k * 3.6, -3.54, -16, 0.087, 0.021, 6.3, white, 'paint', 92)
        if (k % 3 && hash(id + k) < s.cars)
          car(add, (k + 8) % 13, k * 3.6 + 1.8, -16, 1, id + 391 + k, L >= 2, true, -3.53)
      }
      box(0, -3.52, -5, 63, 0.085, 41, '#354953', 'water', 0, 0, { basement: true })
    } else {
      box(0, -0.4, 0, 112, 0.74, 112, '#665f4c', 'soil')
      box(0, 0.028, 0, 95, 0.16, 95, urban ? '#88867c' : green, urban ? 'stone' : 'soil')
    }
    for (let side of [-1, 1]) {
      box(0, 0.093, side * 45.46, 95, 0.084, 4.1, pave)
      box(side * 45.46, 0.093, 0, 4.1, 0.084, 86.88, pave)
    }
  } else {
    box(0, -6, 0, 112, 1, 112, '#635a46', 'soil')
    for (let side of [-1, 1]) {
      box(42 * side, -2.48, 0, 13, 5.13, 112, green, 'soil')
      box(34 * side, -2.04, 0, 8, 3.4, 112, sand, 'soil', 0, 0, { rz: side * 0.36 })
    }
    box(0, -1.05, 0, 71, 0.18, 112, '#325461', 'water', 0, 0, { river: true })
  }
  const cross = !river || j % 3 === 0
  for (let dir of [0, 1]) {
    if (!dir && !cross) continue
    const rot = dir ? PI / 2 : 0,
      axis = make(x - (dir ? 56 : 0), z - (dir ? 0 : 56), rot, reg)
    if (!river || dir) axis('box', 0, -0.082, 0, road, 'asphalt', 0, 112, 0.156, 17.02, 0, { road: true })
    if (!dir && river) {
      for (let a = -3; a <= 3; a++) {
        const end = (189 + hash(a + id) * 327) / (s.weakness * s.corrosion)
        axis('girder', a * 16, 0.02, 0, dark, 'iron', end, 1, 1, 1, 0, { sink: 3.2 })
        axis('barrier', a * 16, 0.02, 0, '#adb5ac', 'iron', end * 0.67, 1, 1, 1, 0, { sink: 3.2 })
      }
      for (let side of [-1, 1]) axis('pylon', side * 32, 0, 0, '#a9583b', 'iron', 480 / s.corrosion)
      axis('cable', 0, 0, 0, '#af795b', 'iron', 252 / s.corrosion)
    }
    if (!L) continue
    for (let side of [-1, 1]) {
      axis('box', 0, 0.048, side * 0.129, '#d9a84b', 'paint', 24 / s.road, 94, 0.012, 0.102, 0, {
        mark: true,
      })
      axis('box', 0, 0.045, side * 6.24, '#c2c1b1', 'paint', 29 / s.road, 94, 0.011, 0.093, 0, {
        mark: true,
      })
      if (L >= 2)
        for (let a = -4; a <= 4; a++)
          axis('box', a * 10, 0.049, side * 3.23, white, 'paint', 21 / s.road, 3.86, 0.01, 0.115, 0, {
            mark: true,
          })
      if (L >= 2)
        for (let a = -7; a <= 7; a++)
          axis('box', side * 44.95, 0.048, a * 1.03, white, 'paint', 23 / s.road, 3.71, 0.012, 0.48, 0, {
            mark: true,
          })
      if (L >= 2)
        for (let a = -9; a <= 9; a++)
          axis('box', a * 4.7, 0.142, side * 10.58, '#75746e', 'stone', 120, 0.026, 0.012, 4)
      if (L >= 2) {
        axis('grate', -28, 0.044, side * 8.14, dark, 'iron', roadLife)
        axis('disc', 8, 0.042, side * 1.49, dark, 'iron', roadLife, 0.87, 0.021, 0.87)
      }
      if (s.service > 0.15 && (!river || dir)) {
        const lamps = L >= 2 ? Math.max(1, Math.round(3 * s.service)) : 1
        for (let k = 0; k < lamps; k++) {
          let a = ((k + 0.5) * 92) / lamps - 46
          axis(
            'lamp',
            a,
            0.13,
            side * 9.21,
            dark,
            'iron',
            85 + hash(k + id + side * 91) * 77,
            1,
            1,
            1,
            side > 0 ? PI : 0,
          )
          axis(
            'lantern',
            a,
            0.13,
            side * 9.21,
            '#ffe9b4',
            'light',
            79 + hash(id + k) * 42,
            1,
            1,
            1,
            side > 0 ? PI : 0,
          )
        }
        if (L >= 2) {
          axis(
            'signal',
            side * 46.2,
            0.123,
            side * 9.15,
            dark,
            'iron',
            86,
            1,
            1,
            1,
            side < 0 ? PI / 2 : -PI / 2,
          )
          axis(
            'lens',
            side * 46.2,
            6.06,
            side * 9.15,
            dir ? '#43ee93' : '#ff3112',
            'light',
            75,
            1,
            1,
            1,
            side < 0 ? PI / 2 : -PI / 2,
          )
          axis(
            'bench',
            side * 20,
            0.138,
            side * 10.4,
            woodColor(id + dir),
            'wood',
            44,
            1,
            1,
            1,
            side > 0 ? PI : 0,
          )
        }
      }
      if (!river && s.cars > 0) {
        for (let k = -2; k <= 2; k++) {
          let v = id + dir * 57 + side * 137 + k * 15
          if (hash(v) * 1.55 > s.cars) continue
          car(
            axis,
            Math.floor(hash(v + 785) * fleet.length),
            k * 15 + hash(v + 67) * 3,
            side * 7.28,
            side < 0 ? 2 : 0,
            v,
            L >= 2,
            false,
            0.026,
          )
        }
      }
    }
    for (let k = 0; k < (L === 1 ? 5 : 17); k++) {
      let a = r() * 108 - 54,
        b = r() * 16 - 8,
        life = (12 + 51 * r()) / (s.road * s.dispersal)
      axis('meadow', a, 0.059, b, '#767d35', 'leaf', 0, 1 + r(), 1 + r(), 1, 0, {
        grow: 'grass',
        start: life * 0.42,
      })
      axis('rock', a, 0.021, b, '#554b37', 'soil', 0, 1.7, 0.23, 1, 0, { grow: 'root', start: life })
      if (L >= 2) {
        for (let t = 0; t < 4; t++)
          axis(
            'box',
            a + 0.48 * t,
            0.058,
            b + Math.sin(t) * 0.29,
            '#252827',
            'asphalt',
            0,
            0.67,
            0.015,
            0.065,
            r() - 0.46,
            { grow: 'root', start: life * 0.17 },
          )
        axis('disc', a, 0.065, b, '#667272', 'water', 0, 2.3, 0.017, 1.7, 0, {
          grow: 'pool',
          start: life * 0.6,
        })
      }
    }
  }
  if (low > 0.05 && L)
    for (let k = 0; k < 6; k++)
      add(
        'disc',
        r() * 84 - 42,
        0.17,
        r() * 84 - 42,
        '#607678',
        'water',
        0,
        r() * 14 + 5,
        0.035,
        r() * 9 + 5,
        0,
        { grow: 'pool', start: 11 + r() * 45 },
      )
  if (zone === 'house' && reg.l && L >= 1) {
    box(10, 0.147, 6, 4.8, 0.039, 15, '#b2a998', 'stone', 337)
    if (s.cars > 0.02) car(add, 5, 10, 5, 1, id + 287, L > 1, false, 0.18)
  }
  if (zone === 'baseball' || zone === 'football') {
    const baseball = zone === 'baseball',
      end = 211 / s.weakness
    box(0, 0.14, 0, 67, 0.026, 83, '#537332', 'soil')
    if (baseball) {
      add('disc', 0, 0.16, -3, '#bd9566', 'soil', end, 61, 0.048, 57, 0, { mark: true })
      box(0, 0.19, -2, 25, 0.03, 25, green, 'soil', end, PI / 4, { mark: true })
      for (let k = 0; k < 4; k++)
        box(
          19 * Math.sin((k * PI) / 2),
          0.23,
          -2 + 19 * Math.cos((k * PI) / 2),
          0.91,
          0.09,
          0.91,
          white,
          'paint',
          29,
          PI / 4,
        )
      for (let s of [-1, 1]) box(s * 15, 0.207, 3, 0.23, 0.03, 43, white, 'paint', 21, (-s * PI) / 4)
      add('disc', 0, 0.26, -2, sand, 'soil', end, 5, 0.37, 5)
      for (let s of [-1, 1]) add('dugout', s * 22, 0.19, 11, '#334b51', 'iron', 91, 1, 1, 1, (-s * PI) / 4)
    } else {
      for (let k = -7; k <= 7; k++)
        box(0, 0.19, k * 5, 51, 0.02, 0.17, white, 'paint', 37, 0, { mark: true })
      for (let s of [-1, 1]) {
        box(s * 25, 0.19, 0, 0.17, 0.02, 71, white, 'paint', 37, 0, { mark: true })
        box(0, 2, s * 34, 0.15, 4, 0.15, white, 'iron', 89)
        box(0, 4, s * 34, 7, 0.17, 0.16, white, 'iron', 87)
        for (let t of [-1, 1]) box(t * 3.5, 6, s * 34, 0.17, 4, 0.15, '#e7ad27', 'iron', 74)
      }
    }
    for (let side of [-1, 1])
      for (let k = -3; k <= 3; k++) {
        const end = 138 + hash(id + side * 73 + k) * 151
        for (let name of ['terrace', 'seats']) {
          if (name === 'seats' && L < 2) continue
          add(
            name,
            side * 40,
            0.18,
            k * 10,
            name === 'seats' ? '#3c6178' : pave,
            name === 'seats' ? 'paint' : 'stone',
            name === 'seats' ? end * 0.4 : end,
            1,
            1,
            1,
            (-side * PI) / 2,
          )
          if (Math.abs(k) < 3 || !baseball)
            add(
              name,
              k * 10,
              0.18,
              side * 40,
              name === 'seats' ? '#a04431' : pave,
              name === 'seats' ? 'paint' : 'stone',
              name === 'seats' ? end * 0.48 : end,
              1,
              1,
              1,
              side > 0 ? PI : 0,
            )
        }
      }
    box(0, 12, -38, 22, 10, 1.16, dark, 'iron', 93)
    add('board', 0, 12, -37.39, white, 'paint', 85, 21, 8.5, 1, 0, { signIndex: baseball ? 0 : 1 })
    for (let s of [-1, 1]) {
      box(s * 8, 4, -38, 1, 8, 1, steel, 'iron', 144)
      for (let j of [-1, 1])
        add(
          'flood',
          s * 32,
          0.21,
          j * 31,
          steel,
          'iron',
          92 + hash(id + j + s) * 70,
          1,
          1,
          1,
          j < 0 ? 0 : PI,
        )
    }
  }
  if (zone === 'pool') {
    box(0, 0.28, 6, 55, 0.331, 28, white)
    box(0, 0.45, 6, 51, 0.11, 25, '#288a9c', 'water')
    for (let i = -3; i <= 3; i++) box(0, 0.56, 6 + i * 3, 50, 0.08, 0.14, white, 'rubber', 25)
  }
  if (zone === 'highway') {
    for (let t = -4; t <= 4; t++) {
      const h = 6.4 * Math.cos(t * 0.31)
      add('girder', t * 12, h, 0, pave, 'stone', 248 + t * 7, 0.81, 1, 1, 0, {
        rz: -0.205 * Math.sin(t * 0.31),
      })
      box(t * 12, h * 0.5 - 1, 0, 2, h, 6, pave)
    }
  }
  if (zone === 'station' || zone === 'industrial') {
    for (let a = -3; a <= 3; a++)
      for (let b of [33, 38])
        for (let n of ['track', 'ties'])
          add(
            n,
            a * 16,
            0.16,
            b,
            n === 'track' ? steel : woodColor(id),
            n === 'track' ? 'iron' : 'wood',
            n === 'track' ? 194 : 56,
          )
    if (zone === 'industrial' && L > 1 && s.cars > 0.2) {
      car(add, 60, 19, -32, 1, id, true)
      car(add, 56, 28, -32, 1, id, true)
    }
    if (zone === 'industrial')
      for (let a of [-17, -3, 11]) add('tank', 32, 0.15, a, '#b3b5ac', 'iron', 125 + r() * 66)
    add('transformer', -34, 0.11, 29, steel, 'iron', 140)
  }
  if (zone === 'airport') {
    box(0, 0.16, 27, 94, 0.024, 19, dark, 'asphalt')
    for (let a = -4; a <= 4; a++) box(10 * a, 0.192, 27, 4, 0.012, 0.38, white, 'paint', 33)
    add('pole', 31, 13, -30, pave, 'stone', 177, 5, 26, 5)
    add('disc', 31, 26, -30, '#546e7e', 'glass', 65, 13, 4.7, 13)
    add('disc', 31, 28.5, -30, steel, 'iron', 114, 14, 0.69, 14)
  }
  if (zone === 'park') {
    for (let dir of [-1, 1]) box(0, 0.132, 0, 3.4, 0.04, 113, '#ad9e81', 'soil', 157, 0.71 * dir)
    add('disc', 0, 0.21, 0, pave, 'stone', 433, 18, 0.42, 18)
    add('disc', 0, 0.43, 0, '#40696b', 'water', 132, 16, 0.06, 16)
    add('pole', 0, 2.45, 0, '#856744', 'iron', 350, 1.83, 4.86, 1.83)
    for (let k = 0; k < 10; k++)
      add(
        'bench',
        Math.sin(k * 0.628) * 14,
        0.168,
        Math.cos(k * 0.628) * 14,
        woodColor(k),
        'wood',
        38 + r() * 27,
        1,
        1,
        1,
        k * 0.628 + PI,
      )
  }
  if (['dealer', 'hospital', 'garage', 'industrial', 'school'].includes(zone) && L) {
    for (let k = -4; k <= 4; k++)
      if (s.cars > hash(id + k) * 0.84)
        car(
          add,
          zone === 'hospital'
            ? 20
            : zone === 'school'
              ? 32
              : zone === 'industrial'
                ? 36
                : Math.floor(hash(id + k * 7) * 16),
          k * 6.4,
          zone === 'garage' ? 7 : 26,
          1,
          id + k,
          L >= 2,
          zone === 'garage',
          zone === 'garage' ? 0.42 : 0.126,
        )
  }
  if (zone === 'house' && L)
    for (let a of [-35, 0, 35]) add('utilityPole', a, 0.14, -43, dark, 'wood', 85 + r() * 30)
  if (L >= 2 && !river)
    for (let a = 0; a < Math.floor(98 * s.trees); a++) {
      const p = r() * 90 - 45,
        q = r() * 90 - 45
      if (reg.items.some((o) => Math.abs(p + x - o.x) < o.w * 0.55 && Math.abs(q + z - o.z) < o.d * 0.55))
        continue
      add('meadow', p, 0.146, q, woodColor(a, true), 'leaf', 0, 1.62, 1.6, 1.42, 0, {
        grow: 'grass',
        start: urban ? 4 + 9 * r() : 0.11,
      })
    }
}
const woodColor = (id, grass) =>
  grass
    ? ['#727a36', '#91a34e', '#92904c'][Math.abs(id) % 3]
    : ['#7a5943', '#936040', '#805845'][Math.abs(id) % 3]
