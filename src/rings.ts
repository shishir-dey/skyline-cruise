import * as T from 'three/webgpu'
import type { Place } from './destinations/catalogue'
import { aircraft, type Flight, type Terrain } from './flight'
import { paint } from './utils'

const opening = [280, 525, 778, 1050]
const radius = 34
type Point = [number, number, number]
// Survey routes, in x / altitude / z. A player can join from either direction.
const routes: Point[][] = [
  [
    [286, 254, 5470],
    [-52, 270, 4930],
    [-332, 238, 4520],
    [-670, 150, 3680],
    [-1300, 114, 2100],
    [-1890, 121, 420],
    [-1910, 170, -650],
    [-1350, 215, -1700],
    [-610, 151, -2570],
    [-455, 109, -3700],
    [-330, 84, -4950],
    [-135, 108, -5920],
    [380, 195, -6770],
    [680, 190, -8530],
    [620, 237, -11820],
    [100, 180, -13540],
  ],
  [
    [-1560, 136, 8320],
    [-1020, 115, 8050],
    [-520, 99, 7550],
    [-780, 77, 6760],
    [-980, 91, 5310],
    [-980, 94, 4320],
    [-895, 87, 3210],
  ],
  [
    [1280, 135, 4880],
    [1580, 141, 4470],
    [2080, 154, 3950],
    [2560, 126, 3410],
    [2450, 130, 2440],
    [1690, 137, 1220],
    [1350, 190, 160],
    [840, 305, -596],
    [386, 368, -917],
    [-580, 360, -648],
    [-1000, 215, -120],
  ],
  [
    [-1670, 211, 112],
    [-680, 333, 225],
    [84, 352, 162],
    [820, 304, 244],
    [1280, 182, 895],
  ],
  [
    [-1780, 207, -14370],
    [-1190, 145, -13060],
    [-886, 133, -10340],
    [-770, 142, -8310],
    [-1290, 117, -7100],
    [-2300, 79, -5620],
    [-2580, 102, -4380],
    [-2340, 114, -2250],
  ],
]

function ringGeometry() {
  const geometry = new T.TorusGeometry(radius, 2.35, 10, 96)
  const colors: number[] = []
  const c = new T.Color()
  const uv = geometry.attributes.uv
  for (let i = 0; i < uv.count; i++) {
    const band = (uv.getX(i) * 96) % 12
    const v = Math.cos(uv.getY(i) * Math.PI * 2)
    c.setHex(band <= 1 ? 0xfffce5 : v < -0.5 ? 0xff9225 : v > 0.65 ? 0xffae0e : 0xffdc37)
    if (band > 1 && v > 0 && v < 0.55) c.multiplyScalar(1.7)
    colors.push(c.r, c.g, c.b)
  }
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  return geometry
}

// The first four hoops line up with the runway. The tour course then bends
// around the main landmark and returns over the opposite side of the map.
function tourRoutes(place: Place): Point[][] {
  const turn = place.turn ?? 1
  const loop: Point[] = [
    place.id === 'antarctica' ? [205, 150, 215] : [130, 154, 588],
    [570, 164, 330],
    [820, 144, -380],
    [550, 140, -1170],
    [60, 128, -1610],
    [-540, 141, -1550],
    [-980, 175, -650],
    [-800, 138, 160],
    [-1180, 155, 1080],
    [-2020, 192, 780],
    [-2330, 154, -940],
    [-1850, 208, -2280],
    [-840, 198, -3200],
    [570, 154, -3580],
    [1960, 182, -2890],
    [2600, 222, -1100],
    [2180, 173, 680],
    [1650, 191, 2160],
    [840, 192, 3030],
    [140, 162, 2840],
    [0, 150, 2030],
  ]
  return [loop.map(([x, y, z]) => [x * turn, y, z])]
}

export function rings(scene: T.Group, flight: Flight, terrain: Terrain, ping: () => void, place: Place) {
  const score = document.querySelector('#score')!
  const reward = document.querySelector<HTMLElement>('#reward')!
  const course: {
    p: T.Vector3
    yaw: number
    altitude: number
    clearance: number
    cooldown: number
    last: number
  }[] = []
  function add(p: T.Vector3, yaw: number, clearance = terrain(p.x, p.z, 36) + 45) {
    course.push({ p, yaw, altitude: p.y, clearance, cooldown: 0, last: Infinity })
  }
  for (const d of opening)
    add(
      new T.Vector3(flight.x + Math.sin(flight.yaw) * d, flight.y, flight.z - Math.cos(flight.yaw) * d),
      flight.yaw,
    )
  // At these surveyed openings a query for the highest surface would
  // put the ring on top of the arch. Keep it centered in the passage.
  if (place.arch) add(new T.Vector3(...place.arch), 0, 0)
  for (const route of place.build ? tourRoutes(place) : routes) {
    const path = new T.CatmullRomCurve3(route.map((p) => new T.Vector3(...p)))
    const n = Math.round(path.getLength() / 365)
    for (let i = 0; i <= n; i++) {
      const v = path.getTangentAt(i / n)
      add(path.getPointAt(i / n), Math.atan2(v.x, -v.z))
    }
  }

  const geometry = ringGeometry()
  const material = new T.MeshBasicMaterial({ vertexColors: true })
  const halo = paint(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
    g.addColorStop(0.52, '#ffb20000')
    g.addColorStop(0.75, '#ffc400b0')
    g.addColorStop(0.82, '#ffbd0050')
    g.addColorStop(1, '#ffbe0000')
    c.fillStyle = g
    c.fillRect(0, 0, 128, 128)
  })
  const glow = new T.MeshBasicMaterial({
    map: halo,
    transparent: true,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
    depthWrite: false,
  })
  glow.forceSinglePass = true
  const hoop = new T.InstancedMesh(geometry, material, course.length)
  const light = new T.InstancedMesh(new T.PlaneGeometry(90, 90), glow, course.length)
  const spark = new T.InstancedMesh(
    new T.OctahedronGeometry(1),
    new T.MeshBasicMaterial({ color: 0xffff99 }),
    26,
  )
  for (const m of [hoop, light, spark]) {
    m.frustumCulled = false
    m.count = 0
    scene.add(m)
  }
  const obj = new T.Object3D()
  const hit = new T.Vector3()
  let total = 0,
    flash = -2
  function reset() {
    const ceiling = aircraft[flight.aircraft].ceiling
    for (const gate of course) {
      // Lower high routes for the glider, keeping each hoop clear of roofs.
      gate.p.y = Math.max(gate.clearance, Math.min(gate.altitude, ceiling - 8))
      gate.cooldown = 0
      gate.last = Infinity
    }
    for (const m of [hoop, light, spark]) m.count = 0
    reward.getAnimations().forEach((a) => a.cancel())
    total = 0
    flash = -2
    score.textContent = '0'
  }
  function update(time: number) {
    let count = 0
    const ceiling = aircraft[flight.aircraft].ceiling
    for (const gate of course) {
      const { p, yaw } = gate
      if (p.y > ceiling) continue
      const x = flight.x - p.x,
        y = flight.y - p.y,
        z = flight.z - p.z
      const distance = Math.hypot(x, y, z)
      if (distance > 1290 || gate.cooldown > time) {
        gate.last = Infinity
        continue
      }
      const side = x * Math.sin(yaw) - z * Math.cos(yaw)
      if (distance <= radius + 1 && gate.last !== Infinity && gate.last > 0 !== side > 0) {
        total += 100
        score.textContent = String(total)
        gate.cooldown = time + 12
        hit.copy(p)
        flash = time
        ping()
        reward.animate(
          [
            { opacity: 0, translate: '0 15px' },
            { opacity: 1, offset: 0.2 },
            { opacity: 1, offset: 0.68 },
            { opacity: 0, translate: '0 -46px' },
          ],
          { duration: 880 },
        )
        continue
      }
      gate.last = side
      obj.position.copy(p)
      obj.rotation.set(0, -yaw, time * 0.46, 'YXZ')
      obj.scale.setScalar(1 - T.MathUtils.smoothstep(distance, 895, 1290))
      obj.updateMatrix()
      hoop.setMatrixAt(count, obj.matrix)
      light.setMatrixAt(count++, obj.matrix)
    }
    for (const m of [hoop, light]) {
      m.count = count
      m.instanceMatrix.needsUpdate = true
    }
    const age = (time - flash) * 1.5
    spark.count = age < 1 ? 26 : 0
    for (let i = 0; i < spark.count; i++) {
      const a = i * 2.39996
      obj.position
        .set(Math.cos(a) * (9 + age * 24), Math.sin(a) * (9 + age * 24), 0)
        .applyAxisAngle(T.Object3D.DEFAULT_UP, -flight.yaw)
      obj.position.add(hit)
      obj.rotation.set(a + age * 4, age * 8, age * 5)
      obj.scale.set(0.6, 1.6, 0.6).multiplyScalar(1 - age)
      obj.updateMatrix()
      spark.setMatrixAt(i, obj.matrix)
    }
    spark.instanceMatrix.needsUpdate = true
  }
  return { reset, update }
}
