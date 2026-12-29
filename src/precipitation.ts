import * as T from 'three/webgpu'
import { paint, random } from './utils.ts'
import type { Weather } from './weather.ts'

function rain() {
  return paint(32, 128, (c) => {
    const streak = c.createLinearGradient(0, 0, 0, 128)
    streak.addColorStop(0, '#c6e5ff00')
    streak.addColorStop(0.54, '#b5dfffaa')
    streak.addColorStop(0.89, '#ecfcff')
    streak.addColorStop(1, '#dffaff00')
    c.fillStyle = streak
    c.beginPath()
    c.moveTo(16, 0)
    c.quadraticCurveTo(-4, 128, 16, 128)
    c.quadraticCurveTo(36, 128, 16, 0)
    c.fill()
  })
}

function snow() {
  return paint(96, 96, (c) => {
    c.translate(48, 48)
    c.lineWidth = 8
    c.lineCap = 'round'
    c.strokeStyle = '#effbff'
    c.beginPath()
    for (let i = 0; i < 6; i++) {
      c.moveTo(0, 0)
      c.lineTo(0, 42)
      c.moveTo(-10, 32)
      c.lineTo(0, 22)
      c.lineTo(10, 32)
      c.rotate(Math.PI / 3)
    }
    c.stroke()
  })
}

function hail() {
  return paint(48, 48, (c) => {
    const ice = c.createRadialGradient(17, 13, 4, 24, 24, 22)
    ice.addColorStop(0, '#ffffff')
    ice.addColorStop(0.65, '#c9ecff')
    ice.addColorStop(1, '#72a2da')
    c.fillStyle = ice
    c.beginPath()
    c.arc(24, 24, 22, 0, 2 * Math.PI)
    c.fill()
  })
}

const radius = 70
const span = radius * 2
const wrap = (v: number, center: number) => v - span * Math.round((v - center) / span)

export function precipitation(scene: T.Scene) {
  const rand = random(31415)
  const drops = Array.from({ length: 3600 }, () => ({
    position: new T.Vector3(rand() * span, rand() * span, rand() * span),
    size: 0.65 + rand() * 0.7,
    phase: rand() * 2 * Math.PI,
  }))
  const sprite = (map: T.Texture) =>
    new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, fog: false })
  const streak = sprite(rain())
  const flake = sprite(snow())
  const ice = sprite(hail())
  const field = new T.InstancedMesh(new T.PlaneGeometry(), streak, drops.length)
  field.instanceMatrix.setUsage(T.DynamicDrawUsage)
  field.frustumCulled = false
  field.visible = false
  field.name = 'Precipitation'
  scene.add(field)

  const last = new T.Vector3()
  const center = new T.Vector3()
  const relative = new T.Vector3()
  const view = new T.Quaternion()
  const position = new T.Vector3()
  const matrix = new T.Matrix4()
  const positionScale = new T.Vector3()
  let elapsed = 0

  return (camera: T.Camera, dt: number, weather: Weather | null) => {
    const kind = weather?.kind
    const snowing = kind === 'snow'
    const hailing = kind === 'hail'
    const drizzle = kind === 'drizzle'
    const raining = drizzle || kind === 'rain' || kind === 'thunderstorm'
    if (!weather || !(snowing || hailing || raining)) {
      field.visible = false
      return
    }

    // Move a wrapping volume in front of the camera. Particles within that
    // volume stay in world space while the pilot flies through them.
    elapsed += dt
    center.set(0, 0, -54).applyQuaternion(camera.quaternion).add(camera.position)
    view.copy(camera.quaternion).invert()
    field.position.copy(camera.position)
    field.quaternion.copy(camera.quaternion)
    relative.subVectors(last, camera.position)
    if (!field.visible || !dt || relative.lengthSq() > 18 * 18) relative.set(0, 0, 0)
    else relative.multiplyScalar(1 / dt)
    last.copy(camera.position)

    // North is -Z. A northerly wind blows particles toward +Z.
    const bearing = (weather.windDirection * Math.PI) / 180
    const windX = -Math.sin(bearing) * weather.windSpeed
    const windZ = Math.cos(bearing) * weather.windSpeed
    const fall = snowing ? 3.6 : hailing ? 22 : drizzle ? 8 : 16
    relative.x += windX
    relative.y -= fall
    relative.z += windZ
    relative.applyQuaternion(view)

    const amount = T.MathUtils.clamp(weather.intensity, 0, 1)
    const count = Math.round((drizzle ? 0.6 : 1) * (700 + 2900 * amount))
    field.visible = true
    field.material = snowing ? flake : hailing ? ice : streak
    field.material.opacity = raining ? 0.49 + amount * 0.2 : 0.86
    const projection = camera.projectionMatrix.elements
    const scale = 1.7 / projection[5]
    let visible = 0
    for (let i = 0; i < count; i++) {
      const { position: p, size, phase } = drops[i]
      const drift = snowing ? Math.sin(elapsed * 1.6 + phase) * 1.6 : 0
      p.x = wrap(p.x + (windX + drift) * dt, center.x)
      p.y = wrap(p.y - fall * size * dt, center.y)
      p.z = wrap(p.z + windZ * dt, center.z)
      const edge = radius * radius - p.distanceToSquared(center)
      if (edge <= 0 || p.y < 0) continue

      // Billboard in camera space, with natural perspective and depth tests
      // against both the plane and the world. Fade out before wrapping.
      position.subVectors(p, camera.position).applyQuaternion(view)
      const depth = -position.z
      if (
        depth < 7 ||
        Math.abs(position.x * projection[0]) > depth + 3 ||
        Math.abs(position.y * projection[5]) > depth + 3
      )
        continue
      const fade = Math.min(1, edge / 1600, (depth - 7) / 13)
      const unit = size * scale * fade * (0.38 + depth * 0.009)
      if (raining) {
        // The apparent streak includes the aircraft's forward motion.
        const dx = relative.x + (position.x * relative.z) / depth
        const dy = relative.y + (position.y * relative.z) / depth
        const length = (drizzle ? 0.65 : 1.12) + Math.min(1.1, Math.hypot(dx, dy) * 0.011)
        const width = drizzle ? 0.16 : 0.22
        matrix.makeRotationZ(Math.atan2(dx, -dy))
        matrix.scale(positionScale.set(width * unit, length * unit, 1))
      } else {
        const width = (snowing ? 0.59 : 0.29) * unit
        matrix.makeRotationZ(phase + elapsed * size)
        matrix.scale(positionScale.set(width, width, 1))
      }
      field.setMatrixAt(visible++, matrix.setPosition(position))
    }
    field.count = visible
    field.instanceMatrix.needsUpdate = true
  }
}
