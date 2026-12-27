import { hash, random, clamp, schedule, environment, supply } from './history.js'
export const S = 112,
  PI = Math.PI,
  T = PI * 2
// The central avenue follows X=0. The river follows X=392.
const sites = [
  ['Crown Financial', 0, -2, 'tower'],
  ['Terrace apartments', 1, -1, 'apartment'],
  ['Juniper Lane', -3, 3, 'house'],
  ['Westgate Galleria', -3, 1, 'mall'],
  ['Harbor ballpark', -2, 0, 'baseball'],
  ['Memorial field', -2, -1, 'football'],
  ['Mercy Hospital', 1, 1, 'hospital'],
  ['Cedar Elementary', -4, 2, 'school'],
  ['North High', -3, -3, 'school'],
  ['Foundry No. 9', 2, -3, 'industrial'],
  ['Union Station', 1, -4, 'station'],
  ['Regional airfield', 4, -4, 'airport'],
  ['East interchange', 4, 1, 'highway'],
  ['Alder suspension bridge', 3, 0, 'bridge'],
  ['Grand Hotel', -1, -1, 'hotel'],
  ['Canal parking', 2, 0, 'garage'],
  ['Central Library', 0, 1, 'library'],
  ['Lido pools', -3, 0, 'pool'],
  ['Sycamore Park', -1, 1, 'park'],
  ['Meridian Motors', 0, 2, 'dealer'],
]
export const landmarks = sites.map(([name, i, j, kind], index) => ({
  name,
  i,
  j,
  kind,
  index,
  x: (i + 0.5) * S,
  z: (j + 0.5) * S,
}))
export const HOME = { x: -280, z: 392 }
export const homeView = {
  name: 'Juniper living room',
  position: [-280.5, 2.22, 389.32],
  target: [-283.5, 1.86, 396],
}
export const startView = { name: 'Grand Avenue', position: [-3, 28.5, 250], target: [3, 16, -85] }
export const streetView = { name: 'Market crossing', position: [-2, 1.78, 133], target: [2, 6, -12] }
export const macroView = {
  name: 'Porch detail',
  position: [-282.22, 1.81, 399.1],
  target: [-283.96, 2, 397],
}
export function vista(l) {
  const { name, x, z, kind: k } = l
  if (k === 'house') return { name, position: [x + 10, 3.6, z + 20], target: [x, 2.9, z] }
  if (k === 'bridge') return { name, position: [x + 72, 25, z + 3], target: [x, 13, z - 56] }
  const high = k === 'tower' || k === 'hotel' || k === 'apartment'
  return {
    name,
    position: [
      x + (high ? 68 : 37),
      high ? 64 : ['baseball', 'football', 'pool', 'park', 'highway', 'airport'].includes(k) ? 39 : 15,
      z + (high ? 82 : 54),
    ],
    target: [x, high ? 42 : 4, z],
  }
}
export const views = [startView, streetView, homeView, macroView, ...landmarks.map(vista)]
const families = {
  house: [30, 12, 10, 1, 2],
  apartment: [20, 22, 19, 3, 9],
  store: [25, 18, 17, 1, 4],
  tower: [20, 23, 21, 11, 36],
  industrial: [20, 25, 20, 1, 3],
  civic: [15, 23, 21, 1, 5],
  recreation: [10, 20, 17, 1, 3],
  transport: [10, 24, 18, 1, 3],
}
// Individual plans vary in span, roof treatment, number of storeys, articulation and orientation.
export const plans = Object.entries(families).flatMap(([type, [n, w, d, m, M]]) =>
  Array.from({ length: n }, (_, i) => ({
    type,
    id: type + '-' + (i + 1),
    w: w * (0.86 + 0.08 * (i % 5)),
    d: d * (0.86 + 0.11 * (Math.floor(i / 3) % 4)),
    floors: m + ((i * 7 + Math.floor(i / 3)) % (M - m + 1)),
    facade: (i * 3 + Math.floor(i / 5)) % 5,
    cap: Math.floor(i / 2) % 4,
    wing: i % 3,
    layout: i % 4,
  })),
)
const byType = Object.fromEntries(
  Object.keys(families).map((type) => [type, plans.filter((p) => p.type === type)]),
)
const palette = [
  '#c1b4a4',
  '#dbc8ae',
  '#807970',
  '#d1c9be',
  '#a8aca9',
  '#898582',
  '#aaa09a',
  '#b8a183',
  '#e0d9cd',
  '#9f6751',
  '#6d747d',
]
const housing = [
  '#c7c8b6',
  '#c0ac8f',
  '#7f9594',
  '#dedcca',
  '#8d9da0',
  '#c2b6a7',
  '#b9b69e',
  '#e2c9b1',
  '#ac7961',
]
export function createMap(s) {
  const env = environment(s),
    regions = [],
    buildings = [],
    places = new Map(),
    counts = {}
  // Use each design once before repeating, in a stable seed-dependent permutation.
  const sequence = Object.fromEntries(
    Object.entries(byType).map(([type, items]) => [
      type,
      [...items].sort(
        (a, b) => hash(s.seed + items.indexOf(a) * 137) - hash(s.seed + items.indexOf(b) * 137),
      ),
    ]),
  )
  for (let i = -s.size; i < s.size; i++)
    for (let j = -s.size; j < s.size; j++) {
      const x = (i + 0.5) * S,
        z = (j + 0.5) * S,
        id = s.seed * 6389 + (i + 18) * 91007 + (j + 18) * 157,
        r = random(id)
      const l = landmarks.find((l) => l.i === i && l.j === j),
        dist = Math.hypot(i + 0.5, j + 0.94)
      let zone =
        i === 3
          ? 'river'
          : i >= 2 && j <= -2
            ? 'industrial'
            : dist < 1.84 * s.zoning
              ? 'tower'
              : dist < 3.12 * s.zoning
                ? 'apartment'
                : dist < 4.15 * s.zoning
                  ? 'store'
                  : 'house'
      if (j === 1 && i === -1) zone = 'park'
      if (!l && dist > 4 && r() < 0.13) zone = 'park'
      if (!l && dist > 6 && r() < 0.19) zone = 'forest'
      const reg = {
        i,
        j,
        x,
        z,
        id,
        l,
        zone: l?.kind || zone,
        items: [],
        power: supply(x, z, s),
        low: clamp(1 - Math.abs(x - 392) / 325),
        trees: [],
      }
      const add = (type, a, b, turn, opts = {}) => {
        const choices = sequence[type],
          roll = r()
        const order = counts[type] || 0
        const plan = l ? choices[Math.floor(roll * choices.length)] : choices[order % choices.length]
        if (!l) counts[type] = order + 1
        const n = id + reg.items.length * 997,
          paint = type === 'house' ? housing : palette
        const obj = {
          ...plan,
          x: x + a,
          z: z + b,
          angle: (turn * PI) / 2,
          seed: n,
          name: l?.name || plan.id,
          tag: l?.kind || type,
          color: paint[Math.floor(r() * paint.length)],
          ...opts,
        }
        obj.h = schedule(n, type, obj.floors, s, env, reg.low)
        obj.power = reg.power * (obj.tag === 'hospital' ? 4.75 : 1)
        obj.height = obj.floors * 3.6 + (type === 'house' ? 2.7 : 0)
        reg.items.push(obj)
        buildings.push(obj)
        if (l && !places.has(l.name)) places.set(l.name, obj)
        return obj
      }
      if (l && i !== 3) {
        switch (l.kind) {
          case 'house':
            add('house', 0, 0, 0, { w: 12, d: 10, floors: 1, facade: 2, color: '#ded6be' })
            for (let a of [-29, 0, 29])
              for (let b of [-31, 0, 31])
                if (a || b) add('house', a, b, b < 0 ? 2 : 0, { floors: a ? 2 : 1 })
            break
          case 'apartment':
            add('apartment', 0, 0, 0, { floors: 19, w: 33, d: 27, facade: 3 })
            break
          case 'tower':
            add('tower', 0, 0, 0, { floors: 39, w: 40, d: 35, facade: 0, cap: 3 })
            break
          case 'hotel':
            add('tower', 0, 0, 0, { floors: 23, w: 36, d: 28, facade: 4, cap: 2 })
            break
          case 'mall':
            add('store', 0, -8, 0, { floors: 2, w: 75, d: 49, facade: 2 })
            break
          case 'library':
            add('civic', 2, -6, 0, { floors: 3, w: 47, d: 37, facade: 2, color: '#dac6a2' })
            break
          case 'hospital':
            add('civic', 0, -6, 0, { floors: 9, w: 38, d: 32, facade: 1, color: '#e2dfcf' })
            for (let a of [-28, 28]) add('civic', a, 4, 0, { floors: 4, w: 17, d: 29, facade: 1 })
            break
          case 'school':
            add('civic', 0, -14, 0, { floors: j < 0 ? 3 : 2, w: 61, d: 29, facade: 2, color: '#ae6248' })
            break
          case 'industrial':
            add('industrial', -9, -5, 0, { floors: 3, w: 47, d: 42 })
            break
          case 'airport':
          case 'station':
            add('transport', 0, -14, 0, { floors: 2, w: 74, d: 31, facade: 0 })
            break
          case 'garage':
            add('transport', 0, -5, 0, { floors: 4, w: 64, d: 42, facade: 3 })
            break
          case 'dealer':
            add('store', 0, -11, 0, { floors: 1, w: 51, d: 30, facade: 1 })
            break
          case 'pool':
            add('recreation', 0, -29, 0, { floors: 1, w: 48, d: 12 })
            break
        }
      } else if (!['river', 'park', 'forest'].includes(zone)) {
        const count = zone === 'house' ? 3 : zone === 'store' ? 3 : 2
        for (let a = 0; a < count; a++)
          for (let b = 0; b < count; b++) {
            if (r() > s.density * 0.94 && a + b !== 0) continue
            const off = count === 3 ? 29.8 : 20
            let k = zone
            if (zone === 'tower' && r() < 0.21) k = 'apartment'
            if (k === 'apartment' && j > 0 && r() < 0.43) k = 'store'
            if (k === 'store' && r() < 0.14) k = r() < 0.55 ? 'recreation' : 'civic'
            else if (zone === 'store' && k === 'store' && hash(id * 17 + a * 97 + b * 13) < 0.105)
              k = 'civic'
            if (k === 'industrial' && r() < 0.23) k = 'transport'
            const o = add(
              k,
              (a - (count - 1) / 2) * off,
              (b - (count - 1) / 2) * off,
              b === 0 ? 2 : b === count - 1 ? 0 : a === 0 ? -1 : 1,
            )
            o.w = Math.min(o.w, off - 4 + (count === 2 ? 17 : 0))
            o.d = Math.min(o.d, off - 6 + (count === 2 ? 14 : 0))
          }
      }
      // Reserve sight lines and intact footprints before sowing.
      const rr = random(id + 981),
        forest = reg.zone === 'park' || reg.zone === 'forest',
        total = Math.floor((forest ? 65 : 23) * s.trees)
      for (let k = 0; k < total; k++) {
        const a = x + (rr() - 0.5) * 106,
          b = z + (rr() - 0.5) * 106
        if (i === 3 && Math.abs(a - x) < 33) continue
        if (reg.zone === 'park' && Math.hypot(a - x, b - z) < 10) continue
        const lot = reg.items.find(
          (o) =>
            Math.abs(a - o.x) < (Math.abs(Math.sin(o.angle)) > 0.5 ? o.d : o.w) * 0.5 + 1.35 &&
            Math.abs(b - o.z) < (Math.abs(Math.sin(o.angle)) > 0.5 ? o.w : o.d) * 0.5 + 1.35,
        )
        const original = !lot && (forest || (reg.zone === 'house' && k % 4 === 0) || (k < 2 && !l))
        const age = original
          ? -37 - rr() * 40
          : lot
            ? lot.h.truss + 9 + rr() * 35
            : (3 + rr() * 48) / s.dispersal
        reg.trees.push({
          x: a,
          z: b,
          age,
          seed: id + k * 311,
          h: (0.48 + rr() * 0.77) * (original ? 0.85 : 1.37),
          inside: !!lot,
        })
      }
      regions.push(reg)
    }
  return { regions, buildings, env, s, places }
}
