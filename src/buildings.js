import { random, hash } from './history.js'
import { PI } from './map.js'
const trim = '#e9e3d1',
  slate = '#43484b',
  iron = '#54616a',
  stone = '#aea99e',
  wood = '#945733',
  oak = '#66472f',
  glass = '#536d79'
const tones = ['#38424d', '#495465', '#7b4937', '#433d35'],
  colors = ['#694435', '#876552', '#3e5555', '#a77c56', '#737553']
export function architecture(o, level, make) {
  const { x, z, w, d, angle, seed, floors: n, facade: style, cap, type, color, h, tag } = o,
    r = random(seed + 74)
  const add = make(x, z, angle, o),
    height = n * 3.6,
    H = type === 'house',
    F = h.frame
  const side = style % 2 ? '#49565d' : '#bdb6a6'
  const sx = w / (H ? 12 : 24),
    sz = d / (H ? 10 : 20)
  const box = (a, y, b, l, k, m, c, mat, end, ext = {}) => add('box', a, y, b, c, mat, end, l, k, m, 0, ext)
  const face = (name, y, c, mat, t, ext = {}) => add(name, 0, y, 0, c, mat, t, sx, 1, sz, 0, ext)
  if (level > 0 && tag !== 'garage')
    add('sheet', 0, 0.16, 0, slate, 'stone', h.foundation, w * 1.64, 1, d * 1.66, 0, { strength: 0.94 })
  if (level === 0) {
    // Coarse geography is preserved when the detailed floors stream out.
    const segments = H ? 1 : Math.ceil(n / 6)
    for (let i = 0; i < segments; i++) {
      let y = i * 6 * 3.6,
        k = Math.min(height - y, 21.6)
      box(0, y + k / 2, 0, w, k, d, color, 'skyline', h.floors[Math.min(n - 1, i * 6 + 5)] || F, {
        stack: true,
      })
    }
    if (!H) {
      box(0, height, 0, w * 1.024, 0.68, d * 1.024, stone, 'stone', h.truss)
      box(0, height + 1, 0, w * 0.41, 1.83, d * 0.44, slate, 'iron', h.truss)
      if (n > 8 && cap > 0) box(0, height + 2.21, 0, w * 0.24, 2.8, d * 0.28, side, 'iron', h.truss)
    }
    if (H)
      for (let s of [-1, 1])
        add(
          'box',
          s * w * 0.27,
          height + 1.35,
          0,
          tones[cap],
          'wood',
          h.truss,
          w * 0.582,
          0.21,
          d * 1.1,
          0,
          { rz: -s * 0.38 },
        )
    if (!H && cap === 3) add('spire', 0, height, 0, iron, 'iron', h.truss)
    return
  }
  if (H) {
    face('foundation', 0.12, '#aaa190', 'stone', h.foundation)
    if (level >= 3) face('joists', 0.12, wood, 'wood', h.floors[0] * 1.18)
    for (let f = 0; f < n; f++) {
      const floor = 0.12 + f * 3.12,
        fy = floor + 0.515,
        life = h.floors[f]
      face('subfloor', floor, '#a7815c', 'wood', life, { walk: true })
      if (level === 1) {
        box(0, fy + 1.535, 0, w, 3.07, d, color, 'paint', life)
        for (let s of [-1, 1])
          for (let a of [-4, 4])
            add('glass', a * sx, fy, s * (d * 0.5 + 0.07), glass, 'glass', h.glass * 2, sx, 1, 1)
      } else {
        for (let side = 0; side < 4; side++) {
          const rot = (side * PI) / 2,
            count = side % 2 ? 2 : 3,
            scale = side % 2 ? 1.25 * sz : sx
          for (let i = 0; i < count; i++) {
            const a = (i - (count - 1) * 0.5) * 4 * scale,
              b = side % 2 ? w * 0.5 : d * 0.5
            const A = Math.cos(rot) * a + Math.sin(rot) * b,
              B = Math.cos(rot) * b - Math.sin(rot) * a
            const glassEnd = h.glass * (1 + r() * 4.9),
              end = Math.min(life, F * (0.73 + r() * 0.62)),
              panel = Math.min(end, h.shell * (0.65 + r() * 0.54))
            const wall = (name, c, m, t, ex = {}) => add(name, A, fy, B, c, m, t, scale, 1, 1, rot, ex)
            if (!f && side === 0 && i === 1) {
              wall('entry', color, 'paint', end, { barrier: 'entry' })
              wall('casing', trim, 'paint', panel)
              for (let name of ['door', 'handle'])
                add(
                  name,
                  0,
                  fy,
                  d / 2 + 0.046,
                  name === 'door' ? colors[style] : '#d19a46',
                  name === 'door' ? 'wood' : 'iron',
                  panel,
                  scale,
                  1,
                  1,
                  0,
                  { door: true },
                )
            } else {
              wall('clapboard', color, 'paint', panel, { cover: true })
              wall('sash', trim, 'paint', Math.min(end, glassEnd + 21))
              wall('glass', '#7eacbf', 'glass', glassEnd, { pane: true })
              if (level >= 3) {
                wall('studs', '#ab7e53', 'wood', end, { barrier: 'wall' })
                wall('insulation', '#d9b187', 'cloth', panel * 1.17, { cover: true })
                wall('sheathing', '#ac865b', 'wood', Math.min(end, panel * 1.34), { cover: true })
                wall('lining', '#e6dbc7', 'paint', Math.min(end, h.leak * 2.79), {
                  interior: true,
                  cover: true,
                })
                if (side % 2 === 0 && style !== 1) wall('shutters', colors[style], 'paint', panel * 0.76)
              }
              if (side !== 2 || level >= 3)
                add(
                  'ivy',
                  A + Math.sin(rot) * 0.33,
                  fy,
                  B + Math.cos(rot) * 0.33,
                  '#506427',
                  'leaf',
                  end,
                  scale * 0.74,
                  0.48 + r() * 0.36,
                  1,
                  rot,
                  { start: 5 + r() * 22, grow: 'vine' },
                )
            }
          }
        }
      }
    }
    const y = 0.635 + 3.12 * n,
      dark = tones[cap],
      pitch = Math.atan2(2.57, w * 0.54)
    for (const s of [-1, 1]) {
      add('gable', 0, y, (s * d) / 2, color, 'paint', Math.min(F, h.shell), sx, 1, 1, s === 1 ? 0 : PI)
      add('gutter', s * 6.47 * sx, y + 0.02, 0, trim, 'iron', h.roof * 1.66, 1, 1, sz)
      add(
        'downpipe',
        s * 6.45 * sx,
        0.52,
        d * 0.483,
        trim,
        'iron',
        h.roof * 1.36,
        1,
        (y - 0.43) / 3.2,
        1,
        s === 1 ? 0 : PI,
      )
      for (let j = 0; j < 4; j++) {
        const end = Math.min(h.truss * 0.66, h.roof * (1 + hash(seed + s * 731 + j) * 1.39)),
          deck = Math.min(end * 1.64, h.truss * (0.76 + hash(seed + s * 782 + j) * 0.21))
        const panel = (name, off, c, mat, t, ex) =>
          add(
            name,
            s * w * 0.269,
            y + 1.365 + off,
            (j - 1.5) * 2.78 * sz,
            c,
            mat,
            t,
            Math.hypot(w * 0.54, 2.57) / 6.97,
            1,
            sz,
            0,
            { rz: -s * pitch, ...ex },
          )
        panel('deck', 0, '#947859', 'wood', deck, { cover: true })
        if (level >= 3)
          panel('membrane', 0.07, '#302f2e', 'rubber', Math.min(deck, end * 1.24), { cover: true })
        panel(level >= 3 ? 'shingles' : 'deck', 0.105, dark, 'stone', end, { cover: true })
      }
    }
    if (level >= 2)
      for (let i = 0; i <= 10; i++)
        add(
          'truss',
          0,
          y,
          (i - 5) * sz,
          wood,
          'wood',
          h.truss * (0.91 + hash(seed + i * 57) * 0.09),
          sx,
          1,
          1,
        )
    add('louver', 0, y + 1.09, d / 2 + 0.17, trim, 'paint', Math.min(F, h.shell))
    add('ridge', 0, y + 2.72, 0, dark, 'iron', Math.min(h.truss, h.roof * 1.42), 1, 1, sz)
    if (style !== 0)
      add('chimney', w * 0.32, 0.21, -d * 0.23, '#86533f', 'brick', F * 1.53, 1, (y + 3.11) / 3, 1)
    add('porch', 0, 0.12, d / 2 + 1.28, trim, 'wood', F * 0.74, sx, 1, 1, 0, { walk: true })
    if (level >= 2)
      for (let side of [-1, 1]) {
        for (let i = 0; i < 4; i++)
          add(
            'grove',
            side * (2.94 + i * 0.88),
            0.08,
            d * 0.5 + 1,
            '#495f2c',
            'leaf',
            0,
            0.176,
            0.155,
            0.199,
            i,
            { hedge: true },
          )
        for (let i = 0; i < 4; i++)
          box(side * 1.48, 0.26, d * 0.5 + 3.9 + i * 0.77, 0.65, 0.27, 0.54, '#848747', 'leaf', 35)
      }
    if (level >= 2) add('rail', 0, 0.12, d / 2 + 1.28, trim, 'wood', F * 0.54, sx, 1, 1)
    box(0, 0.13, d / 2 + 5.4, 1.7, 0.065, 6.28, '#b7afa0', 'stone', h.foundation)
    if (o.wing === 1 && level >= 2) {
      box(w * 0.5 + 2.25, 1.62, 0, 4.51, 3, 7.2, color, 'paint', h.shell)
      box(w * 0.5 + 2.25, 3.19, 0, 4.72, 0.23, 7.5, dark, 'wood', h.truss)
      box(w * 0.5 + 2.25, 1.39, 3.66, 3.9, 2.5, 0.1, '#d6cbb5', 'iron', h.shell * 0.7)
      box(w * 0.5 + 2.25, 0.135, 8.7, 4.3, 0.06, 10, '#afaaa1', 'stone', h.foundation)
    }
    if (level >= 3) {
      interior(o, add, 0.635, true)
      for (let j = 0; j < 4; j++)
        box(
          0,
          y - 0.139,
          (j - 1.5) * d * 0.25,
          w - 0.23,
          0.047,
          d * 0.249,
          '#e6e0d5',
          'paint',
          Math.min(h.truss, h.leak * (1.29 + hash(seed + j) * 0.71)),
          { interior: true, cover: true },
        )
    }
  } else {
    const classic = style === 2 || style === 4 || tag === 'library' || tag === 'school',
      industrial = type === 'industrial'
    const glassTint = ['#49748c', '#54727e', '#748284', '#537579', '#7a746c'][style]
    for (let f = 0; f < n; f++) {
      const floor = 0.12 + f * 3.6,
        t = h.floors[f],
        skin = Math.min(t, h.shell * (0.79 + r() * 0.91)),
        breakTime = Math.min(t, h.glass * (1 + r() * 8.54))
      const next = n > 10 && f > n * 0.74 && cap >= 2 ? 0.81 : 1
      const piece = (name, c, m, time, ex = {}) =>
        add(name, 0, floor, 0, c, m, time, sx * next, 1, sz * next, 0, ex)
      piece('slab', classic ? trim : side, 'stone', t, { walk: true, stack: true })
      piece('spine', slate, 'stone', t)
      piece('columns', classic ? trim : stone, 'stone', t)
      if (tag !== 'garage') {
        if (level >= 2 && f > 0 && f < (level === 3 ? 6 : 4)) {
          for (let face = 0; face < 4; face++)
            for (let bay = 0; bay < 4; bay++) {
              const a = face * PI * 0.5,
                span = face % 2 ? d : w,
                b = (face % 2 ? w : d) * 0.498
              const offs = span * (bay - 1.5) * 0.25
              add(
                'box',
                offs * Math.cos(a) + b * Math.sin(a),
                floor + 1.921,
                b * Math.cos(a) - offs * Math.sin(a),
                glassTint,
                'glass',
                Math.min(t, breakTime * (0.42 + hash(seed + f * 27 + bay * 5 + face) * 0.91)),
                span * 0.2498,
                3.25,
                0.062,
                a,
                { pane: level === 3 && f < 3 },
              )
            }
        } else if (f || level < 2)
          piece('strip', glassTint, 'glass', breakTime, { pane: level === 3 && f < 3 })
        else piece('lobby', glassTint, 'glass', breakTime, { pane: level === 3, barrier: 'lobby' })
        if (f === 0 && level >= 2) piece('shopfront', classic ? trim : side, 'iron', skin)
        else if (classic) piece('pilaster', color, 'brick', skin, { cover: true })
        if ((f || level < 2) && !classic && (style !== 0 || f % 4 === 0))
          piece('belt', color, 'paint', skin, { cover: true })
        if ((f || level < 2) && (level >= 2 || !classic)) {
          if (!classic || level === 3) piece('fins', style === 0 ? '#828d8f' : side, 'iron', skin * 0.97)
          if (classic && level >= 2) piece('sills', trim, 'stone', skin)
        }
      } else if (f > 0) piece('belt', stone, 'stone', t)
      if (style === 3 && level >= 2 && f > 0) piece('balconies', stone, 'iron', skin * 0.89)
      if (f === 0 && level >= 2 && tag !== 'garage') {
        piece('canopy', side, 'iron', skin * 0.81)
        for (let sign of [-1, 1])
          add('door', sign * 0.66 * sx, 0.41, d / 2 + 0.17, '#69412d', 'wood', skin * 0.72, sx, 1, 1, 0, {
            door: true,
            sign,
          })
        if (type === 'store' || tag === 'hotel')
          for (let sign of [-1, 1])
            add(
              'awning',
              sign * 7.51 * sx,
              2.9,
              d / 2 + 1,
              colors[style],
              'cloth',
              h.roof * 1.05,
              1.31 * sx,
              1,
              1,
            )
      }
    }
    const Y = height + 0.12,
      k = n > 10 && cap >= 2 ? 0.81 : 1
    add('cornice', 0, Y, 0, classic ? trim : stone, 'stone', h.truss, sx * k, 1, sz * k, 0, { cover: true })
    const signs = {
      library: 2,
      dealer: 3,
      mall: 4,
      hospital: 5,
      school: o.z > 0 ? 6 : 7,
      station: 8,
      airport: 9,
      hotel: 10,
      industrial: 11,
      store: 12 + (Math.abs(seed) % 3),
      garage: 15,
    }
    if (tag in signs && level >= 1) {
      const size = Math.min(w * 0.66, 20),
        high = tag === 'library' ? 6.93 : n === 1 ? 3.13 : 4.38
      add(
        'board',
        0,
        high,
        d / 2 + (tag === 'library' ? 3.8 : n === 1 ? 3.92 : 0.68),
        trim,
        'paint',
        Math.min(h.shell * 0.8, h.truss),
        size,
        size * 0.123,
        1,
        0,
        { signIndex: signs[tag] },
      )
    }
    if (industrial) {
      for (let i = -2; i < 2; i++)
        add('saw', (i + 0.5) * 6 * sx, Y + 0.65, 0, stone, 'iron', h.roof * (1 + r()), sx, 1, sz)
      add('stack', w * 0.37, 0, -d * 0.36, '#914e37', 'brick', F * 1.89)
      if (level >= 2)
        for (let i = -3; i <= 3; i++)
          add('lattice', 0, Y - 1.45, (d * i) / 7, iron, 'iron', h.truss * (0.89 + 0.21 * r()), sx, 1, 1)
    } else {
      box(0, Y + 1.37, 0, w * (cap === 0 ? 0.25 : 0.45), 2.72, d * 0.4, side, 'iron', h.truss)
      if (cap === 3 || n >= 25) add('spire', 0, Y + 2.5, 0, '#bdc7ca', 'iron', h.truss * 0.78)
      if (cap >= 2 || n >= 25) {
        box(0, Y + 3.68, 0, w * 0.28, 2.06, d * 0.24, slate, 'iron', h.truss * 0.94)
        for (let j = 0; j < 4; j++)
          box(
            0,
            Y + 4.97 + j * 0.54,
            0,
            w * (0.34 - 0.05 * j),
            0.44,
            d * (0.32 - 0.05 * j),
            side,
            'iron',
            h.truss * 0.91,
          )
      }
      if (n >= 7 && style !== 2)
        for (let side of [-1, 1])
          for (let f = 0; f < n; f += 4) {
            const width = n > 10 && f > n * 0.74 && cap >= 2 ? 0.81 : 1
            let span = Math.min(4, n - f)
            for (let sign of [-1, 1])
              box(
                sign * w * 0.479 * width,
                0.12 + f * 3.6 + span * 1.8,
                side * d * 0.501 * width,
                0.49,
                span * 3.6,
                0.58,
                trim,
                'stone',
                h.floors[f + span - 1],
              )
          }
      if (level >= 2)
        for (let sign of [-1, 1]) {
          add('hvac', sign * w * 0.29, Y + 0.63, 1, stone, 'iron', h.truss * 0.75)
          for (let j of [-1, 1])
            add('vent', sign * w * 0.29 + 0.91 * j, Y + 2.49, 1, slate, 'iron', h.truss * 0.73)
        }
    }
    if (tag === 'library') add('arcade', 0, 0.21, d / 2 + 3, trim, 'stone', F, 1.58, 1, 1)
    if (tag === 'hospital')
      for (let i of [-1, 1])
        box(
          0,
          Y - 2,
          d / 2 + 0.53,
          3 + i * 1.5,
          3 - i * 1.5,
          0.31,
          '#c3392c',
          'paint',
          Math.min(h.shell, h.truss),
        )
    if (level >= 2) {
      for (let j = -1; j <= 1; j++)
        for (let b of [-1, 1])
          add(
            'ivy',
            j * w * 0.33,
            0.19,
            b * (d / 2 + 0.36),
            '#586c29',
            'leaf',
            h.shell,
            1.2 + r(),
            Math.min(3.12, n * 0.55) * (0.55 + 0.45 * r()),
            1,
            0,
            { start: 8 + r() * 27, grow: 'vine' },
          )
      if (level === 3 && tag !== 'garage') interior(o, add, 0.42, false)
    }
  }
}
function interior(o, add, y, home) {
  const { h, seed, w, d, layout, tag } = o,
    r = random(seed * 7)
  function item(name, x, z, c, mat = 'wood', turn = 0, elev = 0, k = 1, life = 1) {
    const t = Math.min(h.leak + (21 + 31 * r()) * life, h.truss)
    add(name, x, y + elev, z, c, mat, t, k, k, k, (turn * PI) / 2, { interior: true })
  }
  function box(x, dy, z, a, b, c, col, mat = 'wood', barrier = false) {
    add('box', x, y + dy, z, col, mat, h.truss * (0.89 + 0.17 * r()), a, b, c, 0, {
      interior: true,
      barrier: barrier ? 'wall' : null,
    })
  }
  const desk = (x, z, pc) => {
    item('table', x, z, wood)
    item('chair', x, z - 0.98, oak)
    if (pc) item('screen', x, z, '#252929', 'rubber', 0, 0.79)
  }
  const shelf = (x, z) => {
    item('shelf', x, z, oak)
    for (let j = 0; j < 5; j++)
      for (let k of [-1, 1])
        item(
          'books',
          x + k * 0.36,
          z + 0.032,
          colors[Math.floor(r() * 5)],
          'cloth',
          0,
          0.115 + j * 0.42,
          0.92,
        )
  }
  if (home) {
    for (let [a, b, w, d] of [
      [-2.86, -0.41, 3.6, 1.78],
      [-2.91, 1.1, 2.22, 1.4],
      [2.67, 2.57, 3.2, 2.1],
    ])
      add('sheet', a, y + 0.048, b, slate, 'stone', h.leak + 55, w, 1, d, 0, { strength: 0.72 })
    box(1.41, 1.49, -1.48, 0.134, 3, -1.56 + d * 0.66, '#d2cab5', 'paint', true)
    box(w * 0.32, 1.49, 0.91, w * 0.27, 3, 0.136, '#d8cbb2', 'paint', true)
    box(-2.88, 0.016, 0.96, 3.96, 0.021, 2.74, '#934d39', 'cloth')
    for (let side of [-1, 1]) box(-2.88, 0.03, 0.96 + side * 1.23, 3.82, 0.004, 0.053, '#e0b784', 'cloth')
    box(-2.92, 2.766, 1.18, 0.03, 0.57, 0.03, iron, 'iron')
    item('shade', -2.92, 1.18, '#f9c781', 'light', 0, 0.65, 1.08)
    for (let j = 0; j < 3; j++) {
      box(-w / 2 + 0.14, 1.65, (j - 1) * 0.55, 0.05, 0.86, 0.43, oak)
      box(
        -w / 2 + 0.177,
        1.65,
        (j - 1) * 0.55,
        0.03,
        0.74,
        0.36,
        ['#638890', '#b8734a', '#a99267'][j],
        'cloth',
      )
    }
    for (let name of ['sofa', 'cushion'])
      item(name, -2.86, -0.41, name === 'sofa' ? '#4c6663' : '#9aa59a', 'cloth')
    item('coffee', -2.91, 1.1, oak)
    item('bowl', -2.55, 1.05, '#d3c6b6', 'stone', 0, 0.482)
    item('books', -3.24, 1.03, '#99745a', 'cloth', 0, 0.48, 0.47)
    item('lampstand', -4.32, -0.51, iron, 'iron')
    item('shade', -4.32, -0.51, '#ffcf92', 'light')
    shelf(-0.11, -d / 2 + 0.4)
    for (let [name, c, m] of [
      ['kitchen', wood, 'wood'],
      ['worktop', trim, 'stone'],
      ['tap', iron, 'iron'],
    ])
      item(name, -2.19, -d / 2 + 0.53, c, m)
    item('fridge', -4.62, -d / 2 + 0.55, stone, 'iron')
    item('bed', w * 0.304, -d / 2 + 1.52, oak)
    item('linen', w * 0.304, -d / 2 + 1.52, trim, 'cloth')
    item('duvet', w * 0.304, -d / 2 + 1.52, '#617e84', 'cloth')
    desk(w * 0.282, 2.57, false)
    item('chair', w * 0.282, 3.53, wood, 'wood', 2)
    item('vase', w * 0.282, 2.6, '#5a8483', 'stone', 0, 0.8)
    if (o.floors > 1) add('stair', 0.82, y, 0.22, wood, 'wood', h.truss, 1, 0.864, 1)
    for (let j = 0; j < 17; j++) box(0, 0.011, ((j - 8) * d) / 17, w - 0.4, 0.004, 0.013, '#594635')
  } else {
    for (let a of [-1, 1])
      for (let b of [-1, 1]) {
        const x = a * w * 0.276,
          z = b * d * 0.29
        if (tag === 'hospital' || tag === 'hotel') {
          item('bed', x, z, iron, 'iron')
          item('linen', x, z, trim, 'cloth')
          item('duvet', x, z, '#688789', 'cloth')
          item('screen', x + 1.25, z, slate, 'iron', 0, 0.97)
        } else if (tag === 'library' || tag === 'mall' || tag === 'store') {
          for (let j = -2; j <= 2; j++) shelf(x + j * 1.77, z)
        } else if (tag === 'industrial') {
          item('transformer', x, z, iron, 'iron')
          item('tank', x + 4, z, stone, 'iron', 0, 0.12, 0.43)
        } else
          for (let i = -1; i <= 1; i++) {
            desk(x + i * 3.2, z, tag !== 'school')
            if (tag === 'school') desk(x + i * 3.2, z + 2.66, false)
          }
      }
    box(0, 0.032, d * 0.29, 3.77, 0.041, 5.05, colors[layout], 'cloth')
    item('sofa', -3.2, d * 0.3, '#786050', 'cloth', 1)
    item('cushion', -3.2, d * 0.3, '#967962', 'cloth', 1)
  }
  for (let i = 0; i < 7; i++) {
    const x = (r() - 0.5) * w * 0.81,
      z = (r() - 0.5) * d * 0.81
    add('meadow', x, y + 0.05, z, '#777e32', 'leaf', 0, 0.67, 1.6, 0.61, 0, {
      grow: 'grass',
      start: h.leak + 13 * r(),
    })
    add('disc', x, y + 0.033, z, '#546863', 'water', 0, 1.7, 0.016, 0.94, 0, {
      grow: 'pool',
      start: h.leak + 4 * r(),
    })
    if (i < 3)
      add('ivy', x, y, z, '#647e31', 'leaf', h.truss, 0.44, 0.41, 0.5, 0, {
        grow: 'vine',
        start: h.leak + 9 * r(),
      })
  }
}
