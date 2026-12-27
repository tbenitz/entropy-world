// All dates are fractional 365-day years. Epochs and schedules are independent of draw order.
export const years = [0, 30 / 365, 1, 10, 25, 50, 100, 250, 500, 1000, 5000],
  MAX = 5000
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)),
  mix = (a, b, u) => a + (b - a) * u
export function ramp(a, b, x) {
  let t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
export const hash = (n) => {
  n = Math.imul(n ^ (n >>> 16), 0x7feb352d)
  n = Math.imul(n ^ (n >>> 15), 0x846ca68b)
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296
}
export function random(seed) {
  let i = 0
  return () => hash(seed + Math.imul(++i, 1013904223))
}
export const day = (y) => Math.round(365 * y),
  pretty = (y) =>
    y < 1
      ? 'Day ' + day(y)
      : 'Year ' + (Math.round(y * 100) / 100).toLocaleString('en-US', { maximumFractionDigits: 2 })
export const climate = {
  Temperate: [1, 1, 1, 1],
  'Humid subtropical': [1.38, 1.4, 1.24, 0.18],
  Coastal: [1.21, 1.1, 1.94, 0.53],
  Tropical: [1.69, 1.67, 1.59, 0],
  Desert: [0.19, 0.24, 0.4, 0],
  Alpine: [0.91, 0.64, 1.1, 1.89],
  'Cold continental': [0.86, 0.79, 1.21, 1.6],
}
export const defaults = {
  seed: 1729,
  climate: 'Temperate',
  size: 8,
  density: 1,
  zoning: 1,
  initial: 1,
  cars: 1,
  service: 1,
  growth: 1,
  trees: 1,
  dispersal: 1,
  vines: 1,
  fauna: 1,
  succession: 1,
  corrosion: 1,
  paint: 1,
  wood: 1,
  concrete: 1,
  road: 1,
  weakness: 1,
  collapse: 1,
  storms: 1,
  rain: 1,
  snow: 1,
  wind: 1,
  temp: 1,
  flood: 1,
  erosion: 1,
}
export function environment(s) {
  let [w, g, salt, ice] = climate[s.climate]
  let wet = w * (0.43 + 0.57 * s.rain * s.storms),
    frost = (ice * s.snow) / s.temp
  let growth = (0.5 + wet * 0.5) * g * s.growth * s.succession * Math.sqrt(s.temp)
  let exposure = 0.27 + 0.42 * wet + 0.12 * salt + 0.11 * frost + 0.08 * s.wind + 0.07 * (s.flood - 1)
  return {
    wet,
    growth,
    salt,
    frost,
    exposure,
    rates: {
      iron: s.corrosion * salt * (0.4 + 0.6 * wet),
      paint: s.paint * (0.64 + 0.36 * wet) * s.temp,
      wood: s.wood * (0.4 + 0.6 * wet) * s.temp,
      stone: s.concrete * (0.6 + 0.22 * wet + 0.18 * frost),
      asphalt: s.road * (0.45 + 0.23 * wet + 0.21 * frost + 0.11 * s.erosion),
      glass: 0.75 + 0.25 * s.wind,
      cloth: 0.45 + 0.55 * wet,
      rubber: s.temp,
      soil: s.erosion * wet,
      brick: s.concrete * (0.5 + 0.3 * wet + 0.2 * frost),
    },
  }
}
// A structural dependency graph. A lost support shortens each dependent member's remaining life.
export function schedule(id, type, storeys, s, e, low = 0) {
  const r = random(id * 19 + 47),
    timber = type === 'house',
    q = clamp(1.28 - r() * 0.34 - s.initial * r() * 0.22, 0.45, 1.32)
  const moisture = e.wet * (0.68 + 0.56 * r() + low * 0.33 * s.flood)
  const damage =
    (((0.47 + 0.53 * (timber ? e.rates.wood : e.rates.stone)) * (e.exposure + 0.27 * moisture)) / 1.27) *
    s.weakness
  const base =
    ((timber ? 108 : type === 'industrial' ? 168 : 247) * q) / (damage * (0.55 + 0.45 * s.collapse))
  const events = [],
    part = (name, t, parents = [], lag = 0.1) => {
      const time = Math.max(
        0.001,
        parents.reduce((a, p) => Math.min(a, p + lag * base * (0.6 + 0.8 * r())), base * t),
      )
      events.push({ name, time })
      return time
    }
  const glass = part('First broken glazing', (0.021 + 0.071 * r()) / e.rates.glass)
  const roof = part('Roof covering opens', 0.142 + 0.19 * r(), [glass], 0.32)
  const leak = part('Water reaches interior', 0.3 + 0.14 * r(), [roof, glass], 0.19)
  const foundation = part('Footing loss', 2.9 + 3.4 * r())
  const frame = part('Primary supports fail', 1 + 0.63 * r(), [foundation, leak], 1.17)
  const shell = part('Facade strips away', 0.46 + 0.56 * r(), [frame], 0.07)
  const floors = []
  // At each elevation the deck needs the columns below it. Higher exposed floors
  // lose capacity sooner. Bound every lifetime by the previous support, so an
  // unloaded tower never evaluates to a stack of islands when streamed in later.
  let support = frame
  for (let i = 0; i < storeys; i++) {
    const exposure = i / Math.max(1, storeys - 1)
    const col = part(
      'Columns ' + (i + 1),
      (frame / base) * (0.99 - 0.4 * exposure + 0.09 * r()),
      [support],
      0,
    )
    support = part('Floor ' + (i + 1), col / base, [col], 0)
    floors.push(support)
  }
  const truss = part('Roof framing drops', Math.min(0.57 + 0.82 * r(), support / base), [frame, roof], 0.72)
  events.sort((a, b) => a.time - b.time)
  return { id, type, q, moisture, base, glass, roof, leak, foundation, frame, shell, floors, truss, events }
}
export const integrity = (h, y) =>
  clamp(
    1 - 0.6 * ramp(0, h.frame, y) - 0.24 * ramp(h.roof, h.truss, y) - 0.16 * ramp(h.frame, h.foundation, y),
  )
export function supply(x, z, s) {
  const grid = hash(s.seed + Math.floor((x + 224) / 224) * 1357 + Math.floor((z + 112) / 224) * 331)
  return ((0.7 + grid * 15) * (0.6 + 0.4 * s.service)) / 365
}
export function weather(y, s, e, mode = 'Auto') {
  const u = Math.log1p(y * 23),
    v =
      (Math.sin(u * 1.32) +
        0.56 * Math.sin(3.7 * u) +
        0.32 * Math.sin(u * 6.25) +
        0.2 * Math.sin(u * 1.7 + s.seed)) *
      0.47
  let storm = ramp(0.19, 0.63, v * s.storms) * clamp(e.wet, 0, 1.2),
    fog = 0.5 * ramp(-0.42, -0.86, v),
    snow = 0,
    wind = s.wind,
    cloud = ramp(0.02, 0.58, v) * 0.89,
    thunder = 0
  if (mode !== 'Auto') {
    storm = { 'Light rain': 0.37, Rain: 0.78, Thunderstorm: 1 }[mode] || 0
    snow = mode === 'Snow' ? 0.55 : mode === 'Blizzard' ? 1 : mode === 'Cold spell' ? 0.17 : 0
    fog = mode === 'Fog' ? 1 : mode === 'Blizzard' ? 0.82 : mode === 'Heat wave' ? 0.24 : 0
    cloud = mode === 'Overcast' ? 0.87 : Math.max(storm, snow, fog)
    if (mode === 'Strong wind' || mode === 'Blizzard') wind *= 3
  }
  thunder = mode === 'Thunderstorm' ? 1 : mode === 'Auto' ? ramp(0.85, 1, storm) : 0
  return { rain: clamp(storm * s.rain), snow: snow * s.snow, fog, wind, cloud, thunder }
}
// Presentation clocks are separate from historical age. Both end at the saved base light.
export class Travel {
  constructor(y = 0) {
    this.y = y
    this.from = y
    this.to = y
    this.elapsed = 0
    this.duration = 0
    this.rate = 1
    this.active = false
    this.paused = false
    this.sign = 1
    this.loop = 'off'
    this.style = 'Natural'
    this.arrival = 'pause'
    this.done = false
  }
  start(to, duration, style = this.style) {
    this.pace = null
    this.from = this.y
    this.to = clamp(to, 0, MAX)
    this.elapsed = 0
    this.duration = duration
    this.sign = 1
    this.style = style
    this.active = duration > 0 && this.to !== this.from
    this.paused = false
    this.done = !this.active
    if (!this.active) this.y = this.to
  }
  seek(y) {
    this.stop()
    this.y = clamp(y, 0, MAX)
  }
  stop() {
    this.active = this.paused = this.done = false
    this.duration = this.elapsed = 0
    this.from = this.to = this.y
  }
  get target() {
    return this.sign === 1 ? this.to : this.from
  }
  get backward() {
    return this.sign * (this.to - this.from) < 0
  }
  get progress() {
    return this.duration ? clamp(this.elapsed / this.duration) : 0
  }
  reverse() {
    if (this.active) {
      this.sign *= -1
      this.paused = false
    }
  }
  step(dt) {
    this.done = false
    if (!this.active || this.paused || dt <= 0) return
    const d = this.duration
    this.elapsed += dt * this.sign * this.rate
    if (this.elapsed >= d || this.elapsed <= 0) {
      if (this.loop === 'ping') {
        let p = ((this.elapsed % (2 * d)) + 2 * d) % (2 * d)
        if (p === 0) this.sign = 1
        else if (p === d) this.sign = -1
        else if (p > d) this.sign *= -1
        this.elapsed = p > d ? 2 * d - p : p
      } else if (this.loop === 'repeat') this.elapsed = ((this.elapsed % d) + d) % d
      else {
        this.y = this.target
        this.active = false
        this.done = true
        this.elapsed = clamp(this.elapsed, 0, d)
        if (this.arrival === 'continue' && this.y > 0 && this.y < MAX) {
          const end = this.backward ? 0 : MAX
          this.start(end, (Math.abs(end - this.y) * d) / Math.max(0.001, Math.abs(this.to - this.from)))
        }
        return
      }
    }
    let t = this.progress
    if (this.pace) {
      this.y = this.pace(t)
      return
    }
    if (this.style === 'Cinematic') {
      // Spend more screen time at the age of the city's first large failures.
      const range = Math.abs(this.to - this.from),
        power = clamp(Math.log10(range + 1) * 0.73, 1, 2.8)
      let u = this.to > this.from ? t : 1 - t
      u = u ** power
      t = this.to > this.from ? u : 1 - u
    }
    this.y = mix(this.from, this.to, t)
  }
}
// End-to-end sampled ballistic fall, with two smaller bounces, in a stretched time-lapse window.
// Seeking back along the same timeline restores the same height, angle and horizontal drift.
export function impact(t) {
  if (t <= 0) return 0
  if (t >= 1) return 1
  if (t < 0.72) return (t / 0.72) ** 2
  const u = t < 0.91 ? (t - 0.72) / 0.19 : (t - 0.91) / 0.09
  return 1 - 4 * u * (1 - u) * (t < 0.91 ? 0.069 : 0.014)
}
export function plantLife(age, start, rate, j) {
  let t = (age - start) * rate
  if (t <= 0) return 0
  const generation = 123 + hash(j) * 237
  t %= generation
  return (
    (0.12 * ramp(0, 3, t) + 0.88 * ramp(1, 27 + hash(j + 8) * 23, t)) *
    (1 - ramp(generation - 12, generation, t))
  )
}
// Build a monotone, invertible age map for cinematic viewing. Each local event adds some
// screen time in its neighbourhood. Endpoints and total wall-clock duration are invariant.
export function paceMap(from, to, schedules, vegetation = 1) {
  const low = Math.min(from, to),
    high = Math.max(from, to),
    span = high - low
  if (!span) return null
  const bins = 384,
    a = new Float64Array(bins + 1),
    weight = new Float64Array(bins)
  for (let i = 0; i < bins; i++) {
    const y = low + (span * (i + 0.5)) / bins
    weight[i] = 1 + Math.min(22, span / 58) * Math.exp(-y / 54) * vegetation
  }
  for (const s of schedules) {
    for (const event of s.events) {
      if (event.time < low || event.time > high || event.name.startsWith('Columns')) continue
      const scale = event.name.startsWith('Floor') ? 0.18 : 1
      const center = ((event.time - low) / span) * bins,
        spread = clamp(((event.time * 0.048) / span) * bins, 1.6, 22)
      for (
        let i = Math.max(0, Math.floor(center - 2 * spread));
        i < Math.min(bins, Math.ceil(center + 2 * spread));
        i++
      ) {
        weight[i] += (scale * Math.exp(-(((i - center) / spread) ** 2)) * 9) / Math.max(2, schedules.length)
      }
    }
  }
  for (let i = 1; i <= bins; i++) a[i] = a[i - 1] + weight[i - 1]
  return (p) => {
    if (p <= 0) return from
    if (p >= 1) return to
    const t = (from < to ? p : 1 - p) * a[bins]
    let l = 0,
      r = bins
    while (r - l > 1) {
      let m = (l + r) >> 1
      if (a[m] <= t) l = m
      else r = m
    }
    return low + (span * (l + (t - a[l]) / weight[l])) / bins
  }
}
