import * as T from 'three/webgpu'
import { clamp, mix, ramp } from './history.js'
import { views, homeView, macroView } from './map.js'
const V = T.Vector3,
  dir = new V(),
  side = new V(),
  delta = new V(),
  up = new V(0, 1, 0),
  goal = new V()
export function cameraRig(cam, canvas, world, opt, notify) {
  const keys = new Set(),
    vel = new V(),
    home = views[0],
    aim = new T.PerspectiveCamera()
  let mouse = null,
    travel = null,
    old = null,
    picked = null,
    free = true,
    pitch = 0,
    yaw = 0,
    center = new V(0, 26, 0),
    targetDeer
  cam.rotation.order = 'YXZ'
  const sync = () => {
    pitch = cam.rotation.x
    yaw = cam.rotation.y
  }
  const snapshot = () => ({
    position: cam.position.toArray(),
    quaternion: cam.quaternion.toArray(),
    fov: cam.fov,
    name: opt.place,
  })
  function pose(view) {
    aim.position.fromArray(view.position)
    if (view.quaternion) aim.quaternion.fromArray(view.quaternion)
    else aim.lookAt(...view.target)
    return aim
  }
  function move(view, duration = 0, store = true) {
    if (store) old = snapshot()
    const dest = pose(view)
    opt.place = view.name || 'Saved viewpoint'
    center.fromArray(view.target || [view.position[0], 0, view.position[2] - 30])
    if (duration > 0) {
      travel = {
        start: snapshot(),
        end: view,
        q: dest.quaternion.clone(),
        elapsed: 0,
        duration,
        arc: Math.min(137, cam.position.distanceTo(dest.position) * 0.36),
      }
    } else {
      travel = null
      cam.position.copy(dest.position)
      cam.quaternion.copy(dest.quaternion)
      sync()
      vel.set(0, 0, 0)
      if (view.fov) {
        cam.fov = opt.fov = view.fov
        cam.updateProjectionMatrix()
      }
    }
  }
  function mode(name) {
    opt.mode = name
    vel.set(0, 0, 0)
    travel = null
    if (name === 'Walk') {
      old = snapshot()
      if (cam.position.y > 13) cam.position.y = 1.8
      cam.position.y = world.floor(cam.position)
      sync()
      pitch = clamp(pitch, -0.3, 0.3)
      notify('WASD to walk   ·   E to open a door   ·   C for drone')
    }
    if (name === 'Rooftop') {
      move({ name: 'City overlook', position: [-124, 127, 182], target: [0, 29, -44] }, 2.6)
    }
    if (name === 'Interior') move(homeView, 2.7)
    if (name === 'Macro') {
      cam.fov = opt.fov = 38
      cam.updateProjectionMatrix()
      move(macroView, 2.2)
    }
    if (name === 'Fixed') {
      sync()
    }
    if (name === 'Orbit') {
      const direction = cam.getWorldDirection(new V()),
        dist = Math.max(24, cam.position.y * 1.43)
      center.copy(cam.position).addScaledVector(direction, dist)
    }
    if (name === 'Wildlife') targetDeer = null
  }
  function cancel() {
    if (!free && opt.mode !== 'Fixed') return
    travel = null
    if (opt.mode !== 'Walk' && opt.mode !== 'Drone') opt.mode = 'Drone'
  }
  canvas.onpointerdown = (e) => {
    if (e.button > 0) return
    mouse = { x: e.clientX, y: e.clientY, dx: 0, dy: 0 }
    canvas.setPointerCapture(e.pointerId)
  }
  canvas.onpointermove = (e) => {
    if (!mouse || !free) return
    let dx = e.clientX - mouse.x,
      dy = e.clientY - mouse.y
    mouse.x = e.clientX
    mouse.y = e.clientY
    mouse.dx += Math.abs(dx)
    mouse.dy += Math.abs(dy)
    if (mouse.dx + mouse.dy > 4) {
      cancel()
      if (e.pointerType === 'touch' && e.clientX < innerWidth * 0.33) {
        mouse.vx = clamp((mouse.vx || 0) + dx / 70, -1, 1)
        mouse.vz = clamp((mouse.vz || 0) - dy / 70, -1, 1)
      } else {
        yaw -= (dx * 0.0035 * cam.fov) / 62
        pitch = clamp(pitch - (dy * 0.0035 * cam.fov) / 62, -1.52, 1.52)
      }
    }
  }
  canvas.onpointerup = (e) => {
    if (mouse && mouse.dx + mouse.dy < 5 && picked)
      picked((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2)
    mouse = null
  }
  canvas.onpointercancel = () => (mouse = null)
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (free) {
        cam.fov = opt.fov = clamp(cam.fov + e.deltaY * 0.037, 16, 96)
        cam.updateProjectionMatrix()
      }
    },
    { passive: true },
  )
  function key(e, on) {
    if (!on) keys.delete(e.code)
    else if (
      !e.ctrlKey &&
      !e.altKey &&
      !e.metaKey &&
      [
        'KeyW',
        'KeyS',
        'KeyA',
        'KeyD',
        'KeyQ',
        'KeyE',
        'Space',
        'ArrowUp',
        'ArrowDown',
        'ArrowLeft',
        'ArrowRight',
        'ShiftLeft',
        'ShiftRight',
      ].includes(e.code)
    ) {
      if (e.code !== 'Space') cancel()
      keys.add(e.code)
    }
  }
  window.addEventListener('blur', () => {
    keys.clear()
    mouse = null
  })
  function door() {
    const it = world.walls.find(
      (i) =>
        i.door &&
        Math.hypot(i.x - cam.position.x, i.z - cam.position.z) < 3.1 &&
        Math.abs(i.y - cam.position.y) < 3,
    )
    if (!it) return false
    const id = it.owner.seed
    if (world.doors.has(id)) world.doors.delete(id)
    else world.doors.add(id)
    notify(world.doors.has(id) ? 'Door open' : 'Door closed')
    return true
  }
  function step(dt, locked) {
    free = !locked
    if (travel) {
      const p = travel,
        t = clamp((p.elapsed += dt) / p.duration),
        u = ramp(0, 1, t)
      cam.position.fromArray(p.start.position).lerp(goal.fromArray(p.end.position), u)
      cam.position.y += Math.sin(u * Math.PI) * p.arc
      cam.quaternion.fromArray(p.start.quaternion).slerp(p.q, u)
      if (p.end.fov) {
        cam.fov = opt.fov = mix(p.start.fov, p.end.fov, u)
        cam.updateProjectionMatrix()
      }
      sync()
      if (t >= 1) travel = null
      return
    }
    if (locked) {
      vel.set(0, 0, 0)
      sync()
      return
    }
    const step = Math.min(dt, 0.085),
      speed = opt.speed * (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 3.8 : 1),
      walk = opt.mode === 'Walk'
    if (opt.mode === 'Orbit') {
      cam.position
        .sub(center)
        .applyAxisAngle(up, (step * 0.069 * speed) / 12)
        .add(center)
      cam.lookAt(center)
      sync()
      return
    }
    if (opt.mode === 'Wildlife' && world.animals?.length) {
      const match = world.animals.reduce((a, b) =>
        goal.fromArray(a).distanceToSquared(targetDeer || cam.position) <
        goal.fromArray(b).distanceToSquared(targetDeer || cam.position)
          ? a
          : b,
      )
      targetDeer = goal.fromArray(match).clone()
      cam.position.lerp(goal.add(new V(6, 3, 8)), 1 - Math.exp(-1.8 * step))
      cam.lookAt(targetDeer)
      sync()
      return
    }
    const axis = (a, b) => Number(keys.has(a)) - Number(keys.has(b))
    yaw += axis('ArrowLeft', 'ArrowRight') * step * 1.35
    pitch = clamp(pitch + axis('ArrowUp', 'ArrowDown') * step, -1.56, 1.56)
    const smooth = 1 - Math.exp(-step * opt.smoothing)
    cam.rotation.x = mix(cam.rotation.x, pitch, smooth)
    cam.rotation.y = mix(cam.rotation.y, yaw, smooth)
    cam.getWorldDirection(dir)
    if (walk) dir.y = 0
    dir.normalize()
    side.crossVectors(dir, up).normalize()
    delta
      .copy(dir)
      .multiplyScalar(axis('KeyW', 'KeyS') + (mouse?.vz || 0))
      .addScaledVector(side, axis('KeyD', 'KeyA') + (mouse?.vx || 0))
    if (!walk) delta.y += axis('KeyE', 'KeyQ')
    delta.clampLength(0, 1).multiplyScalar(walk ? speed * 0.27 : speed)
    vel.lerp(delta, smooth)
    const p = cam.position,
      max = world.s.size * 112 - 5
    for (let k of ['x', 'z']) {
      const old = p[k]
      p[k] = clamp(old + vel[k] * step, -max, max)
      if (walk && world.collide(p)) p[k] = old
    }
    if (walk) {
      p.y = mix(p.y, world.floor(p), 1 - Math.exp(-step * 10))
      if (world.collide(p)) {
        for (let r = 0.3; r < 4; r += 0.4)
          for (let a = 0; a < 6.2; a += 0.64) {
            goal.copy(p)
            goal.x += Math.sin(a) * r
            goal.z += Math.cos(a) * r
            if (!world.collide(goal)) {
              p.copy(goal)
              return
            }
          }
        mode('Drone')
      }
    } else p.y = clamp(p.y + vel.y * step, world.garage(p) === null ? 0.38 : -3.15, 435)
  }
  move(home, 0, false)
  return {
    move,
    mode,
    step,
    key,
    door,
    snapshot,
    back: () => old && move(old, 1.7),
    onPick: (fn) => (picked = fn),
    get traveling() {
      return !!travel
    },
  }
}
