// Original synthesized ambience. The output clock never follows the simulation's timescale.
import { clamp, hash } from './history.js'
export class FieldSound {
  enabled = false
  volume = 0.28
  next = 0
  init() {
    const c = (this.c = new AudioContext()),
      master = (this.master = c.createGain())
    master.gain.value = this.volume
    master.connect(c.destination)
    this.room = c.createConvolver()
    const impulse = c.createBuffer(2, c.sampleRate * 1.12, c.sampleRate)
    for (let i = 0; i < 2; i++) {
      const a = impulse.getChannelData(i)
      for (let j = 0; j < a.length; j++) a[j] = (Math.random() - 0.5) * (1 - j / a.length) ** 3
    }
    this.room.buffer = impulse
    this.echo = c.createGain()
    this.echo.gain.value = 0
    this.room.connect(this.echo).connect(master)
    const n = (this.noise = c.createBuffer(1, 4 * c.sampleRate, c.sampleRate)),
      data = n.getChannelData(0)
    for (let j = 0; j < data.length; j++) data[j] = Math.random() * 2 - 1
    this.layers = {}
    for (let [key, freq, type] of [
      ['wind', 420, 'lowpass'],
      ['rain', 3600, 'highpass'],
      ['river', 860, 'bandpass'],
      ['leaves', 4300, 'bandpass'],
      ['crickets', 6200, 'bandpass'],
      ['motor', 72, 'sine'],
    ]) {
      const gain = c.createGain()
      gain.gain.value = 0
      gain.connect(master)
      gain.connect(this.room)
      const filter = c.createBiquadFilter()
      if (type === 'sine') {
        const node = c.createOscillator()
        node.frequency.value = freq
        node.connect(gain)
        node.start()
      } else {
        const src = c.createBufferSource()
        src.buffer = n
        src.loop = true
        filter.type = type
        filter.frequency.value = freq
        filter.Q.value = key === 'crickets' ? 67 : 0.82
        src.connect(filter).connect(gain)
        src.start(0, 4 * Math.random())
      }
      this.layers[key] = { gain: gain.gain, filter }
    }
  }
  toggle() {
    if (!this.c) this.init()
    this.enabled = !this.enabled
    if (this.enabled) {
      this.c.resume()
      this.master.gain.setTargetAtTime(this.volume, this.c.currentTime, 0.14)
    } else this.master.gain.setTargetAtTime(0, this.c.currentTime, 0.08)
  }
  call(f, until, vol, dur, pan = 0, noise = false, delay = 0) {
    const c = this.c,
      t = c.currentTime + delay,
      s = noise ? c.createBufferSource() : c.createOscillator(),
      g = c.createGain(),
      p = c.createStereoPanner()
    if (noise) {
      s.buffer = this.noise
      const b = c.createBiquadFilter()
      b.frequency.value = f
      b.frequency.exponentialRampToValueAtTime(until, t + dur)
      s.connect(b).connect(g)
    } else {
      s.frequency.value = f
      s.frequency.exponentialRampToValueAtTime(until, t + dur)
      s.connect(g)
    }
    p.pan.value = clamp(pan, -1, 1)
    g.connect(p).connect(this.master)
    p.connect(this.room)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(vol, t + 0.018)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    s.start(t)
    s.stop(t + dur + 0.05)
  }
  update(pos, y, sky, world, inside) {
    if (!this.enabled) return
    const t = this.c.currentTime,
      life = clamp(y / 31) * world.s.fauna,
      day = sky.day
    const power = world.near?.power || 0.02
    const levels = {
      wind: (0.29 + 0.13 * Math.cos(0.44 * t)) * sky.wind,
      rain: sky.rain * 0.18,
      leaves: life * (0.02 + 0.013 * Math.sin(t * 0.76)),
      river: clamp(1 - Math.abs(pos.x - 392) / 85) * 0.26,
      motor: y < power ? 0.05 : 0,
      crickets: life * (1 - day) * 0.39,
    }
    this.echo.gain.setTargetAtTime(inside ? 0.41 : 0.05, t, 0.45)
    for (let k in levels) this.layers[k].gain.setTargetAtTime(levels[k] * (inside ? 0.35 : 1), t, 0.5)
    if (t < this.next) return
    const r = Math.random(),
      pan = r * 2 - 1
    if (sky.thunder && r < 0.34) this.call(215, 36, 1, 3.7, pan, true)
    else if (inside && sky.rain > 0.17) this.call(835, 573, 0.1, 0.184, pan)
    else if (r < day * (0.21 + life * 0.55)) {
      let f = 2240 + r * 1740
      this.call(f, f * 1.47, 0.053, 0.23, pan)
      this.call(f * 1.27, f * 0.94, 0.064, 0.24, pan, false, 0.19)
    } else if (y > 14 && y < 366) {
      this.call(199, 97, 0.035, 0.97, pan)
      this.call(420, 62, 0.29, 1.35, pan, true, 0.31)
    }
    this.next = t + 1.7 + Math.random() * 3.7
  }
}
