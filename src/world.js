import * as T from 'three/webgpu'
import { createMap, PI } from './map.js'
import { architecture } from './buildings.js'
import { district } from './district.js'
import { flags } from './sky.js'
import { hash, clamp, mix, ramp, impact, plantLife, random, integrity } from './history.js'

const V = T.Vector3,
  helper = new T.Object3D(),
  palette = new Map(),
  sphere = new T.Sphere(),
  frustum = new T.Frustum(),
  pv = new T.Matrix4()
const color = (c) => {
  if (!palette.has(c)) palette.set(c, new T.Color(c))
  return palette.get(c)
}
const materials = {
  stone: 185,
  brick: 150,
  paint: 34,
  wood: 63,
  asphalt: 54,
  iron: 61,
  glass: 37,
  rubber: 29,
  cloth: 21,
  skyline: 143,
  soil: 420,
}
const autumn = color('#b6712f'),
  winter = color('#564935')
const temp = new T.Color(),
  ray = new T.Raycaster()
export class World {
  constructor(scene, lib, vis, settings, initial) {
    this.scene = scene
    this.lib = lib
    this.vis = vis
    this.groups = new Map()
    this.walls = []
    this.doors = new Set()
    this.settings(settings, initial)
  }
  settings(s, initial = null) {
    Object.assign(this, initial || createMap(s))
    this.doors.clear()
    this.setBackdrop()
  }
  setBackdrop() {
    if (this.hills) {
      this.scene.remove(this.hills)
      this.hills.geometry.dispose()
      this.hills.material.dispose()
    }
    const p = [],
      c = [],
      idx = [],
      n = 900,
      rand = random(this.s.seed + 4229),
      size = this.s.size * 112
    for (let i = 0; i <= n; i++) {
      const a = (2 * PI * i) / n,
        b = rand()
      for (let k = 0; k < 6; k++) {
        const dist = size + 80 + k * 90 + rand() * 42,
          height =
            k === 0
              ? -21
              : k *
                0.49 *
                (23 +
                  Math.sin(a * 9) * 17 +
                  Math.cos(a * 15) * 13 +
                  Math.sin(a * 4) * 25 +
                  rand() * 6 +
                  b * 9)
        p.push(Math.cos(a) * dist, height, Math.sin(a) * dist)
        c.push(...new T.Color(k > 2 ? '#5d747c' : '#4c634c').multiplyScalar(0.57 + b * 0.6).toArray())
        if (k && i) {
          let j = i * 6 + k
          idx.push(j, j - 1, j - 6, j - 1, j - 7, j - 6)
        }
      }
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(c, 3))
    g.setIndex(idx)
    g.computeVertexNormals()
    this.hills = new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }))
    this.scene.add(this.hills)
  }
  makeList(obj, lvl, build) {
    if (obj.lod === lvl) return obj.list
    const list = []
    const make = (cx, cz, angle, owner) => {
      const a = Math.cos(angle),
        b = Math.sin(angle)
      return (geo, x, y, z, c, mat, end = 0, w = 1, h = 1, d = 1, rot = 0, extra = {}) => {
        const X = cx + x * a + z * b,
          Z = cz + z * a - x * b
        const j = ((X * 128 + Z * 197 + y * 1457) | 0) + geo.charCodeAt(0) * 111 + this.s.seed
        const item = {
          geo,
          x: X,
          y,
          z: Z,
          col: color(c),
          mat,
          end,
          w,
          h,
          d,
          a: angle + rot,
          j,
          owner,
          ...extra,
        }
        item.style =
          geo === 'board'
            ? 'board'
            : geo === 'sheet'
              ? 'contact'
              : item.pane
                ? 'pane'
                : geo === 'ivy' || geo === 'grove'
                  ? 'leaf'
                  : geo === 'meadow' || geo === 'birds'
                    ? 'grass'
                    : mat === 'water'
                      ? 'water'
                      : 'main'
        list.push(item)
      }
    }
    build(obj, lvl, make, this.s)
    obj.list = list
    obj.lod = lvl
    return list
  }
  group(geo, style) {
    const key = geo + '_' + style
    let g = this.groups.get(key)
    if (!g) {
      const template = this.lib[geo]
      if (!template) throw Error('Missing mesh ' + geo)
      g = { geo, style, template, items: [], count: 0, key }
      this.groups.set(key, g)
    }
    return g
  }
  instance(g, x, y, z, a, w, h, d, c, wear, mat, light, moist, obj, rx = 0, rz = 0) {
    const i = g.count++
    if (!g.mesh || i === g.mesh.instanceMatrix.count) {
      const prev = g.mesh,
        cap = prev ? i * 2 : 1001
      const geo = new T.BufferGeometry()
      geo.index = g.template.index
      for (let k in g.template.attributes) geo.setAttribute(k, g.template.attributes[k])
      const next = new T.InstancedMesh(geo, this.vis.mats[g.style], cap)
      next.frustumCulled = false
      next.name = g.key
      next.receiveShadow = g.style !== 'water'
      next.castShadow =
        !['grass', 'pane', 'water', 'contact'].includes(g.style) &&
        !['grove', 'leaves0', 'leaves1', 'leaves2'].includes(g.geo)
      next.instanceMatrix.setUsage(T.DynamicDrawUsage)
      if (prev) next.instanceMatrix.array.set(prev.instanceMatrix.array)
      for (let key of ['tint', 'surface']) {
        const att = new T.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(
          T.DynamicDrawUsage,
        )
        if (prev) att.array.set(prev.geometry.attributes[key].array)
        geo.setAttribute(key, att)
      }
      if (prev) {
        this.scene.remove(prev)
        prev.dispose()
        prev.geometry.dispose()
      }
      this.scene.add(next)
      g.mesh = next
    }
    helper.position.set(x, y, z)
    helper.rotation.set(rx, a, rz, 'YXZ')
    helper.scale.set(w, h, d)
    helper.updateMatrix()
    g.mesh.setMatrixAt(i, helper.matrix)
    const attr = g.mesh.geometry.attributes
    attr.tint.setXYZW(i, c.r, c.g, c.b, wear)
    attr.surface.setXYZW(i, flags[mat] ?? 0, light, moist, obj?.signIndex ?? 0)
    g.items[i] = obj
  }
  drawPart(it, y, sky, dist, L, opt) {
    const { j, mat, end, owner, geo } = it,
      life = owner.h,
      wet = life?.moisture ?? this.env.wet
    let { x, z, w, h, d, a, rx = 0, rz = 0, col: c } = it,
      cy = it.y
    if (it.mat === 'skyline' && life && it.stack && y > life.shell * 0.62) {
      const gone = ramp(life.shell * 0.62, life.frame, y)
      w *= 1 - 0.16 * gone
      d *= 1 - 0.16 * gone
    }
    if (it.cover && opt.xray && opt.selected === owner) return
    if (geo === 'sheet') {
      const opacity = (it.strength || 0.72) * (end ? 1 - ramp(end * 0.62, end, y) : 1)
      if (opacity > 0.002)
        this.instance(this.group(geo, 'contact'), x, cy, z, a, w, 1, d, c, 0, 'stone', 0, opacity, it)
      return
    }
    const moisture =
      wet * (it.interior ? (life?.leak ? 0.14 + 0.86 * ramp(life.glass, life.leak, y) : 0.39) : 1)
    const local = (y * (0.38 + 0.62 * moisture)) / (life?.q || 1)
    let age = clamp(
      (1 - Math.exp((-local * (this.env.rates[mat] ?? 1)) / (materials[mat] || 175))) * opt.patina,
    )
    if (it.hedge) {
      h *= 1 + 1.64 * ramp(0.14, 22, y)
      w *= 1 + ramp(0.14, 17, y)
      c = temp
        .copy(c)
        .lerp(autumn, this.fall * 0.69)
        .lerp(winter, sky.winter * 0.67)
    }
    if (it.grow) {
      const since = y - it.start
      if (since < 0) return
      let t = ramp(
        0,
        it.grow === 'vine' ? 22 : it.grow === 'grass' ? 5 : 13,
        since *
          (it.grow === 'vine' ? this.s.vines : it.grow === 'pool' ? this.s.flood : 1) *
          this.env.growth,
      )
      if (it.grow === 'pool') t *= clamp((moisture * 0.66 + sky.rain * 0.27) * this.s.flood)
      if (t < 0.015) return
      if (it.grow !== 'root') h *= t
      w *= Math.sqrt(t)
      d *= Math.sqrt(t)
      if (it.grow === 'root') h *= t
      if (mat === 'leaf')
        c = temp
          .copy(c)
          .lerp(autumn, this.fall * 0.67)
          .lerp(winter, sky.winter * 0.78)
    }
    if (it.tire) h *= 1 - 0.47 * ramp(3, 22, y)
    if (it.vehicle) cy -= 0.135 * ramp(3, 22, y)
    if (it.basement) {
      const flood = clamp(this.s.flood * this.env.wet * ramp(0.035, 54, y))
      if (flood < 0.01) return
      cy += 1.25 * flood
    }
    if (it.river) cy += 0.73 * ramp(0, 57, y) * this.s.flood * this.env.wet + sky.rain * 0.29
    if (it.mark) {
      const t = ramp(end * 0.36, end, y)
      if (t >= 0.997) return
      cy -= t * 0.085
      w *= 1 - t * 0.36
      d *= 1 - t * 0.24
    } else if (end && y > end) {
      const duration = clamp(end * 0.072, 0.3, 14),
        t = clamp((y - end) / duration),
        f = impact(t),
        k = hash(j),
        v = hash(j - 28)
      const dust = ramp(end + duration, end * (mat === 'stone' ? 3.9 : 2.36) + duration, y)
      if (dust > 0.996) return
      if (it.mat === 'glass' && dist < 77 && t < 1) {
        for (let k = 0; k < 6; k++) {
          const v = hash(j + k * 117),
            a = hash(j - k * 23)
          this.instance(
            this.group('rock', 'main'),
            x + (v - 0.5) * w,
            cy + 1.87 * (1 - t) + a * 0.4,
            z + 1 + t * (a - 0.5),
            k * t * 6,
            0.27,
            0.27,
            0.058,
            c,
            0.28,
            'glass',
            0,
            moisture,
            it,
            t * 4.2,
            v,
          )
        }
      }
      if ((it.mat === 'glass' || it.mat === 'light') && t >= 1) return
      const settled = (it.stack ? 0.27 : 0.12) + k * (it.stack ? 1.47 : 0.42) - (it.sink || 0)
      cy = mix(cy, settled, f)
      const far = it.stack ? 2.89 : it.vehicle ? 0.46 : 1.51
      x += t * (v - 0.5) * far * 2
      z += t * (k - 0.5) * far * 2
      a += t * (k - 0.49) * 0.56
      const spread = it.stack ? 0.34 : 1.53
      rx += t * (k - 0.45) * spread
      rz += t * (v - 0.49) * spread
      const large = (it.geo === 'box' && it.h > 2) || it.stack || it.geo === 'chimney'
      if (large) h *= 1 - 0.85 * f
      if (it.geo === 'box' && it.h > 10) h *= 1 - 0.79 * f
      if (
        [
          'lamp',
          'signal',
          'utilityPole',
          'flood',
          'spire',
          'stack',
          'pylon',
          'tank',
          'truss',
          'studs',
          'door',
          'columns',
          'slab',
          'lattice',
          'sash',
          'clapboard',
          'gable',
          'lining',
          'entry',
          'casing',
          'sheathing',
          'membrane',
          'shingles',
          'deck',
          'insulation',
        ].includes(geo)
      ) {
        if (['lamp', 'signal', 'utilityPole', 'flood', 'spire', 'stack', 'pylon'].includes(geo))
          rz = t * (k > 0.5 ? 1.49 : -1.49)
        else if (!['slab', 'deck', 'membrane', 'shingles', 'truss'].includes(geo)) h *= 1 - 0.84 * f
        if (['shingles', 'deck', 'membrane', 'slab', 'truss'].includes(geo)) {
          rz = mix(rz, 0.22 * (k - 0.5), t)
          rx = mix(rx, 0.24 * (v - 0.5), t)
        }
      }
      const fade = 1 - dust
      w *= fade
      h *= fade
      d *= fade
      if (dist < 128 && t > 0.69 && t < 1) {
        for (let p = 0; p < 3; p++)
          this.instance(
            this.group('rock', 'main'),
            x + (p - 1) * t,
            0.24 + Math.sin((t - 0.69) * 10) * 0.57,
            z + Math.cos(p * 5),
            p,
            0.27,
            0.19,
            0.38,
            c,
            age,
            mat,
            0,
            wet,
            it,
          )
      }
    }
    if (it.door) {
      const open = this.doors.has(owner.seed),
        sign = it.sign ?? 1
      if (open) {
        const dx = -sign * 0.66 * w
        x += dx * Math.cos(a) - 0.66 * w * Math.sin(a)
        z -= dx * Math.sin(a) + 0.66 * w * Math.cos(a)
        a += (sign * PI) / 2
      }
    }
    if ((it.barrier || it.door || it.walk) && dist < 67 && (!end || y < end)) this.walls.push(it)
    if (y > 50 && (mat === 'asphalt' || (geo === 'box' && cy < 0.15 && (w > 4 || d > 4)))) {
      const soil = ramp(50, 419, y * this.s.road * this.s.erosion)
      c = temp.copy(c).lerp(color('#61652e'), soil * 0.94)
      age *= 1 - 0.55 * soil
    }
    let light =
      y < owner.power
        ? clamp((owner.power - y) * 365 + 0.17) *
          (mat === 'light' && geo === 'lens' ? 1 : 1 - sky.day * 0.97)
        : 0
    if (opt.selected === owner) {
      if (opt.filter === 'moisture') c = temp.setRGB(0.05, 0.21, clamp(moisture))
      if (opt.filter === 'supports')
        c = temp.setRGB(1 - integrity(life, y), integrity(life, y) * 0.85, 0.03)
      if (opt.filter === 'rust' && (mat === 'iron' || mat === 'paint')) c = temp.setRGB(age, 0.094, 0.045)
      if (opt.filter === 'plants' && mat === 'leaf') c = color('#88ff55')
    }
    this.instance(this.group(geo, it.style), x, cy, z, a, w, h, d, c, age, mat, light, moisture, it, rx, rz)
  }
  tree(x, z, start, id, k, dist, y, L, sky, owner) {
    let v = plantLife(y, start, this.env.growth, id)
    if (start < 0) v = mix(0.82, v, ramp(0, 8, y))
    if (v < 0.019) return
    const j = Math.abs(id) % 3,
      a = hash(id) * 6.28,
      scale = k * v,
      height = scale * (1 + hash(id + 17) * 0.4),
      trunk = scale * (0.68 + 0.32 * v)
    const c = temp
      .copy(color(['#537131', '#77842d', '#4c6938', '#798940', '#3b592b'][Math.abs(id) % 5]))
      .multiplyScalar(0.78 + 0.46 * hash(id + 837))
    c.lerp(autumn, this.fall * (0.49 + 0.51 * hash(id + 92))).lerp(winter, sky.winter * 0.75)
    const s = scale * (1 - 0.36 * sky.winter),
      near = dist < 53 + L * 14
    if (near)
      this.instance(
        this.group('sheet', 'contact'),
        x,
        0.163,
        z,
        a,
        6 * trunk,
        1,
        5 * trunk,
        color('#252929'),
        0,
        'soil',
        0,
        0.59,
        owner,
      )
    if (dist < 175 || near) {
      if (near)
        this.instance(
          this.group('bark' + j, 'main'),
          x,
          0.14,
          z,
          a,
          trunk,
          height,
          trunk,
          color('#58432f'),
          0,
          'wood',
          0,
          0,
          owner,
        )
      else
        this.instance(
          this.group('pole', 'main'),
          x,
          0.14 + 3 * height,
          z,
          a,
          trunk * 0.36,
          height * 6,
          trunk * 0.36,
          color('#493d33'),
          0,
          'wood',
          0,
          0,
          owner,
        )
    }
    this.instance(
      this.group(near ? 'crown' + j : dist < 220 ? 'leaves' + j : 'grove', 'leaf'),
      x,
      0.14,
      z,
      a,
      s,
      height,
      s,
      c,
      0,
      'leaf',
      0,
      0,
      owner,
    )
  }
  wildlife(cam, y, t, sky, opt) {
    const pop = this.s.fauna * clamp(0.07 + this.env.growth * ramp(0.42, 51, y)),
      ix = Math.round(cam.x / 112),
      iz = Math.round(cam.z / 112)
    this.animals = []
    for (let i = -2; i <= 2; i++)
      for (let j = -2; j <= 2; j++) {
        const x = (ix + i) * 112,
          z = (iz + j) * 112,
          id = (ix + i) * 1337 + (iz + j) * 999 + this.s.seed
        if (hash(id) < pop * 0.54 && x !== 336) {
          const phase = id + t * 0.123 + Math.log1p(y) * 2
          const animalX = x + Math.sin(phase) * 6.4,
            animalZ = z + Math.cos(phase * 0.42) * 24
          const a = Math.atan2(6.4 * Math.cos(phase), -10.08 * Math.sin(phase * 0.42))
          this.animals.push([animalX, 1, animalZ])
          const species = hash(id + 75),
            fox = species < 0.29,
            rabbit = species > 0.85,
            s = fox ? 0.53 : rabbit ? 0.28 : 1
          const add = (geo, x1, dy, z1, w, h, d, c, rx = 0, rz = 0) =>
            this.instance(
              this.group(geo, geo === 'sheet' ? 'contact' : 'main'),
              animalX + s * (x1 * Math.cos(a) + z1 * Math.sin(a)),
              s * dy + 0.04,
              animalZ + s * (z1 * Math.cos(a) - x1 * Math.sin(a)),
              a,
              s * w,
              s * h,
              s * d,
              color(c),
              0,
              'cloth',
              0,
              0.79,
              null,
              rx,
              rz,
            )
          const coat = fox ? '#b95523' : rabbit ? '#79685b' : '#966648',
            neck = 0.09 + 0.25 * Math.sin(t * 0.81 + id)
          add('deerTorso', 0, 0, 0, 1, 1, 1, coat)
          add('tail', 0, 0, 0, 1, 1, fox ? 1.18 : 1, fox ? coat : '#c5ad88')
          const gait = t * (rabbit ? 6 : 3.4) + id
          for (let part of ['deerHead', 'deerEyes', 'deerEars'])
            add(
              part,
              0,
              1.49,
              0.74,
              1,
              rabbit && part === 'deerEars' ? 1.96 : 1,
              1,
              part === 'deerEyes' ? dark : coat,
              neck,
            )
          if (!fox && !rabbit && hash(id - 8) > 0.42)
            add('antlers', 0, 1.49, 0.74, 1, 1, 1, '#806649', neck)
          for (let side of [-1, 1])
            for (let k of [-1, 1]) {
              const phase = side * k * Math.sin(gait) * 0.24
              add('leg', side * 0.138, 0.021, k * 0.384 - phase, 1, 1, 1, '#75583b', phase)
            }
          add('sheet', 0, 0.037, 0, 1.58, 1, 2.38, dark)
        }
        if (hash(id + 7) < 0.23 + pop * 0.52) {
          this.instance(
            this.group('birds', 'grass'),
            x + Math.sin(t * 0.116 + id) * 54,
            23 + 17 * hash(id),
            z + Math.cos(t * 0.116 + id) * 53,
            t * 0.116,
            1,
            Math.sin(t * 3.41) * 0.34 + 1,
            1,
            color('#202931'),
            0,
            'leaf',
            0,
            0,
            null,
          )
        }
      }
  }
  update(camera, y, sky, seconds, opt) {
    const cam = camera.position,
      q = opt.quality,
      R = [330, 570, 700, 875, 1030, 1220][q],
      detail = [0.53, 1, 1.2, 1.42, 1.6, 1.72][q]
    this.fall = ramp(0.11, 0.28, sky.season) * ramp(0.49, 0.31, sky.season)
    this.walls.length = 0
    camera.updateMatrixWorld()
    pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    frustum.setFromProjectionMatrix(pv, camera.coordinateSystem)
    for (const g of this.groups.values()) g.count = 0
    let nearest = null,
      close = 1e5
    const visible = (x, z, h, r) => {
      sphere.center.set(x, h * 0.5, z)
      sphere.radius = Math.sqrt(r * r + h * h * 0.25)
      return frustum.intersectsSphere(sphere)
    }
    for (let reg of this.regions) {
      const d = Math.hypot(cam.x - reg.x, cam.z - reg.z)
      if (d > R + 80 || (d > 125 && !visible(reg.x, reg.z, reg.zone === 'tower' ? 154 : 72, 82))) {
        if (d > R + 230 && reg.list) {
          reg.lod = -1
          reg.list = null
          for (const b of reg.items) {
            b.lod = -1
            b.list = null
          }
        }
        continue
      }
      const L = d < Math.max(92, 140 * detail) ? 2 : d < 256 * detail ? 1 : 0
      for (const it of this.makeList(reg, L, district)) {
        if (it.geo !== 'box' && it.geo !== 'disc' && d > 63 && !visible(it.x, it.z, 13, 14)) continue
        this.drawPart(it, y, sky, d, L, opt)
      }
      for (const o of reg.items) {
        const dist = Math.hypot(cam.x - o.x, cam.z - o.z)
        if (dist < close) {
          close = dist
          nearest = o
        }
        if (dist > 65 && !visible(o.x, o.z, o.height + 11, Math.max(o.w, o.d) * 0.89)) continue
        const level =
          dist < Math.max(34, 58 * detail) ? 3 : dist < 139 * detail ? 2 : dist < 278 * detail ? 1 : 0
        const local = opt.filter === 'original' && opt.selected === o ? 0 : y
        for (let it of this.makeList(o, level, architecture))
          this.drawPart(it, local, sky, dist, level, opt)
      }
      const grove = (x, z, start, id, h) => {
        const dist = Math.hypot(x - cam.x, z - cam.z)
        if (dist > 23 && !visible(x, z, 16, 5)) return
        if (q === 0 && dist > 89 && hash(id + 71) > 0.55) return
        if (dist > 300 * detail && hash(id + 701) > 0.42) return
        if (dist > 128 && d > 256 && reg.zone === 'forest' && hash(id + 12) > 0.3) return
        this.tree(x, z, start, id, h, dist, y, q, sky, reg)
      }
      for (let tr of reg.trees) grove(tr.x, tr.z, tr.age, tr.seed, tr.h)
      if (reg.i !== 3 && !['baseball', 'football', 'highway'].includes(reg.zone)) {
        for (let side of [-1, 1])
          for (let k = 0; k < 4; k++) {
            let X = reg.x + side * 42.01,
              Z = reg.z + k * 22 - 33,
              seed = reg.id + side * 424 + k
            if (hash(seed) < this.s.trees * 0.82) grove(X, Z, -42, seed, 0.74 + 0.47 * hash(seed + 411))
            if (hash(seed - 37) < this.s.trees * 0.71)
              grove(reg.x + 22 * k - 33, reg.z + side * 42.2, -40, seed + 42, 0.74 + 0.46 * hash(seed + 91))
            if (y > 4) {
              const death = (8 + hash(seed + 289) * 77) / (this.s.dispersal * this.s.road)
              if (hash(seed + 333) < this.s.trees * 0.86)
                grove(X + side * (9 + 8 * hash(seed)), Z, death, seed + 447, 1.13 + hash(seed + 71) * 0.63)
              if (hash(seed + 119) < this.s.trees * 0.89)
                grove(
                  reg.x + 22 * k - 33,
                  reg.z + side * (51 + 7 * hash(seed - 5)),
                  death * 1.31,
                  seed + 49,
                  1.68,
                )
            }
          }
      }
    }
    this.near = nearest
    this.wildlife(cam, y, seconds, sky, opt)
    let triangles = 0,
      count = 0
    for (let g of this.groups.values()) {
      const m = g.mesh
      m.visible = g.count > 0
      m.count = g.count
      if (!m.visible) {
        g.items.length = 0
        continue
      }
      for (let buffer of [m.instanceMatrix, m.geometry.attributes.tint, m.geometry.attributes.surface]) {
        buffer.clearUpdateRanges()
        buffer.addUpdateRange(0, g.count * buffer.itemSize)
        buffer.needsUpdate = true
      }
      m.boundingSphere = null
      g.items.length = g.count
      count += g.count
      triangles += (g.count * (g.template.index?.count ?? g.template.attributes.position.count)) / 3
    }
    this.stats = { count, triangles }
  }
  pick(camera, x, y) {
    ray.setFromCamera({ x, y }, camera)
    ray.far = 250
    let dist = Infinity,
      item
    for (let g of this.groups.values()) {
      if (!g.mesh.visible || g.style === 'contact' || g.style === 'leaf' || g.style === 'grass') continue
      const hit = ray.intersectObject(g.mesh, false)[0]
      if (hit && hit.distance < dist) {
        item = g.items[hit.instanceId]
        dist = hit.distance
      }
    }
    return item
  }
  garage(pos) {
    const x = Math.abs(pos.x - 280),
      z = pos.z - 56
    if (x <= 4 && z > 15.7 && z < 42) return mix(-3.55, 0.12, (z - 16) / 26)
    if (x < 32 && z >= -26 && z <= 16 && (pos.y < 0.09 || (z >= 15.5 && x < 4))) return -3.55
    return null
  }
  collide(pos) {
    if (pos.y < 0.09 && this.garage(pos) === null) return true
    for (let it of this.walls) {
      if (
        it.walk ||
        (it.door && this.doors.has(it.owner.seed)) ||
        (it.geo !== 'box' && (it.y > pos.y + 0.3 || it.y + 3 < pos.y))
      )
        continue
      const dx = pos.x - it.x,
        dz = pos.z - it.z,
        a = it.a
      const x = dx * Math.cos(a) - dz * Math.sin(a),
        z = dz * Math.cos(a) + dx * Math.sin(a)
      if (it.barrier === 'lobby') {
        const w = 12 * it.w,
          d = 10 * it.d
        if (
          Math.abs(x) < w + 0.23 &&
          Math.abs(z) < d + 0.22 &&
          (Math.abs(x) > w - 0.26 || (Math.abs(z) > d - 0.26 && (z < 0 || Math.abs(x) > 1.26 * it.w)))
        )
          return true
      } else if (it.door || it.barrier === 'entry') {
        if (
          Math.abs(z) < 0.29 &&
          Math.abs(x) < (it.door ? 0.68 : 2.06) * it.w &&
          (it.door || Math.abs(x) > 0.54 * it.w)
        )
          return true
      } else if (
        it.geo === 'box'
          ? Math.abs(x) < it.w / 2 + 0.22 && Math.abs(z) < it.d / 2 + 0.22
          : Math.abs(x) < it.w * 2 + 0.13 && Math.abs(z) < 0.29
      )
        return true
    }
    return false
  }
  floor(pos) {
    const garage = this.garage(pos)
    if (garage !== null) return garage + 1.66
    let h = 0.12
    for (let it of this.walls)
      if (it.walk) {
        let x = pos.x - it.x,
          z = pos.z - it.z
        let a = Math.abs(x * Math.cos(it.a) - z * Math.sin(it.a)),
          b = Math.abs(z * Math.cos(it.a) + x * Math.sin(it.a))
        const home = it.geo === 'subfloor',
          porch = it.geo === 'porch'
        if (a < (home ? 6 : porch ? 2.7 : 12) * it.w && b < (home ? 5 : porch ? 1.52 : 10) * it.d) {
          const y = it.y + (home ? 0.515 : porch ? 0.5 : 0.29)
          if (y < pos.y - 0.5) h = Math.max(h, y)
        }
      }
    return h + 1.66
  }
}
const dark = '#2e2923'
