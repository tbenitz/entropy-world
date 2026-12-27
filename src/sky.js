import * as T from 'three/webgpu'
import {
  attribute,
  uniform,
  texture,
  positionWorld,
  positionLocal,
  cameraPosition,
  normalWorld,
  normalView,
  uv,
  vec3,
  vec4,
  vec2,
  float,
  mix,
  smoothstep,
  sin,
  fract,
  max,
  min,
  abs,
  dot,
  normalize,
  reflect,
  pow,
  floor,
} from 'three/tsl'
import { fieldTexture, leafTexture, signs } from './geometry.js'
import { clamp, ramp, weather } from './history.js'
export const flags = {
  stone: 0,
  iron: 1,
  glass: 2,
  light: 3,
  asphalt: 4,
  soil: 5,
  brick: 6,
  wood: 7,
  skyline: 8,
  water: 9,
  leaf: 10,
  paint: 11,
  rubber: 12,
  cloth: 13,
}
const C = (c) => new T.Color(c),
  V = T.Vector3
export function optics(scene, renderer) {
  const field = fieldTexture(),
    leaf = leafTexture()
  const t = uniform(0),
    wind = uniform(0),
    wet = uniform(0),
    snow = uniform(0),
    haze = uniform(0),
    brightness = uniform(1)
  const skyTop = uniform(C('#5c9ccd')),
    horizon = uniform(C('#ffe5b6')),
    sunPos = uniform(new V()),
    shine = uniform(C('#ffd4a1'))
  const material = (kind) => {
    const mat = new T.MeshStandardNodeMaterial()
    const data = attribute('tint', 'vec4'),
      fx = attribute('surface', 'vec4'),
      code = fx.x,
      age = data.w,
      base = data.rgb
    const is = (i) =>
      float(1)
        .sub(abs(code.sub(i)))
        .saturate()
    const p = positionWorld,
      n = normalWorld
    const world = vec2(p.x.add(p.z.mul(0.74)), p.y.add(p.z.mul(0.76)).sub(p.x.mul(0.37)))
    const tex = (xy) => texture(field, xy)
    const a = tex(world.mul(0.123)),
      b = tex(world.mul(0.476)),
      coarse = tex(world.mul(0.0313))
    const drainage = tex(world.mul(vec2(0.63, 0.027))).r
    const moisture = fx.z.mul(0.34).add(coarse.r.mul(0.46)).add(drainage.mul(0.21)).saturate()
    const threshold = a.r.mul(0.48).add(b.g.mul(0.18)).add(drainage.mul(0.19)).add(coarse.r.mul(0.15))
    let color = base.mul(a.r.mul(0.24).add(0.88)).mul(b.g.sub(0.5).mul(0.17).add(1))
    const grain = tex(world.mul(vec2(0.28, 3.6))).r
    color = color.mul(mix(1, grain.mul(0.86).add(0.57), is(7)))
    const brickY = p.y.mul(7.55),
      brickX = p.x.add(p.z).mul(3.1).add(floor(brickY).mul(0.5))
    const mortar = max(smoothstep(0.9, 0.99, fract(brickY)), smoothstep(0.947, 0.997, fract(brickX)))
      .mul(is(6))
      .mul(smoothstep(56, 12, p.sub(cameraPosition).length()))
    color = mix(color, vec3(0.47, 0.38, 0.29), mortar.mul(0.58))
    const crack = smoothstep(0.34, 0.025, a.b)
      .mul(smoothstep(0.03, 0.52, age.add(is(4).mul(0.11))))
      .mul(smoothstep(0.14, 0.74, a.r.add(age.mul(0.4))))
    const peel = smoothstep(threshold.sub(0.047), threshold.add(0.047), age.mul(0.97))
    const rust = is(1).add(is(11).mul(0.45))
    const oxide = mix(vec3(0.083, 0.041, 0.023), vec3(0.42, 0.109, 0.024), b.r)
    const bare = mix(vec3(0.255, 0.217, 0.163), vec3(0.063, 0.047, 0.031), is(7).add(is(12)))
    color = mix(color, mix(bare, oxide, rust), peel.mul(0.85))
    color = color.mul(float(1).sub(crack.mul(0.88))).mul(float(1).sub(drainage.mul(age).mul(0.53)))
    const moss = smoothstep(0.63, 0.86, moisture.add(a.r.mul(0.47)).add(age.mul(0.51)).sub(0.54))
      .mul(age)
      .mul(fx.z.add(0.17).saturate())
    color = mix(color, vec3(0.089, 0.117, 0.043).mul(a.g.mul(0.91).add(0.27)), moss)
    const fleck = fract(p.y.mul(0.27778)),
      pane = fract(p.x.add(p.z).mul(0.43))
    const cells = smoothstep(0.064, 0.096, fleck)
      .mul(smoothstep(0.99, 0.87, fleck))
      .mul(smoothstep(0.024, 0.059, pane))
    const window = is(2).add(is(8).mul(cells))
    const room = fract(
      sin(
        floor(p.y.mul(0.27778))
          .mul(73.13)
          .add(floor(p.x.add(p.z).mul(0.43)).mul(31.95)),
      ).mul(523.19),
    )
    const view = normalize(p.sub(cameraPosition)),
      reflection = reflect(view, n)
    const fresnel = pow(
      float(1)
        .sub(abs(dot(n, view)))
        .saturate(),
      3,
    )
    const e = mix(horizon, skyTop, smoothstep(0, 0.52, reflection.y)).mul(
      smoothstep(-0.27, 0.38, reflection.y.add(coarse.r.mul(0.13))),
    )
    const glazing = window.mul(age.oneMinus())
    const glint = pow(dot(reflection, sunPos).saturate(), 148).mul(3.6)
    const water = is(9),
      puddle = wet.mul(max(n.y, 0)).mul(smoothstep(0.27, 0.54, coarse.r))
    const mirror = glazing
      .mul(fresnel.mul(0.34).add(room.mul(0.108)).add(0.155))
      .add(water.mul(0.61))
      .add(puddle.mul(0.21))
    const lamps = fx.y.mul(is(3).add(window.mul(smoothstep(0.66, 0.74, room))))
    color = mix(color, vec3(0.016, 0.066, 0.121).mul(room.add(0.48)), glazing.mul(0.94))
    color = color.mul(float(1).sub(puddle.mul(0.31)))
    color = mix(
      color,
      vec3(0.84, 0.88, 0.98),
      snow
        .mul(max(n.y, 0))
        .mul(smoothstep(0.1, 0.52, a.r))
        .saturate(),
    )
    mat.emissiveNode = e
      .mul(mirror)
      .mul(mix(vec3(1), vec3(0.49, 0.78, 1.12), glazing))
      .add(shine.mul(glint).mul(mirror))
      .add(
        mix(vec3(1, 0.543, 0.221), base, is(3))
          .mul(lamps)
          .mul(2.26),
      )
    mat.metalnessNode = is(1).mul(0.48).mul(age.oneMinus()).add(glazing.mul(0.26))
    mat.roughnessNode = float(0.84)
      .sub(is(1).mul(0.31))
      .sub(glazing.mul(0.66))
      .sub(water.mul(0.64))
      .sub(puddle.mul(0.39))
      .clamp(0.085, 1)
    mat.normalNode = normalize(
      normalView.add(vec3(b.g.sub(0.5), a.g.sub(0.5), 0).mul(age.mul(0.13).add(0.043))),
    )
    mat.colorNode = color
    if (kind === 'pane') {
      mat.transparent = true
      mat.opacityNode = age.mul(0.36).add(0.31)
      mat.depthWrite = false
      mat.side = T.DoubleSide
    }
    if (kind === 'leaf' || kind === 'grass') {
      const mask = texture(leaf, uv())
      mat.side = T.DoubleSide
      mat.colorNode = base.mul(kind === 'leaf' ? mask.g.mul(0.94).add(0.24) : uv().y.mul(0.85).add(0.44))
      mat.emissiveNode = mat.colorNode.mul(brightness).mul(0.103)
      mat.normalNode = normalView
      mat.roughnessNode = float(0.94)
      mat.metalnessNode = float(0)
      if (kind === 'leaf') {
        mat.alphaTest = 0.37
        mat.opacityNode = mask.a
      }
      mat.positionNode = positionLocal.add(
        vec3(
          sin(positionLocal.z.mul(0.49).add(t.mul(1.5)))
            .mul(wind)
            .mul(0.057)
            .mul(uv().y),
          0,
          0,
        ),
      )
    }
    if (kind === 'water') {
      const ripple = tex(p.xz.mul(vec2(0.042, 0.32)).add(t.mul(0.014)))
      mat.normalNode = normalize(normalView.add(vec3(ripple.r.sub(0.5), ripple.g.sub(0.5), 0).mul(0.21)))
      mat.colorNode = base.mul(ripple.r.add(0.49))
      mat.emissiveNode = horizon.mul(ripple.r.mul(0.21)).add(shine.mul(glint.mul(ripple.r)))
    }
    return mat
  }
  const mats = {}
  const contact = (mats.contact = new T.MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    fog: true,
  }))
  contact.colorNode = vec3(0.014, 0.009, 0.004)
  contact.opacityNode = smoothstep(0.515, 0.177, uv().sub(0.5).length())
    .mul(attribute('surface', 'vec4').z)
    .mul(0.67)
  const board = (mats.board = new T.MeshStandardNodeMaterial())
  const surface = attribute('surface', 'vec4'),
    ink = texture(signs(), vec2(uv().x, float(15).sub(surface.w).add(uv().y).div(16))).rgb
  board.colorNode = mix(ink, vec3(0.083, 0.068, 0.047), attribute('tint', 'vec4').w)
  board.emissiveNode = ink.mul(surface.y).mul(1.67)
  board.roughness = 0.67
  for (let k of ['main', 'pane', 'leaf', 'grass', 'water']) mats[k] = material(k)
  const sky = new T.MeshBasicNodeMaterial({ side: T.BackSide, depthWrite: false, fog: false })
  let dir = normalize(positionWorld.sub(cameraPosition)),
    elevation = max(dir.y, 0),
    sundot = dot(dir, sunPos).saturate()
  const skyUV = dir.xz
    .div(max(dir.y.add(0.085), 0.04))
    .mul(0.084)
    .add(vec2(t.mul(0.0019), 0))
  const f = texture(field, skyUV),
    g = texture(field, skyUV.mul(2.37).add(t.mul(0.0008)))
  const clouds = f.r.mul(0.72).add(g.r.mul(0.28)).add(haze.mul(0.32))
  const cloudMask = smoothstep(0.52, 0.63, clouds).mul(smoothstep(-0.08, 0.11, dir.y))
  const lum = mix(horizon, skyTop, pow(elevation, 0.36).mul(1.22).saturate()).add(
    shine.mul(pow(sundot, 7)).mul(0.31),
  )
  const silver = mix(
    horizon.mul(1.55),
    skyTop.mul(0.74).add(horizon.mul(0.12)),
    smoothstep(0.61, 0.84, clouds),
  )
  const stars = smoothstep(0.96, 0.99, texture(field, dir.xz.div(dir.y.add(1.2)).mul(2.84)).g)
    .mul(brightness.oneMinus())
    .mul(elevation)
  sky.colorNode = mix(lum, silver, cloudMask)
    .add(
      shine.mul(
        pow(sundot, 135)
          .mul(0.8)
          .add(pow(sundot, 1700))
          .add(smoothstep(0.99991, 0.99998, sundot).mul(8)),
      ),
    )
    .add(stars)
  const dome = new T.Mesh(new T.SphereGeometry(1600, 48, 24), sky)
  dome.frustumCulled = false
  dome.renderOrder = 5
  scene.add(dome)
  const sun = new T.DirectionalLight(),
    hemi = new T.HemisphereLight(0xdce9ff, 0xc3b39e, 1)
  scene.add(sun, sun.target, hemi)
  scene.fog = new T.FogExp2(0xaec6cf, 0.0018)
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.09
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  sun.castShadow = true
  sun.shadow.bias = -0.0002
  sun.shadow.normalBias = 0.14
  sun.shadow.radius = 2
  Object.assign(sun.shadow.camera, { left: -81, right: 81, top: 81, bottom: -81, near: 0.5, far: 495 })
  sun.shadow.camera.updateProjectionMatrix()
  function quality(level) {
    const res = [512, 1536, 2048, 3072, 4096, 4096][level]
    sun.shadow.mapSize.set(res, res)
    if (sun.shadow.map) {
      sun.shadow.map.dispose()
      sun.shadow.map = null
    }
  }
  const stormGeo = new T.BufferGeometry(),
    drop = new Float32Array(2600 * 6)
  stormGeo.setAttribute('position', new T.BufferAttribute(drop, 3))
  const rain = new T.LineSegments(
    stormGeo,
    new T.LineBasicMaterial({ color: 0xdbeeff, transparent: true, opacity: 0.38, depthWrite: false }),
  )
  rain.frustumCulled = false
  scene.add(rain)
  function light(cam, y, opt, config, env, seconds, cycle, season) {
    const w = weather(y, config, env, opt.weather)
    const angle = (opt.hour / 24 + cycle - 0.25) * Math.PI * 2,
      sunY = Math.sin(angle),
      day = ramp(-0.225, 0.25, sunY),
      warm = 1 - ramp(0.08, 0.81, sunY),
      winter = clamp(-Math.cos(season * Math.PI * 2) * 1.9 - 0.91)
    if (opt.weather === 'Auto' && winter > 0) {
      w.snow = w.rain * winter * env.frost
      w.rain *= 1 - winter
    }
    t.value = seconds + cycle * 24 + season * 7
    wind.value = w.wind
    wet.value = w.rain
    snow.value = clamp(w.snow + winter * env.frost * 0.72)
    haze.value = w.cloud
    brightness.value = day
    const v = sunPos.value.set(-Math.cos(angle), sunY, 0.54 * Math.sin(angle + 0.49)).normalize()
    const dim = 1 - w.cloud * 0.69
    skyTop.value
      .copy(C('#07152f'))
      .lerp(C('#145eab').lerp(C('#376499'), warm), day)
      .lerp(C('#85929c').multiplyScalar(0.22 + day * 0.68), w.cloud)
    horizon.value
      .copy(C('#26334e'))
      .lerp(C('#c2dae8').lerp(C('#ffc995'), warm), day)
      .lerp(C('#9fa5a7').multiplyScalar(day * 0.9 + 0.08), w.cloud)
    shine.value
      .copy(C('#ffebc9'))
      .lerp(C('#ff9149'), warm)
      .multiplyScalar(day * dim)
    scene.fog.color.copy(horizon.value)
    scene.fog.density =
      (0.00139 + 0.006 * w.rain + 0.019 * w.fog + 0.007 * w.snow) *
      Math.max(0.57, 1 - cam.position.y * 0.0016)
    dome.position.copy(cam.position)
    sun.target.position.copy(cam.position)
    sun.target.position.y = Math.max(0, cam.position.y - 12)
    sun.target.position.addScaledVector(cam.getWorldDirection(new V()), 31)
    sun.position.copy(sun.target.position).addScaledVector(v, sunY < -0.12 ? -250 : 250)
    sun.intensity = (0.34 + day * 3.85) * (1 - w.cloud * 0.87)
    sun.color.copy(C('#adcbff')).lerp(C('#ffe5cc').lerp(C('#ffba77'), warm), day)
    hemi.color.copy(C('#5578b1')).lerp(C('#d0e4ff'), day)
    hemi.groundColor.copy(C('#534758')).lerp(C('#c7b799'), day)
    hemi.intensity =
      0.29 +
      day * (1.22 + w.cloud * 0.43) +
      w.thunder * Math.pow(Math.max(0, Math.cos(seconds * 0.91)), 220) * 2.3
    rain.visible = w.rain + w.snow > 0.035
    if (rain.visible) {
      const length = w.snow > 0.2 ? 0.062 : 0.58
      const n = Math.floor(clamp(w.rain + w.snow) * 2600)
      rain.position.copy(cam.position)
      rain.material.opacity = w.snow > 0.2 ? 0.9 : 0.27
      for (let i = 0; i < n; i++) {
        const j = i * 6,
          x = ((i * 31.271 + seconds * w.wind * 1.27) % 32) - 16,
          z = ((i * 21.713) % 32) - 16,
          h = 12 - ((i * 19.7 + seconds * (length > 0.1 ? 19 : 2.3)) % 24)
        drop[j] = x
        drop[j + 1] = h
        drop[j + 2] = z
        drop[j + 3] = x - length * 0.14 * w.wind
        drop[j + 4] = h + length
        drop[j + 5] = z
      }
      stormGeo.setDrawRange(0, n * 2)
      stormGeo.attributes.position.needsUpdate = true
    }
    return { ...w, day, season, winter }
  }
  return { mats, light, quality, sun }
}
