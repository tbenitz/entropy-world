import * as T from 'three/webgpu'
import { random, hash } from './history.js'
const V = T.Vector3,
  TAU = Math.PI * 2
// The authored GLBs use a flat, non-skinned, indexed triangle subset. Keep their named parts
// and their original local pivots. Decode in parallel without any external URL or CDN.
export async function parts() {
  const lib = {
    board: new T.PlaneGeometry(1, 1),
    box: new T.BoxGeometry(),
    pole: new T.CylinderGeometry(0.5, 0.5, 1, 9),
    ball: new T.SphereGeometry(0.5, 10, 7),
    rock: new T.DodecahedronGeometry(0.5),
    disc: new T.CylinderGeometry(0.5, 0.5, 1, 28),
    sheet: new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
  }
  await Promise.all(
    Object.entries(__ASSETS__).map(async ([file, data]) => {
      const stream = new Blob([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))])
        .stream()
        .pipeThrough(new DecompressionStream('gzip'))
      const bytes = await new Response(stream).arrayBuffer(),
        length = new DataView(bytes).getUint32(12, true)
      const doc = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 20, length)))
      function read(i) {
        const a = doc.accessors[i],
          v = doc.bufferViews[a.bufferView],
          Type = { 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }[a.componentType],
          stride = a.type === 'VEC3' ? 3 : 1
        return new T.BufferAttribute(
          new Type(bytes, length + 28 + (v.byteOffset || 0) + (a.byteOffset || 0), a.count * stride),
          stride,
        )
      }
      for (const n of doc.nodes) {
        if (n.mesh === undefined) continue
        const p = doc.meshes[n.mesh].primitives[0],
          g = new T.BufferGeometry()
        g.setAttribute('position', read(p.attributes.POSITION))
        g.setAttribute('normal', read(p.attributes.NORMAL))
        g.setIndex(read(p.indices))
        if (n.matrix) g.applyMatrix4(new T.Matrix4().fromArray(n.matrix))
        else if (n.translation || n.rotation || n.scale)
          g.applyMatrix4(
            new T.Matrix4().compose(
              new V(...(n.translation || [0, 0, 0])),
              new T.Quaternion(...(n.rotation || [0, 0, 0, 1])),
              new V(...(n.scale || [1, 1, 1])),
            ),
          )
        lib[(file.startsWith('motor') ? file : '') + n.name] = g
      }
    }),
  )
  for (let i = 0; i < 3; i++) Object.assign(lib, tree(i))
  lib.meadow = grass()
  lib.ivy = vine()
  lib.grove = grove()
  lib.birds = birds()
  for (let [key, g] of Object.entries(lib)) {
    g.name = key
    g.computeBoundingBox()
    g.computeBoundingSphere()
  }
  return lib
}
function geometry() {
  const p = [],
    n = [],
    uv = [],
    idx = []
  const vert = (v, u, w, normal) => {
    p.push(...v)
    uv.push(u, w)
    n.push(...normal)
    return p.length / 3 - 1
  }
  function card(c, width, height, a, tilt = 0, up = new V(0, 1, 0), light = 0.72) {
    const dx = new V(Math.cos(a), 0, Math.sin(a)).multiplyScalar(width / 2)
    const dy = new V(
      -Math.sin(a) * Math.sin(tilt),
      Math.cos(tilt),
      Math.cos(a) * Math.sin(tilt),
    ).multiplyScalar(height / 2)
    const i = p.length / 3
    for (const [x, y] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      const v = c.clone().addScaledVector(dx, x).addScaledVector(dy, y)
      const N = up
        .clone()
        .multiplyScalar(light)
        .add(new V(x * Math.cos(a) * 0.53, 0.29 * y, x * Math.sin(a) * 0.53))
        .normalize()
      vert(v, (x + 1) / 2, (y + 1) / 2, N)
    }
    idx.push(i, i + 1, i + 2, i, i + 2, i + 3)
  }
  function stem(a, b, ra, rb, k = 5) {
    const d = b.clone().sub(a).normalize(),
      z = new V(Math.abs(d.x) < 0.9 ? 1 : 0, 0, 0.65).cross(d).normalize(),
      x = d.clone().cross(z),
      m = p.length / 3
    for (let i = 0; i < k; i++) {
      const t = (i * TAU) / k,
        N = x.clone().multiplyScalar(Math.cos(t)).addScaledVector(z, Math.sin(t))
      vert(a.clone().addScaledVector(N, ra), i / k, 0, N)
      vert(b.clone().addScaledVector(N, rb), i / k, 1, N)
      const j = m + i * 2,
        l = m + ((i + 1) % k) * 2
      idx.push(j, j + 1, l, l, j + 1, l + 1)
    }
  }
  function done() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
    g.setAttribute('normal', new T.Float32BufferAttribute(n, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    g.setIndex(idx)
    return g
  }
  return { vert, card, stem, done, idx }
}
function tree(id) {
  const b = geometry(),
    c = geometry(),
    d = geometry(),
    r = random(369 + id * 584)
  const kinds = [1.2, 0.91, 0.65],
    w = kinds[id]
  let prev = new V(0, -0.15, 0)
  for (let i = 0; i < 6; i++) {
    const next = new V(0.27 * r(), (i + 1) * 1.48, 0.33 * r())
    b.stem(prev, next, 0.31 - i * 0.043, 0.27 - i * 0.043, 7)
    prev = next
    b.stem(new V(0.1, 0.44, 0.1), new V(Math.cos(i) * 1.22, 0.02, Math.sin(i) * 1.22), 0.218, 0.039)
  }
  for (let i = 0; i < 20; i++) {
    const a = i * 2.412 + r() * 0.6,
      h = 2.8 + i * 0.31 + r() * 0.6
    const radius = (0.95 + 2.05 * Math.sin(((i + 2) / 23) * Math.PI)) * (0.8 + r() * 0.43) * w
    const start = new V(0.13, h, 0.16),
      knuckle = new V(Math.cos(a) * radius * 0.59, h + 0.75, Math.sin(a) * radius * 0.59)
    b.stem(start, knuckle, 0.102, 0.056)
    for (let j = -1; j <= 1; j += 2) {
      const t = a + j * 0.27,
        end = new V(Math.cos(t) * radius, h + 1.02 + r() * 0.95, Math.sin(t) * radius)
      b.stem(knuckle, end, 0.069, 0.02, 4)
      const normal = new V(Math.cos(t), 0.25 + (h - 5) * 0.25, Math.sin(t)).normalize()
      for (let k = 0; k < 2; k++)
        c.card(end, (2.65 + r()) * w, 2.59 + r(), t + 1.57 * k + r(), r() * 2.14 - 1.07, normal)
      if (j > 0 && i % 2 === 0) d.card(end, 4.8 * w, 4.63, t, r() - 0.5, normal)
    }
  }
  return { ['bark' + id]: b.done(), ['crown' + id]: c.done(), ['leaves' + id]: d.done() }
}
function grove() {
  const g = geometry(),
    r = random(92)
  for (let i = 0; i < 11; i++) {
    const a = i * 2.39,
      s = 2.8 * r(),
      c = new V(s * Math.sin(a), 5 + r() * 3, s * Math.cos(a))
    g.card(c, 6, 7, a, r() - 0.5)
  }
  return g.done()
}
function grass() {
  const b = geometry(),
    r = random(974)
  for (let i = 0; i < 85; i++) {
    const x = r() * 3 - 1.5,
      z = r() * 3 - 1.5,
      h = 0.13 + r() * 0.6,
      w = 0.013 + r() * 0.029
    const a = b.vert([x - w, 0, z], 0, 0, [0.4, 0.63, 0.3])
    b.vert([x + w, 0, z], 1, 0, [0.4, 0.63, 0.3])
    b.vert([x + 0.23 * r(), h, z + 0.1], 0.5, 1, [0.2, 1, 0.1])
    b.idx.push(a, a + 1, a + 2)
  }
  return b.done()
}
function vine() {
  const g = geometry(),
    r = random(512)
  for (let j = 0; j < 14; j++) {
    const h = (1 - j / 18) * (0.51 + r() * 0.49)
    for (let i = 0; i < 14; i++)
      g.card(
        new V(Math.sin(i * 0.65 + j) * 0.31 + (j - 7) * 0.254, (i / 13) * h * 8, 0.23 * r()),
        0.95,
        1.27,
        r() * 0.75 - 0.39,
        0.13,
      )
  }
  return g.done()
}
function birds() {
  const g = geometry(),
    r = random(246)
  for (let i = 0; i < 9; i++) {
    const x = r() * 13,
      y = r() * 3,
      z = r() * 6
    for (let k of [-1, 1]) {
      const n = g.vert([x, y, z], 0, 0, [0, 1, 0])
      g.vert([x, y, z + 0.24], 0, 1, [0, 1, 0])
      g.vert([x + k * 0.64, y + Math.sin(i * 3) * 0.35, z + 0.3], 1, 1, [0, 1, 0])
      g.idx.push(n, n + 1, n + 2)
    }
  }
  return g.done()
}
export function leafTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 512
  const ctx = c.getContext('2d'),
    r = random(70)
  for (let j = 0; j < 113; j++) {
    const a = r() * TAU,
      d = Math.sqrt(r()) * 198,
      x = 256 + Math.sin(a) * d,
      y = 256 + Math.cos(a) * d
    for (let i = 0; i < 24; i++) {
      let t = r() * TAU,
        s = r() * 45,
        u = 85 + Math.floor(r() * 141 + (0.5 - y / 512) * 55)
      ctx.fillStyle = 'rgb(' + u + ',' + u + ',' + u + ')'
      ctx.beginPath()
      ctx.ellipse(x + s * Math.cos(t), y + s * Math.sin(t), 1.5 + r() * 2.9, 3 + r() * 6, t, 0, TAU)
      ctx.fill()
    }
  }
  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.NoColorSpace
  return tex
}
// Tileable multiscale noise plus a warped Voronoi edge channel for flaking and cracks.
export function fieldTexture(size = 512) {
  const data = new Uint8Array(size * size * 4),
    s = random(361),
    lut = Float32Array.from({ length: 65536 }, s)
  function value(x, y, k) {
    const a = Math.floor(x),
      b = Math.floor(y),
      i = a & (k - 1),
      j = b & (k - 1),
      f = (a + 1) & (k - 1),
      g = (b + 1) & (k - 1)
    let u = x - a,
      v = y - b
    u *= u * (3 - 2 * u)
    v *= v * (3 - 2 * v)
    return (
      (lut[i + j * 256] * (1 - u) + lut[f + j * 256] * u) * (1 - v) +
      (lut[i + g * 256] * (1 - u) + lut[f + g * 256] * u) * v
    )
  }
  for (let i = 0; i < size * size; i++) {
    let u = (i % size) / size,
      v = Math.floor(i / size) / size,
      n = 0
    for (let j = 4, k = 0.49; j <= 256; j *= 2, k *= 0.55) n += k * value(u * j, v * j, j)
    const a = u * 8 + n * 0.76,
      b = v * 8 + n * 0.46
    let m = 5,
      l = 5
    for (let x = Math.floor(a) - 1; x <= Math.floor(a) + 1; x++)
      for (let y = Math.floor(b) - 1; y <= Math.floor(b) + 1; y++) {
        const p = (x & 7) + (y & 7) * 256,
          d = (a - x - lut[p]) ** 2 + (b - y - lut[p + 51]) ** 2
        if (d < m) {
          l = m
          m = d
        } else if (d < l) l = d
      }
    data[4 * i] = Math.min(255, n * 245)
    data[4 * i + 1] = s() * 255
    data[4 * i + 2] = Math.min(255, (l - m) * 1864)
    data[4 * i + 3] = 255
  }
  const t = new T.DataTexture(data, size, size)
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.minFilter = T.LinearMipmapLinearFilter
  t.magFilter = T.LinearFilter
  t.generateMipmaps = true
  t.needsUpdate = true
  return t
}

// Shop fascias and stadium scoreboards share a single mipmapped text atlas.
export function signs() {
  const c = document.createElement('canvas'),
    w = (c.width = 1024)
  c.height = 2048
  const ctx = c.getContext('2d')
  const names = [
    'A L D E R    •    F I E L D',
    'MEMORIAL   STADIUM',
    'ALDER    PUBLIC    LIBRARY',
    'M E R I D I A N    M O T O R S',
    'WESTGATE     GALLERIA',
    'ALDER   CITY   MEDICAL',
    'CEDAR    ELEMENTARY',
    'NORTH    HIGH',
    'U N I O N     S T A T I O N',
    'A L D E R    R E G I O N A L',
    'GRAND    HOTEL',
    'FOUNDRY    №   9',
    'HEARTH    BAKERY',
    'S U N D R Y',
    'MARKET  &  DELI',
    'CITY    PARKING    P1',
  ]
  const colors = [
    '#193138',
    '#5b2422',
    '#2a4439',
    '#1e303b',
    '#804233',
    '#204e5c',
    '#762e23',
    '#35424d',
    '#16282f',
    '#24515f',
    '#563f32',
    '#29332f',
    '#914629',
    '#37443b',
    '#373949',
    '#334f63',
  ]
  names.forEach((name, i) => {
    const y = 128 * i
    ctx.fillStyle = colors[i]
    ctx.fillRect(0, y, w, 128)
    ctx.fillStyle = '#f5e7cb'
    ctx.textAlign = 'center'
    ctx.fillRect(10, y + 6, w - 20, 2)
    ctx.fillRect(10, y + 119, w - 20, 2)
    ctx.font = i < 2 ? 'bold 39px Arial' : 'bold 60px Arial'
    ctx.fillText(name, 512, y + (i < 2 ? 53 : 87), 948)
    if (i < 2) {
      ctx.fillStyle = '#ffc968'
      ctx.font = 'bold 32px monospace'
      ctx.fillText('HOME   0        00:00       AWAY   0', 512, y + 99)
    }
  })
  const m = new T.CanvasTexture(c)
  m.colorSpace = T.SRGBColorSpace
  m.anisotropy = 2
  return m
}
