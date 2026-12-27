import * as T from 'three/webgpu'
import { parts } from './geometry.js'
import { optics } from './sky.js'
import { World } from './world.js'
import { cameraRig } from './camera.js'
import {
  Travel,
  MAX,
  day,
  clamp,
  mix,
  years,
  ramp,
  pretty,
  defaults,
  climate,
  integrity,
  paceMap,
} from './history.js'
import { landmarks, views, startView } from './map.js'
import { FieldSound } from './sound.js'
import { read, write, download } from './storage.js'
import { icons, icon } from './icons.js'
const $ = (s) => document.querySelector(s),
  el = (id) => document.getElementById(id),
  canvasRoot = el('world'),
  panel = el('panel'),
  body = el('body')
const text = (id, s) => {
  if (el(id) && el(id).textContent !== s) el(id).textContent = s
}
const click = (id, fn) => (el(id).onclick = fn)
const esc = (s) =>
  String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
const rates = [0.1, 0.25, 0.5, 1, 2, 4, 8, 16],
  durations = [0, 5, 10, 15, 30, 60, 120, 300, 600, 1800]
const period = [
  'Origin',
  'Early abandonment',
  'Initial overgrowth',
  'Established abandonment',
  'Developing wilderness',
  'Structural deterioration',
  'Urban forest',
  'Long-term transformation',
  'Civilization remnants',
  'Ancient ruins',
  'Distant future',
]
const units = {
  Days: 1 / 365,
  Weeks: 7 / 365,
  Months: 1 / 12,
  Years: 1,
  Decades: 10,
  Centuries: 100,
  Millennia: 1000,
}
const preset = ['Chromebook Eco', 'Chromebook Balanced', 'High', 'Ultra', 'Cinematic', '4K Photography']
const timing = (sec) =>
  sec === 0 ? 'Instant' : sec % 60 === 0 ? sec / 60 + ' min' : Math.round(sec * 100) / 100 + ' sec'
const defaultOpt = {
  mode: 'Drone',
  place: startView.name,
  quality: 1,
  resolution: 'Adaptive',
  weather: 'Auto',
  hour: 16.65,
  season: 'Summer',
  direction: 'Natural',
  loop: 'off',
  arrival: 'pause',
  speed: 15,
  smoothing: 14,
  fov: 61,
  duration: 30,
  destination: 200,
  lock: false,
  days: true,
  seasons: true,
  forward: 1,
  reverse: 1,
  patina: 1,
  green: 1,
  hide: true,
  auto: true,
  hold: 6,
  tourTime: 26,
  flight: 4,
  tourPeriods: '0, 100, 250, 0, 500, 25, 1000',
  wildlife: 0.15,
  reverseChance: 0.31,
  landmarkChance: 0.8,
  shot: '1920',
  sound: 0.28,
  slow: false,
}
const time = new Travel(),
  opt = { ...defaultOpt },
  sound = new FieldSound(),
  scene = new T.Scene(),
  cam = new T.PerspectiveCamera(61, innerWidth / innerHeight, 0.095, 2300)
const composite = document.createElement('canvas'),
  ctx = composite.getContext('2d', { alpha: false })
composite.style.pointerEvents = 'none'
composite.hidden = true
const compare = { active: false, mode: 'Reveal', a: 0, b: 250, split: 0.5 }
let renderer,
  world,
  rig,
  vis,
  library,
  hardware,
  scale = 0.89,
  panelName = '',
  tab = '',
  idle = 0,
  last = 0,
  elapsed = 0,
  saving = 0,
  frames = 0,
  deltaAvg = 0.033,
  fps = 0,
  marks = [],
  branch = 'Alder City',
  seedSettings = { ...defaults },
  draft,
  seq = null,
  selectedItem,
  toastTimer,
  checkpoints = [],
  music,
  dirty = true,
  rendering = false,
  cycleOffset = 0,
  seasonOffset = 0,
  prior = 0
const notify = (str, ms = 2500) => {
  text('toast', str)
  el('toast').classList.add('show')
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => el('toast').classList.remove('show'), ms)
}
function wake() {
  idle = performance.now()
  document.body.classList.remove('quiet')
}
function close() {
  if (panelName === 'Inspection') {
    opt.filter = 'normal'
    opt.xray = false
    opt.selected = null
  }
  panel.hidden = true
  panelName = ''
  wake()
}
function updateChoice() {
  $('#destination span').textContent = pretty(opt.destination)
  $('#duration span').textContent = timing(opt.duration)
  el('ruler').style.setProperty('--end', percent(opt.destination) + '%')
}
const percent = (y) => {
  let i = years.findIndex((t) => t >= y)
  if (i < 1) return y ? 100 : 0
  return (i - 1 + (y - years[i - 1]) / (years[i] - years[i - 1])) * 10
}
const fromSlider = (v) => {
  const i = Math.min(9, Math.floor(v / 1000))
  return mix(years[i], years[i + 1], v / 1000 - i)
}
function jump(y) {
  cycleOffset = seasonOffset = 0
  cancelTour()
  endComparison()
  time.seek(y)
  dirty = true
  updateHUD()
}
function begin(y = opt.destination, duration = opt.duration, manual = true) {
  if (manual) cancelTour()
  endComparison()
  close()
  if (y === time.y) {
    if (manual) notify('Already at ' + pretty(y))
    return
  }
  if (time.active) holdLight()
  prior = time.y
  time.rate = y < time.y ? opt.reverse : opt.forward
  time.loop = seq ? 'off' : opt.loop
  time.arrival = seq ? 'pause' : opt.arrival
  time.start(y, duration, opt.slow ? 'Cinematic' : opt.direction)
  if (time.active && time.style === 'Cinematic') {
    const focus = opt.selected?.h
      ? [opt.selected]
      : world.buildings.filter((b) => Math.hypot(b.x - cam.position.x, b.z - cam.position.z) < 132)
    time.pace = paceMap(
      time.from,
      time.to,
      focus.map((b) => b.h),
      opt.green,
    )
  }
  dirty = true
  updateHUD()
  check()
}
function play() {
  if (time.active) {
    time.paused = !time.paused
    updateHUD()
    return
  }
  if (seq) {
    cancelTour()
    return
  }
  if (opt.destination === time.y) opt.destination = prior === time.y ? (time.y ? 0 : 200) : prior
  updateChoice()
  begin()
}
function reverse() {
  if (time.active) {
    time.reverse()
    time.rate = time.backward ? opt.reverse : opt.forward
    updateHUD()
    return
  }
  if (!time.y) {
    notify('At Day 0. Play forward to start a history.')
    return
  }
  prior = time.y
  opt.destination = 0
  updateChoice()
  begin(0)
}
function stop() {
  if (time.active) holdLight()
  cancelTour()
  time.stop()
  updateHUD()
  check()
}
function updateHUD() {
  const y = time.y,
    p = percent(y),
    s = pretty(y)
  text('year', s)
  el('year').style.fontSize = s.length > 9 ? 'clamp(19px,2.25vw,27px)' : ''
  let state = time.active
    ? time.paused
      ? 'Paused'
      : time.backward
        ? 'Reversing'
        : 'Advancing'
    : y
      ? 'Paused'
      : 'Origin'
  if (seq) state = 'Exhibition'
  text('state', state)
  const ps = time.active && !time.paused ? 'pause' : 'play'
  if ($('#play i').dataset.i !== ps) icon($('#play i'), ps)
  el('reverse').classList.toggle('on', time.active && time.backward)
  text('speed', time.rate + '×')
  el('ruler').style.setProperty('--at', p + '%')
  el('ruler').style.setProperty('--end', percent(time.active ? time.target : opt.destination) + '%')
  el('scrub').value = Math.round(p * 100)
  el('scrub').setAttribute('aria-valuetext', s)
  if ($('#camera span').textContent !== opt.mode) $('#camera span').textContent = opt.mode
  if ($('#place span').textContent !== opt.place) $('#place span').textContent = opt.place
  const travelTitle = time.active ? (time.paused ? 'Resume' : 'Pause') : 'Travel'
  text('travelTitle', travelTitle)
  if (time.active) {
    $('#duration span').textContent = timing(
      Math.ceil((time.sign > 0 ? time.duration - time.elapsed : time.elapsed) / time.rate),
    )
    $('#destination span').textContent = pretty(time.target)
  } else updateChoice()
}
function resize(w = innerWidth, h = innerHeight, photo = false) {
  const q = opt.quality,
    a = w / h
  let height = photo
    ? h
    : opt.resolution === 'Adaptive'
      ? Math.round(
          Math.min(h * Math.min(devicePixelRatio, 1.5) * scale, [720, 1080, 1440, 1800, 2160, 2160][q]),
        )
      : +opt.resolution
  const width = photo ? w : Math.round(height * a)
  renderer.setSize(width, height, false)
  cam.aspect = a
  cam.updateProjectionMatrix()
  composite.width = width
  composite.height = height
  dirty = true
}
function endComparison() {
  compare.active = false
  el('compareHud').hidden = composite.hidden = true
  el('compare').classList.remove('on')
  dirty = true
}
function comparison() {
  cancelTour()
  time.stop()
  compare.active = true
  el('compareHud').hidden = composite.hidden = false
  el('compare').classList.add('on')
  text('stampA', pretty(compare.a))
  text('stampB', pretty(compare.b))
  el('divider').hidden = compare.mode !== 'Reveal'
  el('divider').style.left = compare.split * 100 + '%'
  close()
  dirty = true
}
const seasons = ['Summer', 'Autumn', 'Winter', 'Spring']
function phase(t, days = false) {
  const old = days ? cycleOffset : seasonOffset
  if (!time.active) return old
  const count = Math.min(
    Math.ceil(Math.abs(time.to - time.from) * (days ? 365 : 1)),
    Math.max(1, Math.round(time.duration / (days ? 14 : 11))),
  )
  return mix(old, count * Math.sign(time.to - time.from), t)
}
function holdLight() {
  const c = phase(time.progress, true),
    s = phase(time.progress)
  cycleOffset = c - Math.round(c)
  seasonOffset = s - Math.round(s)
}
function renderWorld(age, real, t = 0) {
  const cy = opt.days ? phase(t, true) : 0
  const sy = opt.seasons ? phase(t) : 0
  const season = (((seasons.indexOf(opt.season) / 4 + sy) % 1) + 1) % 1
  const sky = vis.light(cam, age, opt, seedSettings, world.env, real, cy, season)
  world.update(cam, age, sky, real, opt)
  renderer.render(scene, cam)
  return sky
}
function paint() {
  const w = composite.width,
    h = composite.height
  let sky
  if (compare.active) {
    const side = compare.mode === 'Side by side',
      ghost = compare.mode === 'Ghost'
    if (side) {
      cam.aspect = (w * 0.5) / h
      cam.updateProjectionMatrix()
    }
    sky = renderWorld(compare.a, elapsed)
    ctx.drawImage(renderer.domElement, 0, 0, side ? w / 2 : w, h)
    renderWorld(compare.b, elapsed)
    ctx.save()
    if (ghost) ctx.globalAlpha = compare.split
    else if (!side) {
      ctx.beginPath()
      ctx.rect(w * compare.split, 0, w * (1 - compare.split), h)
      ctx.clip()
    }
    ctx.drawImage(renderer.domElement, side ? w / 2 : 0, 0, side ? w / 2 : w, h)
    ctx.restore()
    if (side) {
      cam.aspect = w / h
      cam.updateProjectionMatrix()
    }
  } else sky = renderWorld(time.y, elapsed, time.active ? time.progress : 0)
  const b = world.near,
    inside =
      b &&
      Math.abs(cam.position.x - b.x) < b.w * 0.5 &&
      Math.abs(cam.position.z - b.z) < b.d * 0.5 &&
      cam.position.y < b.height &&
      time.y < b.h.truss
  sound.update(cam.position, time.y, sky, world, inside)
  if (panelName === 'Inspection') updateInspect()
  if (el('statistics'))
    text(
      'statistics',
      hardware +
        ' · ' +
        renderer.domElement.width +
        ' × ' +
        renderer.domElement.height +
        ' · ' +
        (frames < 30 ? 'measuring' : fps + ' fps') +
        ' · ' +
        world.stats.triangles.toLocaleString() +
        ' triangles',
    )
}
async function photo() {
  if (rendering) return
  rendering = true
  try {
    notify('Rendering photograph…')
    const w = +opt.shot,
      h = Math.round((w * 9) / 16)
    resize(w, h, true)
    paint()
    const shot = document.createElement('canvas')
    shot.width = w
    shot.height = h
    shot.getContext('2d').drawImage(compare.active ? composite : renderer.domElement, 0, 0)
    const file = await new Promise((ok) => shot.toBlob(ok, 'image/png'))
    if (!file) throw Error()
    download(file, 'Entropy-' + (compare.active ? 'comparison' : day(time.y) + 'd') + '.png')
    notify('Photograph saved')
  } catch {
    notify('This resolution failed. Try a smaller photograph.')
  } finally {
    rendering = false
    resize()
  }
}
function view(v, duration = opt.flight, mode = 'Drone') {
  cancelTour()
  close()
  rig.mode('Drone')
  rig.move(v, duration)
  opt.mode = mode
  dirty = true
}
function cancelTour() {
  seq = null
}
function director(playList = false) {
  if (playList && !marks.length) {
    notify('Save a bookmark first')
    return
  }
  endComparison()
  time.stop()
  close()
  seq = { i: 0, stage: 'pick', wait: 0, playList }
  nextAct()
}
function nextAct() {
  if (!seq) return
  const s = seq
  if (s.stage === 'pick') {
    const periods = String(opt.tourPeriods)
      .split(',')
      .map(Number)
      .filter((v) => v >= 0 && v <= MAX)
    const order = [0, 8, 7, 2, 17, 11, 4, 16, 22, 6, 9, 19, 12, 15, 23, 5, 10, 13, 14, 18, 20, 21]
    const bookmark = s.playList ? marks[s.i % marks.length] : null
    const pick =
      s.i < 6
        ? order[s.i]
        : Math.random() < opt.landmarkChance
          ? order[s.i % order.length]
          : Math.floor(Math.random() * 4)
    const v = bookmark?.view || views[pick]
    s.epoch = bookmark?.age ?? periods[s.i % periods.length] ?? 0
    if (!bookmark && s.i >= periods.length && Math.random() < opt.reverseChance) s.epoch = time.y * 0.14
    rig.mode('Drone')
    rig.move(v, opt.flight)
    s.stage = 'fly'
  } else if (s.stage === 'fly' && !rig.traveling) {
    s.stage = 'observe'
    if (!s.playList && s.i > 3 && Math.random() < opt.wildlife && time.y > 16) rig.mode('Wildlife')
    begin(s.epoch, opt.tourTime, false)
  } else if (s.stage === 'observe' && !time.active) {
    s.stage = 'rest'
    s.wait = opt.hold
  } else if (s.stage === 'rest' && s.wait <= 0) {
    s.i++
    s.stage = 'pick'
  }
}
function check() {
  if (!world || !rig) return
  const b = world.near || world.buildings[0]
  checkpoints.push({
    year: time.y,
    building: b.seed,
    events: b.h.events.filter((e) => e.time <= time.y).map((e) => e.name),
    integrity: integrity(b.h, time.y),
  })
  if (checkpoints.length > 50) checkpoints.shift()
}
function state() {
  const settings = { ...opt }
  delete settings.selected
  delete settings.filter
  delete settings.xray
  return {
    schema: 1,
    name: branch,
    settings,
    seedSettings,
    age: time.y,
    view: rig.snapshot(),
    marks,
    doors: [...world.doors],
    checkpoints,
  }
}
function snapshotValid(v) {
  return (
    v &&
    Array.isArray(v.position) &&
    v.position.length === 3 &&
    v.position.every(Number.isFinite) &&
    Array.isArray(v.quaternion) &&
    v.quaternion.length === 4 &&
    v.quaternion.every(Number.isFinite) &&
    Number.isFinite(v.fov)
  )
}
function restore(data) {
  if (
    !data ||
    data.schema !== 1 ||
    !data.seedSettings ||
    !Object.hasOwn(climate, data.seedSettings.climate) ||
    !Number.isFinite(data.age) ||
    !snapshotValid(data.view)
  )
    throw Error('Invalid saved city')
  const cfg = { ...defaults }
  for (let k in cfg) {
    const v = data.seedSettings[k]
    if (k === 'climate') cfg[k] = v
    else if (Number.isFinite(v))
      cfg[k] =
        k === 'seed'
          ? Math.trunc(v)
          : k === 'size'
            ? clamp(Math.round(v), 5, 10)
            : clamp(
                v,
                ['trees', 'cars', 'service', 'fauna', 'wind', 'rain', 'snow', 'flood'].includes(k)
                  ? 0
                  : 0.1,
                3,
              )
  }
  seedSettings = cfg
  branch = String(data.name || 'Alder City').slice(0, 60)
  for (let key in defaultOpt)
    if (typeof data.settings?.[key] === typeof defaultOpt[key]) opt[key] = data.settings[key]
  opt.quality = clamp(Math.round(opt.quality), 0, 5)
  opt.fov = clamp(data.view.fov, 16, 96)
  if (!['Adaptive', '720', '1080', '1440', '2160'].includes(opt.resolution)) opt.resolution = 'Adaptive'
  if (!['1280', '1920', '2560', '3840'].includes(opt.shot)) opt.shot = '1920'
  opt.duration = clamp(opt.duration, 0, 86400)
  opt.destination = clamp(opt.destination, 0, MAX)
  for (let [key, lo, hi] of [
    ['speed', 2, 61],
    ['smoothing', 2, 32],
    ['hour', 0, 24],
    ['sound', 0, 1],
    ['forward', 0.1, 16],
    ['reverse', 0.1, 16],
    ['flight', 0, 20],
    ['tourTime', 1, 300],
    ['hold', 0, 60],
    ['patina', 0.25, 1.6],
    ['green', 0.1, 2],
  ])
    opt[key] = clamp(opt[key], lo, hi)
  if (!seasons.includes(opt.season)) opt.season = 'Summer'
  cycleOffset = seasonOffset = 0
  marks = Array.isArray(data.marks)
    ? data.marks.filter((v) => snapshotValid(v.view) && Number.isFinite(v.age)).slice(0, 200)
    : []
  checkpoints = Array.isArray(data.checkpoints) ? data.checkpoints.slice(-50) : []
  sound.volume = clamp(opt.sound)
  world.settings(seedSettings)
  world.doors = new Set((Array.isArray(data.doors) ? data.doors : []).filter(Number.isFinite))
  cancelTour()
  endComparison()
  time.seek(data.age)
  time.rate = 1
  rig.move(data.view, 0, false)
  opt.mode = opt.mode === 'Walk' ? 'Walk' : 'Drone'
  opt.selected = null
  selectedItem = null
  quality()
  updateHUD()
  close()
}
function quality() {
  scale = [0.69, 0.93, 1, 1.12, 1.3, 1.5][opt.quality]
  vis.quality(opt.quality)
  resize()
}
function frame(now) {
  requestAnimationFrame(frame)
  if (document.hidden || rendering || (opt.quality === 0 && last && now - last < 30)) return
  const dt = last ? (now - last) / 1000 : 0
  last = now
  elapsed += dt
  if (dt > 0) deltaAvg = 0.91 * deltaAvg + 0.09 * dt
  frames++
  if (frames % 30 === 0) {
    fps = Math.round(1 / deltaAvg)
    if (opt.resolution === 'Adaptive') {
      let k = clamp(
        scale * (fps < 22 ? 0.84 : fps > 49 ? 1.048 : 1),
        opt.quality === 0 ? 0.4 : 0.52,
        [0.79, 1, 1.16, 1.4, 1.6, 1.9][opt.quality],
      )
      if (Math.abs(k - scale) > 0.022) {
        scale = k
        resize()
      }
    }
  }
  if (!opt.hide) document.body.classList.remove('quiet')
  if (
    opt.hide &&
    !document.body.classList.contains('clean') &&
    !panelName &&
    !compare.active &&
    now - idle > 8200
  )
    document.body.classList.add('quiet')
  if (seq) {
    seq.wait -= dt
    nextAct()
  }
  time.step(dt)
  if (time.done) {
    cycleOffset = seasonOffset = 0
    dirty = true
    check()
    if (!seq) notify('Arrived at ' + pretty(time.y))
    time.done = false
  }
  rig.step(dt, opt.mode === 'Fixed' || (time.active && opt.lock))
  if (frames % 3 === 0 || time.active || dirty || time.done) updateHUD()
  paint()
  dirty = false
  if (opt.auto && now - saving > 21000) {
    saving = now
    check()
    write(state())
  }
}
const heading = (h) => '<h3>' + esc(h) + '</h3>',
  p = (t) => '<p>' + esc(t) + '</p>'
const row = (k, v) => '<div class="row">' + esc(k) + '<strong>' + esc(v) + '</strong></div>'
const btt = (id, s, cl = '') => '<button id="' + id + '" class="' + cl + '">' + esc(s) + '</button>'
const grid = (arr) => '<div class="grid">' + arr.join('') + '</div>'
const input = (id, v, type = 'number', extra = '') =>
  '<input id="' + id + '" type="' + type + '" value="' + esc(v) + '" ' + extra + '>'
const lbl = (title, field) => '<label><span>' + esc(title) + '</span>' + field + '</label>'
const sel = (id, options, value) =>
  '<select id="' +
  id +
  '">' +
  options
    .map(
      (v, i) => '<option value="' + i + '" ' + (v === value ? 'selected' : '') + '>' + esc(v) + '</option>',
    )
    .join('') +
  '</select>'
let bind = []
function field(k, title, options, fn, ctx = opt) {
  let value = ctx[k],
    isSelect = Array.isArray(options) && typeof options[0] === 'string',
    id = 'field' + bind.length
  let html
  if (isSelect) html = sel(id, options, value)
  else if (typeof value === 'boolean')
    html = '<input id="' + id + '" type="checkbox" ' + (value ? 'checked' : '') + '>'
  else if (Array.isArray(options))
    html =
      '<input id="' +
      id +
      '" type="range" min="' +
      options[0] +
      '" max="' +
      options[1] +
      '" step="' +
      options[2] +
      '" value="' +
      value +
      '"><output>' +
      Math.round(value * 100) / 100 +
      '</output>'
  else html = input(id, value, typeof value === 'string' ? 'text' : 'number')
  bind.push(() => {
    const n = el(id)
    n.oninput = () => {
      const v = isSelect
        ? options[+n.value]
        : n.type === 'checkbox'
          ? n.checked
          : typeof value === 'number'
            ? Number(n.value)
            : n.value
      if (n.type === 'range') n.nextSibling.textContent = v
      ctx[k] = v
      dirty = true
      if (fn) fn(v)
    }
  })
  return lbl(title, html)
}
const link = (id, label, cb, cl = 'wide') => {
  bind.push(() => click(id, cb))
  return btt(id, label, cl)
}
const choose = (id, name, cb, s = '', active = false) => {
  bind.push(() => click(id, cb))
  return (
    '<button class="row ' +
    (active ? 'active' : '') +
    '" id="' +
    id +
    '">' +
    esc(name) +
    '<span>' +
    esc(s) +
    '</span></button>'
  )
}
const pick = (id, arr, val, cb, format = (v) => v) =>
  grid(arr.map((v, i) => link(id + i, format(v), () => cb(v), v === val ? 'active' : '')))
function open(name, initial = '', again = false) {
  if (panelName === name && !again) return close()
  if (panelName === 'Inspection' && name !== 'Inspection') close()
  panelName = name
  tab = initial
  bind = []
  panel.hidden = false
  panel.className = 'glass'
  const popup = ['Destination', 'Duration', 'Playback speed'].includes(name)
  if (popup) panel.classList.add('popup')
  if (name === 'Places') panel.classList.add('left')
  $('#phead h2').textContent = name
  const tabs =
    name === 'Settings'
      ? ['Travel', 'Display', 'City', 'Nature', 'Decay', 'Saves']
      : name === 'Places'
        ? ['Views', 'Landmarks', 'Bookmarks']
        : name === 'Camera'
          ? ['Explore', 'Exhibition']
          : name === 'Compare'
            ? ['Dates', 'Style']
            : []
  if (!tab) tab = tabs[0] || ''
  el('tabs').innerHTML = tabs
    .map((str, i) => link('tab' + i, str, () => open(name, str, true), tab === str ? 'active' : ''))
    .join('')
  let html = ''
  if (name === 'Destination') {
    const v = opt.destination
    html =
      '<div class="inline">' +
      input('custom', v < 1 ? day(v) : v, 'number', 'min="0" step="any" aria-label="Elapsed time"') +
      sel('unit', Object.keys(units), v < 1 ? 'Days' : 'Years') +
      '</div>'
    const set = (y, start = false) => {
      if (!Number.isFinite(y) || y < 0 || y > MAX) {
        notify('Choose a date between Day 0 and Year 5,000')
        return
      }
      opt.destination = y
      updateChoice()
      close()
      if (time.active && y === time.y) stop()
      else if (time.active || start) begin(y)
    }
    html += link(
      'apply',
      'Set destination',
      () => set(el('custom').valueAsNumber * Object.values(units)[+el('unit').value]),
      'primary',
    )
    html +=
      heading('Milestones') +
      years
        .map((y, i) => choose('mil' + i, period[i], () => set(y), pretty(y), opt.destination === y))
        .join('')
  } else if (name === 'Duration') {
    function duration(v) {
      if (!Number.isFinite(v) || v < 0 || v > 86400) return notify('Enter up to 86,400 seconds')
      opt.duration = v
      if (time.active) begin(time.target, v)
      updateChoice()
      close()
    }
    html =
      pick('duration', durations, opt.duration, duration, timing) +
      heading('Custom duration') +
      '<div class="inline">' +
      input('seconds', opt.duration, 'number', 'step="any" min="0" aria-label="Seconds"') +
      link('setSec', 'Set seconds', () => duration(el('seconds').valueAsNumber), '') +
      '</div>'
  } else if (name === 'Playback speed') {
    html =
      pick(
        'rate',
        rates,
        time.rate,
        (v) => {
          time.rate = v
          opt.forward = v
          opt.reverse = v
          close()
          updateHUD()
        },
        (v) => v + '×',
      ) + p('1× covers the selected interval in exactly the chosen duration.')
  } else if (name === 'Places') {
    if (tab === 'Views') {
      html = views
        .slice(0, 4)
        .map((v, i) =>
          choose(
            'way' + i,
            v.name,
            () => view(v, opt.flight, ['Drone', 'Walk', 'Drone', 'Drone'][i]),
            ['Skyline', 'Street', 'Inside', 'Close-up'][i],
          ),
        )
        .join('')
      html += choose(
        'underground',
        'Canal garage · P1',
        () => view({ name: 'Canal garage · P1', position: [280, -1.86, 68], target: [267, -2, 39] }),
        'Underground',
      )
      html += link('previous', 'Return to last viewpoint', () => {
        rig.back()
        close()
      })
      html +=
        heading('Camera travel') +
        field('flight', 'Flight time (sec)', [0, 20, 0.5]) +
        p('Change viewpoints without changing the date. Set flight time to zero for an instant move.')
    }
    if (tab === 'Landmarks')
      html = landmarks
        .map((l, i) => choose('site' + i, l.name, () => view(views[i + 4]), String(i + 1).padStart(2, '0')))
        .join('')
    if (tab === 'Bookmarks') {
      const opts = ['Instant', 'Time only', 'Camera only', 'Camera and time']
      html =
        lbl('Name', input('markname', opt.place, 'text', 'maxlength="48"')) +
        link(
          'mark',
          'Save current view and date',
          () => {
            marks.push({ view: rig.snapshot(), age: time.y, name: el('markname').value || pretty(time.y) })
            write(state())
            open('Places', 'Bookmarks', true)
          },
          'primary',
        )
      if (marks.length)
        html +=
          lbl('On select', sel('recall', opts, opts[3])) +
          marks
            .map((m, i) =>
              choose(
                'mark' + i,
                m.name,
                () => {
                  const way = +el('recall').value
                  close()
                  cancelTour()
                  time.stop()
                  if (way !== 1) rig.move(m.view, way ? opt.flight : 0)
                  if (way !== 2) begin(m.age, way ? opt.duration : 0)
                },
                pretty(m.age),
              ),
            )
            .join('') +
          link('playlist', 'Play bookmarks on repeat', () => director(true)) +
          link('remove', 'Remove last bookmark', () => {
            marks.pop()
            write(state())
            open('Places', 'Bookmarks', true)
          })
    }
  } else if (name === 'Camera') {
    if (tab === 'Explore') {
      html =
        pick(
          'm',
          ['Drone', 'Walk', 'Rooftop', 'Orbit', 'Interior', 'Macro', 'Wildlife', 'Fixed'],
          opt.mode,
          (v) => {
            cancelTour()
            rig.mode(v)
            if (v === 'Wildlife' && time.y < 2) notify('More animals appear after the first few years')
            close()
            updateHUD()
          },
        ) +
        heading('Lens and motion') +
        field('fov', 'Field of view', [16, 96, 1], (v) => {
          cam.fov = v
          cam.updateProjectionMatrix()
        }) +
        field('speed', 'Flight speed', [2, 61, 1]) +
        field('smoothing', 'Responsiveness', [2, 32, 1])
      html +=
        link('select', 'Inspect a building or object', () => {
          renderer.domElement.classList.add('inspect')
          close()
          notify('Click an object to inspect it')
        }) +
        link('back', 'Previous viewpoint', () => {
          rig.back()
          close()
        }) +
        link('clean', 'Hide interface  ·  H', toggleClean)
    } else {
      html = p(
        'Visit landmarks and watch the same city grow and recede. The tour repeats until you move or press Stop.',
      )
      html +=
        field('tourPeriods', 'Years, in order') +
        field('tourTime', 'Time-lapse (sec)', [1, 300, 1]) +
        field('hold', 'Hold (sec)', [0, 60, 1]) +
        field('flight', 'Flight (sec)', [0, 20, 0.5]) +
        field('landmarkChance', 'Landmarks', [0, 1, 0.05]) +
        field('wildlife', 'Wildlife visits', [0, 1, 0.05]) +
        field('reverseChance', 'Reverse visits', [0, 1, 0.05])
      html += link(
        'show',
        seq ? 'Stop exhibition' : 'Start exhibition',
        () => {
          if (seq) {
            stop()
            close()
          } else director()
        },
        'primary',
      )
    }
  } else if (name === 'Compare') {
    if (tab === 'Dates') {
      html =
        lbl('First year', input('compA', compare.a, 'number', 'min="0" max="5000" step="any"')) +
        lbl('Second year', input('compB', compare.b, 'number', 'min="0" max="5000" step="any"'))
      bind.push(() => {
        for (let key of ['a', 'b'])
          el('comp' + key.toUpperCase()).oninput = (e) => (compare[key] = clamp(+e.target.value, 0, MAX))
      })
    }
    html += field('mode', 'Comparison', ['Reveal', 'Side by side', 'Ghost'], null, compare)
    if (tab === 'Style') html += field('split', 'Reveal / opacity', [0.01, 0.99, 0.01], null, compare)
    html +=
      link('split', 'Compare dates', comparison, 'primary') +
      link('animate', 'Animate between dates', () => {
        jump(compare.a)
        opt.destination = compare.b
        begin()
      })
    if (compare.active)
      html += link('quit', 'Exit comparison', () => {
        endComparison()
        close()
      })
    html += p(
      'Both views share the camera. Drag the divider to reveal either date. Press P to export the comparison.',
    )
  } else if (name === 'Settings') {
    if (tab === 'Travel') {
      html =
        field('direction', 'Presentation', ['Natural', 'Cinematic']) +
        field('arrival', 'On arrival', ['pause', 'continue'], (v) => (time.arrival = v)) +
        field('loop', 'Loop', ['off', 'ping', 'repeat'], (v) => (time.loop = v))
      html +=
        field('forward', 'Forward rate', [0.25, 8, 0.25], (v) => {
          if (!time.backward) time.rate = v
        }) +
        field('reverse', 'Reverse rate', [0.25, 8, 0.25], (v) => {
          if (time.backward) time.rate = v
        })
      html +=
        field('lock', 'Keep viewpoint fixed') +
        field('days', 'Cycle day and night') +
        field('seasons', 'Cycle seasons') +
        field('slow', 'Slow at local failures') +
        field('green', 'Cinematic plant emphasis', [0.1, 2, 0.1])
      html += field('patina', 'Surface aging contrast', [0.25, 1.6, 0.05])
      html += p(
        'Ping alternates directions. Repeat restarts at your first date. Cinematic mode slows down at nearby building failures. Long trips compress the light and seasons into a few cycles.',
      )
      html +=
        link('century', 'Play to Year 5,000', () => {
          opt.destination = MAX
          begin(MAX, Math.max(1, ((MAX - time.y) / 100) * opt.duration))
        }) +
        link('restore', 'Restore Day 0', () => {
          opt.destination = 0
          begin(0)
        })
    } else if (tab === 'Display') {
      const weatherNames = [
        'Auto',
        'Sunshine',
        'Overcast',
        'Light rain',
        'Rain',
        'Thunderstorm',
        'Fog',
        'Snow',
        'Blizzard',
        'Strong wind',
        'Heat wave',
        'Cold spell',
      ]
      html = lbl('Graphics', sel('quality', preset, preset[opt.quality]))
      bind.push(
        () =>
          (el('quality').onchange = (e) => {
            opt.quality = +e.target.value
            if (opt.quality === 5) opt.shot = '3840'
            quality()
          }),
      )
      html +=
        field('resolution', 'Render height', ['Adaptive', '720', '1080', '1440', '2160'], () => resize()) +
        field('shot', 'Photo width', ['1280', '1920', '2560', '3840']) +
        '<p id="statistics"></p>'
      html +=
        field('weather', 'Weather now', weatherNames) +
        field('hour', 'Hour of day', [0, 23.99, 0.05]) +
        field('season', 'Visual season', seasons) +
        field('hide', 'Hide controls when idle') +
        field('sound', 'Ambient volume', [0, 1, 0.01], (v) => {
          sound.volume = v
          if (sound.enabled) sound.master.gain.value = v
        })
      html += lbl('Local music', '<input id="music" type="file" accept="audio/*">')
      bind.push(
        () =>
          (el('music').onchange = (e) => {
            if (!e.target.files[0]) return
            if (music) {
              music.pause()
              URL.revokeObjectURL(music.src)
            }
            music = new Audio(URL.createObjectURL(e.target.files[0]))
            music.volume = 0.35
            music.loop = true
            music.play().catch(() => notify('Unable to play this file'))
            open('Settings', 'Display', true)
          }),
      )
      if (music)
        html += link('musicToggle', music.paused ? 'Play music' : 'Pause music', () => {
          music.paused ? music.play() : music.pause()
          open('Settings', 'Display', true)
        })
    } else if (tab === 'Saves') html = savePanel()
    else html = simulationPanel()
  } else if (name === 'Inspection') {
    let it = selectedItem,
      obj = it?.owner || world.near
    if (obj) {
      opt.selected = obj
      opt.filter = 'normal'
      opt.xray = false
      html =
        heading(obj.name || obj.zone || 'Observation') +
        row('Component', it?.vehicle || it?.geo || obj.tag) +
        row('Material', it?.mat || 'mixed') +
        '<div id="condition"></div>'
      if (obj.h)
        html +=
          field('filter', 'Overlay', ['normal', 'supports', 'moisture', 'rust', 'plants', 'original']) +
          field('xray', 'Remove covering layers') +
          '<div id="events"></div>'
      html += link('unmask', 'Return to normal view', () => {
        opt.filter = 'normal'
        opt.xray = false
        opt.selected = null
        close()
      })
      html += p('Conditions are estimates from the local climate, construction and exposure model.')
    } else html = p('Click a building to inspect it.')
  } else {
    html =
      heading('Explore') +
      [
        ['Move', 'W A S D'],
        ['Look', 'Drag or arrows'],
        ['Rise / descend', 'E / Q'],
        ['Zoom', 'Wheel'],
        ['Move faster', 'Shift'],
        ['Walk / drone', 'C'],
        ['Open nearby door', 'E or click'],
        ['Inspect object', 'Click'],
        ['Places / bookmarks', 'L'],
        ['Return to last view', 'Backspace'],
        ['Return to avenue', 'Home'],
      ]
        .map((a) => row(...a))
        .join('')
    html +=
      heading('Time and viewing') +
      [
        ['Play / pause', 'Space'],
        ['Reverse', 'R'],
        ['Stop', 'X'],
        ['Compare', 'B'],
        ['Audio', 'M'],
        ['Photograph', 'P'],
        ['Fullscreen', 'F'],
        ['Hide / show controls', 'H'],
        ['Exit panel or tour', 'Esc'],
      ]
        .map((a) => row(...a))
        .join('')
    html += p(
      'Each major tick covers a different span. Drag the ruler for an immediate preview. Select a destination and duration, then press Travel for an animated journey.',
    )
  }
  body.innerHTML = html
  body.scrollTop = 0
  bind.forEach((fn) => fn())
  if (name === 'Inspection') updateInspect()
}
function updateInspect() {
  const o = opt.selected,
    h = o?.h
  if (!el('condition')) return
  const t = time.y,
    wet = h?.moisture ?? world.env.wet,
    pc = (n) => Math.round(clamp(n) * 100) + '%'
  let html =
    row('Moisture exposure', pc(wet * 0.66)) + row('Plant cover', pc(ramp(1, 86, t * world.env.growth)))
  if (h)
    html +=
      row('Original quality', pc(h.q)) +
      row('Structure remaining', pc(integrity(h, t))) +
      row('Electricity', t < o.power ? 'On' : 'Off')
  if (selectedItem?.end) html += row('Component failure', pretty(selectedItem.end))
  if (el('condition').innerHTML !== html) el('condition').innerHTML = html
  if (h && el('events')) {
    const events = h.events
      .filter((e) => e.time <= t)
      .slice(-4)
      .map((e) => row(e.name, pretty(e.time)))
      .join('')
    const log = heading('Recent changes') + (events || p('No structural events yet.'))
    if (el('events').innerHTML !== log) el('events').innerHTML = log
  }
}
function simulationPanel() {
  draft = { ...seedSettings }
  const fieldNames = {
    City: {
      density: 'Building density',
      zoning: 'Downtown extent',
      initial: 'Original age',
      cars: 'Parked vehicles',
      service: 'Utilities',
    },
    Nature: {
      growth: 'Plant growth',
      trees: 'Tree density',
      dispersal: 'Seed dispersal',
      vines: 'Vines',
      fauna: 'Wildlife',
      succession: 'Succession',
      storms: 'Weather frequency',
      rain: 'Rain',
      snow: 'Snow',
      wind: 'Wind',
      temp: 'Temperature',
      flood: 'Flooding',
      erosion: 'Erosion',
    },
    Decay: {
      corrosion: 'Corrosion',
      paint: 'Paint loss',
      wood: 'Wood decay',
      concrete: 'Concrete wear',
      road: 'Pavement wear',
      weakness: 'Structural weakening',
      collapse: 'Collapse rate',
    },
  }
  let html = p(
    'Applying changes creates a new deterministic history at the current date. The previous city goes into the Branch slot.',
  )
  if (tab === 'City')
    html +=
      field('seed', 'World seed', null, null, draft) +
      field('size', 'Half-width in blocks', [5, 10, 1], null, draft)
  if (tab === 'Nature') html += field('climate', 'Climate', Object.keys(climate), null, draft)
  html += Object.entries(fieldNames[tab])
    .map(([k, s]) =>
      field(
        k,
        s,
        [
          ['cars', 'trees', 'rain', 'wind', 'flood', 'fauna', 'snow', 'service'].includes(k) ? 0 : 0.15,
          k === 'density' ? 1.05 : 2.5,
          0.05,
        ],
        null,
        draft,
      ),
    )
    .join('')
  return (
    html +
    link(
      'applyWorld',
      'Apply and branch',
      async () => {
        if (!Number.isSafeInteger(draft.seed) || Math.abs(draft.seed) > 2147483647)
          return notify('Enter a whole-number seed')
        const settings = { ...draft }
        const button = el('applyWorld')
        button.disabled = true
        text('applyWorld', 'Preparing history…')
        const [ok, computed] = await Promise.all([write(state(), 'branch'), mapInBackground(settings)])
        if (!ok) {
          button.disabled = false
          text('applyWorld', 'Apply and branch')
          return notify('Storage unavailable. Export a copy first.')
        }
        seedSettings = settings
        branch = 'Alder · ' + seedSettings.climate + ' · ' + seedSettings.seed
        stop()
        world.settings(seedSettings, computed)
        opt.selected = null
        selectedItem = null
        checkpoints = []
        close()
        notify('Recomputed ' + branch)
        write(state())
      },
      'primary',
    )
  )
}
function savePanel() {
  let html = heading(branch) + field('auto', 'Autosave every 21 seconds')
  const ids = ['city1', 'city2', 'city3', 'branch', 'autosave']
  html += ids
    .map((id, i) => {
      const save = i < 3 || id === 'autosave'
      return (
        '<div class="inline"><span>' +
        (i < 3 ? 'City ' + (i + 1) : i === 3 ? 'Branch' : 'Autosave') +
        '</span>' +
        (save
          ? link(
              'save' + i,
              'Save',
              async () => {
                check()
                notify(
                  (await write(state(), id))
                    ? 'Saved ' + pretty(time.y)
                    : 'Storage unavailable. Use Export world.',
                )
              },
              '',
            )
          : '') +
        link(
          'read' + i,
          'Load',
          async () => {
            let data = await read(id)
            if (!data) return notify('Empty slot')
            try {
              restore(data)
              notify('Restored ' + branch)
            } catch {
              notify('Unable to read this city')
            }
          },
          '',
        ) +
        '</div>'
      )
    })
    .join('')
  html += heading('Portable files')
  const exportJSON = (data, n) =>
    download(new Blob([JSON.stringify(data)], { type: 'application/json' }), 'Entropy-' + n + '.json')
  html += grid([
    link(
      'export',
      'Export world',
      () => {
        const d = state()
        d.history = world.buildings.map((o) => ({
          plan: o.id,
          seed: o.seed,
          x: o.x,
          z: o.z,
          condition: o.h.q,
          events: o.h.events,
        }))
        exportJSON(d, 'world')
      },
      '',
    ),
    link(
      'config',
      'Export settings',
      () => exportJSON({ schema: 1, seedSettings, config: true, settings: state().settings }, 'settings'),
      '',
    ),
  ])
  html += lbl('Import', '<input type="file" accept=".json" id="import">')
  bind.push(
    () =>
      (el('import').onchange = async (e) => {
        try {
          let data = JSON.parse(await e.target.files[0].text())
          if (data.config) data = { ...state(), ...data }
          restore(data)
          notify('Imported ' + branch)
        } catch {
          notify('Choose an ENTROPY world or settings file')
        }
      }),
  )
  html += link('reset', 'New city from Day 0', async () => {
    if (!(await write(state(), 'branch'))) return notify('Storage unavailable. Export first.')
    restore({
      schema: 1,
      name: 'Alder City',
      settings: defaultOpt,
      seedSettings: defaults,
      age: 0,
      marks: [],
      view: { ...rig.snapshot(), fov: 61 },
    })
    view(startView, 0)
    notify('Previous city saved in Branch')
  })
  return html + p('Saves live in this browser. Export a world to transfer it to another device.')
}
function toggleClean() {
  close()
  document.body.classList.toggle('clean')
  if (document.body.classList.contains('clean')) notify('H or double-click to restore controls')
}
function soundToggle() {
  try {
    sound.toggle()
    icon($('#sound i'), sound.enabled ? 'speaker' : 'mute')
    el('sound').classList.toggle('on', sound.enabled)
    notify(sound.enabled ? 'Ambient sound on' : 'Ambient sound off')
  } catch {
    notify('This browser could not start audio')
  }
}
function wire() {
  icons()
  wake()
  const labels = ['0d', '30d', '1y', '10y', '25y', '50y', '100y', '250y', '500y', '1k', '5k']
  el('labels').innerHTML = labels
    .map(
      (s, i) =>
        '<button id="go' +
        i +
        '" style="left:' +
        i * 10 +
        '%" title="' +
        period[i] +
        '">' +
        s +
        '</button>',
    )
    .join('')
  el('ticks').innerHTML = '<b></b>'.repeat(101)
  years.forEach((v, i) => click('go' + i, () => jump(v)))
  el('scrub').oninput = (e) => jump(fromSlider(+e.target.value))
  click('play', play)
  click('reverse', reverse)
  click('stop', stop)
  click('travel', play)
  for (let [id, name] of Object.entries({
    place: 'Places',
    camera: 'Camera',
    duration: 'Duration',
    destination: 'Destination',
    speed: 'Playback speed',
    help: 'Controls',
    settings: 'Settings',
    compare: 'Compare',
  }))
    click(id, () => open(name))
  click('close', close)
  click('photo', photo)
  click('sound', soundToggle)
  click('endCompare', endComparison)
  click('full', async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      notify('Fullscreen is unavailable in this window')
    }
  })
  const divider = $('#divider button')
  divider.onpointerdown = (e) => divider.setPointerCapture(e.pointerId)
  divider.onpointermove = (e) => {
    if (divider.hasPointerCapture(e.pointerId)) {
      compare.split = clamp(e.clientX / innerWidth, 0.01, 0.99)
      el('divider').style.left = compare.split * 100 + '%'
    }
  }
  for (let ev of ['pointermove', 'pointerdown', 'wheel', 'keydown'])
    window.addEventListener(ev, wake, { passive: true })
  let closing = false
  renderer.domElement.addEventListener('pointerdown', () => {
    closing = !!panelName
    if (closing) close()
    if (seq) cancelTour()
  })
  renderer.domElement.ondblclick = () => {
    if (document.body.classList.contains('clean')) toggleClean()
  }
  rig.onPick((x, y) => {
    if (closing || document.body.classList.contains('clean') || compare.active) return
    const hit = world.pick(cam, x, y)
    if (!hit) return
    if (hit.door && rig.door()) return
    renderer.domElement.classList.remove('inspect')
    selectedItem = hit
    open('Inspection', '', true)
  })
  window.addEventListener('keyup', (e) => rig.key(e, false))
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Escape') {
      if (document.body.classList.contains('clean')) toggleClean()
      else if (panelName) close()
      else if (compare.active) endComparison()
      else if (seq) stop()
      else {
        opt.filter = 'normal'
        opt.xray = false
      }
      return
    }
    if (
      (e.target.matches('input,select,textarea') && e.target !== el('scrub')) ||
      e.ctrlKey ||
      e.metaKey ||
      e.altKey
    )
      return
    if (['Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Backspace', 'Home'].includes(e.code))
      e.preventDefault()
    if (e.repeat) return
    if (
      [
        'KeyW',
        'KeyA',
        'KeyS',
        'KeyD',
        'KeyQ',
        'KeyE',
        'ArrowUp',
        'ArrowDown',
        'ArrowLeft',
        'ArrowRight',
      ].includes(e.code)
    )
      cancelTour()
    rig.key(e, true)
    const actions = {
      Space: play,
      KeyX: stop,
      KeyR: reverse,
      KeyB: () => open('Compare'),
      KeyF: () => el('full').click(),
      KeyH: toggleClean,
      KeyL: () => open('Places'),
      KeyM: soundToggle,
      KeyP: photo,
      KeyC: () => {
        rig.mode(opt.mode === 'Walk' ? 'Drone' : 'Walk')
        updateHUD()
      },
      KeyE: () => {
        if (opt.mode === 'Walk' && !rig.door()) notify('Move closer to an entrance')
      },
      Slash: () => open('Controls'),
      Home: () => view(startView, 0),
      Backspace: () => rig.back(),
    }
    actions[e.code]?.()
  })
  window.onresize = () => resize()
  document.addEventListener('visibilitychange', () => {
    last = 0
    if (document.hidden && opt.auto) write(state())
  })
  window.addEventListener('pagehide', () => {
    if (opt.auto) write(state())
  })
}
async function mapInBackground(config) {
  let url, worker, timeout
  try {
    url = URL.createObjectURL(new Blob([__MAP_WORKER__], { type: 'text/javascript' }))
    worker = new Worker(url)
    return await new Promise((resolve, reject) => {
      worker.onmessage = (msg) => resolve(msg.data.world)
      worker.onerror = reject
      worker.postMessage(config)
      timeout = setTimeout(() => resolve(null), 2800)
    })
  } catch {
    return null
  } finally {
    clearTimeout(timeout)
    worker?.terminate()
    if (url) URL.revokeObjectURL(url)
  }
}
function fail(error) {
  console.error(error)
  $('#loading progress').hidden = true
  $('#loading span').textContent =
    'Could not open the 3D view. ' + error.message + ' Check graphics acceleration or reload in WebGL mode.'
  el('loading').classList.remove('done')
  if (!el('retry')) {
    const b = document.createElement('button')
    b.id = 'retry'
    b.className = 'primary'
    b.style.padding = '11px 17px'
    b.textContent = 'Retry with WebGL 2'
    b.onclick = () => {
      const url = new URL(location.href)
      url.searchParams.set('gl', '1')
      location.href = url.href
    }
    el('loading').appendChild(b)
  }
}
async function setup() {
  const options = new URLSearchParams(location.search)
  const lib = parts(),
    saved = read(),
    map = mapInBackground(seedSettings)
  async function init(force) {
    let engine = new T.WebGPURenderer({
      antialias: false,
      forceWebGL: force,
      powerPreference: 'high-performance',
      alpha: false,
    })
    await engine.init()
    return engine
  }
  try {
    renderer = await init(options.has('gl') || !navigator.gpu)
  } catch {
    renderer = await init(true)
  }
  hardware = renderer.backend.isWebGPUBackend ? 'WebGPU' : 'WebGL 2'
  renderer.onDeviceLost = () => fail(new Error('Graphics device lost.'))
  canvasRoot.append(renderer.domElement, composite)
  library = await lib
  vis = optics(scene, renderer)
  world = new World(scene, library, vis, seedSettings, await map)
  rig = cameraRig(cam, renderer.domElement, world, opt, notify)
  wire()
  quality()
  updateChoice()
  const persisted = await saved
  if (persisted && !options.has('new'))
    try {
      restore(persisted)
      notify('Resumed ' + pretty(time.y))
    } catch {
      notify('Starting a fresh city')
    }
  updateHUD()
  paint()
  window.ready = true
  el('loading').classList.add('done')
  if (!persisted)
    text(
      'hint',
      innerWidth < 640
        ? 'Drag left to move   ·   Drag right to look'
        : 'Drag to look   ·   WASD to fly   ·   Scroll to zoom',
    )
  setTimeout(() => text('hint', ''), 5400)
  wake()
  last = 0
  saving = performance.now()
  requestAnimationFrame(frame)
}
setup().catch(fail)
