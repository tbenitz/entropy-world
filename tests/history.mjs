import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {
  Travel,
  defaults,
  environment,
  schedule,
  impact,
  plantLife,
  years,
  MAX,
  integrity,
} from '../src/history.js'
import { createMap, plans, landmarks } from '../src/map.js'
import { fleet, district } from '../src/district.js'
import { architecture } from '../src/buildings.js'
const near = (a, b, t = 1e-9) => assert.ok(Math.abs(a - b) < t, a + ' != ' + b)
test('retarget from current age, pause, resume, reverse and arrive at exact time', () => {
  const t = new Travel(5)
  t.start(200, 30)
  t.step(15)
  near(t.y, 102.5)
  t.paused = true
  t.step(100)
  near(t.y, 102.5)
  t.reverse()
  t.step(7)
  near(t.y, 57)
  t.step(8)
  near(t.y, 5)
  assert.equal(t.active, false)
  t.start(200, 30)
  t.step(5)
  const y = t.y
  t.start(113, 60)
  near(t.y, y)
  t.step(30)
  near(t.y, (113 + y) / 2)
  t.rate = 2
  t.step(15)
  near(t.y, 113)
  assert.ok(t.done)
  t.start(40, 0)
  assert.equal(t.y, 40)
  assert.ok(!t.active)
})
test('all milestones, arbitrary fractional day, bounded years, partial stop', () => {
  const t = new Travel()
  for (let y of [...years, 0.5 / 365, 1.18, 123.5]) {
    t.start(y, 5)
    t.step(5)
    near(t.y, y)
  }
  t.seek(1e9)
  near(t.y, MAX)
  t.seek(-1)
  near(t.y, 0)
  t.start(801, 1800)
  t.step(900)
  t.stop()
  t.step(50)
  near(t.y, 400.5)
})
test('deterministic time and material samples retrace during reverse and ping-pong', () => {
  for (const style of ['Natural', 'Cinematic']) {
    const t = new Travel(0)
    t.start(500, 20, style)
    const samples = []
    for (let i = 0; i < 19; i++) {
      samples.push(t.y)
      t.step(1)
    }
    t.reverse()
    while (samples.length) {
      t.step(1)
      near(t.y, samples.pop())
    }
    t.loop = 'ping'
    t.start(500, 20, style)
    t.step(6)
    const a = t.y
    t.step(28)
    near(t.y, a)
    assert.ok(t.backward)
    t.step(6)
    near(t.y, 0)
    assert.ok(!t.backward)
    t.loop = 'repeat'
    t.step(23)
    near(t.progress, 0.15)
  }
})
test('climate and structure schedules depend on seed and local exposure', () => {
  const dry = { ...defaults, climate: 'Desert' },
    humid = { ...defaults, climate: 'Tropical' }
  const s = (cfg, id = 111) => schedule(id, 'house', 2, cfg, environment(cfg))
  const a = s(dry),
    b = s(humid)
  assert.deepEqual(s(dry), a)
  assert.notDeepEqual(s(dry, 222), a)
  assert.ok(a.frame > b.frame && a.leak > b.leak)
  assert.equal(integrity(b, 0), 1)
  near(integrity(b, MAX), 0)
  assert.ok(b.events.every((e, i) => e.time > 0 && (!i || b.events[i - 1].time <= e.time)))
  near(impact(0), 0)
  near(impact(1), 1)
  assert.ok(impact(0.81) < impact(0.72))
  near(plantLife(1, 2, 1, 10), 0)
  assert.ok(plantLife(15, 10, 1, 1) < plantLife(51, 10, 1, 1))
})
test('default city includes all plans and named places and is transparent to climate changes', () => {
  const a = createMap(defaults),
    b = createMap({ ...defaults, climate: 'Alpine' })
  const coords = (map) => map.buildings.map((o) => [o.seed, o.id, o.floors, o.x, o.z, o.w, o.d])
  assert.deepEqual(coords(a), coords(b))
  assert.equal(a.regions.length, 256)
  assert.equal(landmarks.length, 20)
  assert.equal(a.regions.filter((r) => r.l).length, 20)
  assert.equal(new Set(a.buildings.map((o) => o.id)).size, 150)
  assert.equal(new Set(plans.map(({ id, ...shape }) => JSON.stringify(shape))).size, 150)
  assert.equal(new Set(fleet.map((o) => JSON.stringify(o))).size, 64)
  assert.ok(a.buildings.length >= 1200)
})
test('all referenced parts are present and all instance parameters are finite', () => {
  const geo = new Set(['box', 'pole', 'rock', 'disc', 'ball', 'meadow', 'ivy', 'grove', 'board', 'sheet'])
  for (let file of fs.readdirSync('assets').filter((f) => f.endsWith('.glb'))) {
    const glb = fs.readFileSync('assets/' + file)
    assert.equal(glb.readUInt32LE(8), glb.length)
    const doc = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)))
    assert.equal(doc.asset.generator, 'bob')
    for (let n of doc.nodes)
      if (n.mesh !== undefined) geo.add((file.startsWith('motor') ? file.split('.')[0] : '') + n.name)
  }
  const make =
    () =>
    (name, x, y, z, col, mat, end, ...args) => {
      assert.ok(geo.has(name), name)
      for (let value of [x, y, z, end, ...args.filter((x) => typeof x === 'number')])
        assert.ok(Number.isFinite(value), name + ' ' + value)
    }
  const m = createMap(defaults)
  for (let region of m.regions) for (let i = 0; i < 3; i++) district(region, i, make, defaults)
  for (let item of m.buildings) for (let i = 0; i <= 3; i++) architecture(item, i, make)
})
test('an unsupported storey cannot remain overhead', () => {
  for (const s of [
    { ...defaults },
    { ...defaults, climate: 'Alpine', collapse: 1.9 },
    { ...defaults, climate: 'Tropical', weakness: 0.5 },
  ]) {
    for (const { h } of createMap(s).buildings) {
      assert.ok(h.truss <= h.floors.at(-1) + 1e-8)
      for (let i = 1; i < h.floors.length; i++) assert.ok(h.floors[i] <= h.floors[i - 1] + 1e-8)
    }
  }
})
test('cinematic time maps spend extra time on local events and retrace the trip', async () => {
  const { paceMap } = await import('../src/history.js')
  const h = schedule(952, 'house', 2, defaults, environment(defaults))
  const a = paceMap(5, 500, [h]),
    b = paceMap(500, 5, [h])
  near(a(0), 5)
  near(a(1), 500)
  for (let i = 1; i <= 200; i++) {
    let t = i / 200
    assert.ok(a(t) > a(t - 0.005))
    near(a(t), b(1 - t))
  }
})
