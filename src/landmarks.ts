import * as T from 'three/webgpu'

// Positions in the same rotated, metre-based grid as the OSM tiles.
export const exclusions: [number, number, number][] = [
  [3, -2, 49],
  [591, -732, 33],
  [-118, 4568, 45],
]

type Point = [number, number, number]
type Section = Point[]
type Zone = [number, number, number, number, number]
const { PI, sin, cos } = Math
const heightScale = 1.13
const stone = 0xffdfa2,
  cream = 0xffedc8,
  silver = 0xd9eff6,
  ink = 0x344e69
const corners = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
]
const palette = new Map<number, number[]>()

function rectangle(w: number, d: number, y: number, x = 0, z = 0): Section {
  return corners.map(([u, v]) => [x + (w * u) / 2, y, z + (d * v) / 2])
}

function circle(x: number, y: number, z: number, radius: number, n = 12): Section {
  return Array.from({ length: n }, (_, i) => {
    const a = (2 * PI * i) / n
    return [x + radius * sin(a), y, z + radius * cos(a)]
  })
}

function between(a: Point, b: Point, t: number): Point {
  return [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1]), a[2] + t * (b[2] - a[2])]
}

// Bake the trim, glazing, and structures into a single static draw per landmark.
// Individual tiers keep their own lightweight collision volumes.
class Model {
  private vertices: number[] = []
  private colors: number[] = []
  private zones: Zone[] = []

  face(color: number, ...polygon: Point[]) {
    if (!palette.has(color)) palette.set(color, new T.Color(color).toArray())
    const rgb = palette.get(color)!
    for (let i = 2; i < polygon.length; i++) {
      this.vertices.push(...polygon[0], ...polygon[i - 1], ...polygon[i])
      this.colors.push(...rgb, ...rgb, ...rgb)
    }
  }

  wall(a: Section, b: Section, color: number) {
    for (let i = 0; i < a.length; i++) {
      const j = (i + 1) % a.length
      this.face(color, a[i], a[j], b[j], b[i])
    }
  }

  box(color: number, x: number, base: number, z: number, w: number, h: number, d: number) {
    const a = rectangle(w, d, base, x, z)
    const b = rectangle(w, d, base + h, x, z)
    this.face(color, ...a)
    this.wall(a, b, color)
    this.face(color, ...b)
  }

  drum(color: number, x: number, y: number, z: number, r: number, h: number, tip = r, sides = 12) {
    const a = circle(x, y, z, r, sides)
    const b = circle(x, y + h, z, tip, sides)
    this.face(color, ...a)
    this.wall(a, b, color)
    this.face(color, ...b)
  }

  rod(color: number, a: Point, b: Point, r: number, end = r, sides = 5) {
    const axis = new T.Vector3(...b).sub(new T.Vector3(...a)).normalize()
    const u = new T.Vector3(0, 1, 0)
    if (Math.abs(axis.y) > 0.95) u.set(0, 0, 1)
    u.cross(axis).normalize()
    const v = new T.Vector3().crossVectors(u, axis)
    const ring = (p: Point, radius: number) =>
      Array.from({ length: sides }, (_, i) => {
        const angle = (2 * PI * i) / sides
        return new T.Vector3(...p)
          .addScaledVector(u, radius * cos(angle))
          .addScaledVector(v, radius * sin(angle))
          .toArray()
      })
    this.wall(ring(a, r), ring(b, end), color)
  }

  zone(x: number, z: number, w: number, d: number, top: number) {
    this.zones.push([x, z, w / 2, d / 2, top * heightScale])
  }

  build(scene: T.Scene, name: string, x: number, z: number, yaw = 0) {
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute(this.vertices, 3))
    geometry.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3))
    geometry.computeVertexNormals()
    geometry.computeBoundingSphere()
    const mesh = new T.Mesh(geometry, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }))
    mesh.name = name
    mesh.position.set(x, 0, z)
    mesh.rotation.y = yaw
    mesh.scale.y = heightScale
    mesh.castShadow = mesh.receiveShadow = true
    scene.add(mesh)

    const c = cos(yaw),
      s = sin(yaw)
    const limit = geometry.boundingSphere!.radius + 20
    const zones = this.zones
    return (px: number, pz: number, r: number) => {
      const dx = px - x,
        dz = pz - z
      if (Math.abs(dx) > limit || Math.abs(dz) > limit) return 0
      const u = dx * c - dz * s,
        v = dx * s + dz * c
      let height = 0
      for (const [cx, cz, rx, rz, top] of zones) {
        if (Math.abs(u - cx) <= rx + r && Math.abs(v - cz) <= rz + r) height = Math.max(top, height)
      }
      return height
    }
  }
}

function freedomTower() {
  const m = new Model()
  m.box(0x91afc3, 0, 0, 0, 73, 58, 73)
  for (let i = -34; i <= 34; i += 4) {
    for (const side of [-1, 1]) {
      m.box(silver, i, 1, side * 36.5, 1, 57, 1.4)
      m.box(silver, side * 36.5, 1, i, 1.4, 57, 1)
    }
  }
  m.box(0xbed7dc, 0, 57, 0, 74, 2, 74)

  // A square at street level changes to a diamond at the crown. Alternating
  // triangular panes pick up different slices of warm sky and blue water.
  const feet = rectangle(73, 73, 59)
  const peaks: Point[] = [
    [0, 417, -36.5],
    [36.5, 417, 0],
    [0, 417, 36.5],
    [-36.5, 417, 0],
  ]
  const glass = [0x5ba4c7, 0x86c7dc, 0x559dc0, 0x8cd1e7, 0x69b4d7, 0xa0d7e3, 0x478eb3, 0x79b9d6]
  function pane(a: Point, b: Point, c: Point, d: Point, color: number) {
    const tint = new T.Color(color)
    const shadow = new T.Color(0x245985)
    const glow = new T.Color(0xfff3c9)
    const tintAt = (v: number) =>
      tint
        .clone()
        .lerp(shadow, (1 - v) * 0.53)
        .lerp(glow, v ** 4 * 0.28)
    for (let i = 0; i < 70; i++) {
      const bottom = i / 70,
        line = (i + 0.82) / 70,
        top = (i + 1) / 70
      const band = (u: number, v: number, shade: number) =>
        m.face(shade, between(a, c, u), between(b, d, u), between(b, d, v), between(a, c, v))
      band(bottom, line, tintAt(bottom).getHex())
      band(
        line,
        top,
        tintAt(bottom)
          .multiplyScalar(i % 14 ? 0.72 : 0.44)
          .getHex(),
      )
    }
  }
  for (let i = 0; i < 4; i++) {
    const prev = (i + 3) % 4
    pane(feet[i], feet[(i + 1) % 4], peaks[i], peaks[i], glass[2 * i])
    pane(feet[i], feet[i], peaks[prev], peaks[i], glass[2 * i + 1])
    m.rod(silver, feet[i], peaks[i], 0.95)
    m.rod(silver, feet[i], peaks[prev], 0.95)
    m.rod(silver, peaks[prev], peaks[i], 1.6)
    m.rod(0xabc4d6, peaks[i], [0, 454, 0], 0.44)
  }
  m.face(ink, ...peaks)
  m.drum(0x5d839f, 0, 417, 0, 19, 13, 15)
  for (const y of [418, 424, 430]) m.drum(silver, 0, y, 0, 22, 1.6)
  m.drum(ink, 0, 430, 0, 5.2, 51, 3.2)
  m.drum(silver, 0, 480, 0, 3.5, 56, 1.35)
  for (let y = 439; y < 522; y += 13) m.drum(0xc5dbe5, 0, y, 0, y < 480 ? 6 : 4, 2.4)
  m.drum(0xf65637, 0, 536, 0, 1.55, 5)
  m.zone(0, 0, 73, 73, 417)
  m.zone(0, 0, 36, 36, 430)
  m.zone(0, 0, 8, 8, 541)
  return m
}

// A continuous vertical window recess and short spandrels give the towers
// their Art Deco fluting without a separate box for every window.
function tier(m: Model, y: number, top: number, w: number, d: number, wall: number, windows: number) {
  m.zone(0, 0, w, d, top)
  m.box(wall, 0, y, 0, w, top - y, d)
  m.box(cream, 0, top - 1.4, 0, w + 1.6, 1.4, d + 1.6)
  for (let side = 0; side < 4; side++) {
    const width = side % 2 ? d : w
    const depth = side % 2 ? w : d
    const count = Math.max(3, Math.round(width / 5.4))
    const pitch = (width - 4) / count
    const dir = cos((side * PI) / 2),
      across = sin((side * PI) / 2)
    const p = (u: number, h: number, offset: number): Point => [
      dir * u + across * (depth / 2 + offset),
      h,
      dir * (depth / 2 + offset) - across * u,
    ]
    for (let i = 0; i < count; i++) {
      const x = (i - count / 2 + 0.5) * pitch
      const size = (i % 3 === 0 ? 0.26 : 0.33) * pitch
      m.face(
        windows,
        p(x - size, y, 0.4),
        p(x + size, y, 0.4),
        p(x + size, top - 2, 0.4),
        p(x - size, top - 2, 0.4),
      )
    }
    for (let h = y + 4; h < top - 4; h += 5) {
      m.face(
        wall,
        p(2 - width / 2, h, 0.75),
        p(width / 2 - 2, h, 0.75),
        p(width / 2 - 2, h + 1.25, 0.75),
        p(2 - width / 2, h + 1.25, 0.75),
      )
    }
  }
}

function empireState() {
  const m = new Model()
  const granite = 0xe9c396,
    glass = 0x536e85
  tier(m, 0, 28, 126, 64, granite, ink)
  tier(m, 28, 52, 99, 56, granite, glass)
  tier(m, 52, 83, 80, 50, granite, glass)
  tier(m, 83, 219, 66, 45, stone, glass)
  tier(m, 219, 271, 60, 41, stone, glass)
  tier(m, 271, 304, 51, 38, stone, glass)
  tier(m, 304, 318, 42, 33, cream, ink)
  for (const [x, z] of corners) {
    for (const offset of [8, 18]) m.box(cream, x * offset, 83, 22.8 * z, 2.1, 136, 2.2)
    m.box(cream, x * 32.7, 83, z * 11, 2.2, 136, 2.1)
    m.box(cream, x * 14, 219, z * 21, 2.1, 52, 2.2)
    m.box(cream, x * 13, 271, z * 19, 2.1, 33, 2.2)
  }
  m.box(0xc59157, 0, 318, 0, 45, 3, 36)
  m.box(cream, 0, 321, 0, 48, 2, 39)
  m.drum(0xb68a61, 0, 323, 0, 17, 20, 10)
  m.drum(ink, 0, 343, 0, 10, 23, 7)
  for (const [x, , z] of circle(0, 0, 0, 14, 10))
    m.rod(cream, [x, 323, z], [x * 0.44, 367, z * 0.44], 1.85, 1.35)
  m.drum(cream, 0, 366, 0, 9, 5, 7)
  m.drum(ink, 0, 371, 0, 5.2, 30, 3.6)
  for (let y = 374; y < 402; y += 5) m.drum(silver, 0, y, 0, 6, 1.4)
  for (let i = 0; i < 6; i++) m.drum(i % 2 ? 0xde5442 : silver, 0, 401 + i * 7, 0, 3 - i * 0.35, 7)
  m.zone(0, 0, 32, 32, 346)
  m.zone(0, 0, 17, 17, 371)
  m.zone(0, 0, 8, 8, 443)
  return m
}

function chrysler() {
  const m = new Model()
  tier(m, 0, 54, 63, 62, 0xd3c5b2, 0x516677)
  tier(m, 54, 116, 53, 52, 0xe8d8ba, ink)
  tier(m, 116, 163, 44, 43, cream, 0x526377)
  tier(m, 163, 202, 40, 40, cream, ink)
  m.box(ink, 0, 197, 0, 42, 5, 42)
  // Eagle ornaments at the four corners.
  for (const [x, z] of corners) {
    m.rod(silver, [19 * x, 188, 19 * z], [24 * x, 200, 24 * z], 3.5, 2.1)
    m.rod(silver, [24 * x, 200, 24 * z], [28 * x, 199, 28 * z], 2.1, 0.3)
  }
  // Successive stainless arches. The triangular lights radiate from the
  // spring of each arch and sit just proud of the silver surface.
  for (let i = 0; i < 7; i++) {
    const y = 202 + i * 9,
      r = 20.5 - i * 2.6
    m.box(0x81a4ba, 0, y, 0, 2 * r - 1, 9, 2 * r - 1)
    m.zone(0, 0, r * 2, r * 2, y + 14)
    for (let side = 0; side < 4; side++) {
      const dir = cos((side * PI) / 2),
        across = sin((side * PI) / 2)
      const point = (a: number, t: number, offset = 0): Point => {
        const x = r * cos(a) * t,
          z = r + offset
        return [dir * x + across * z, y + sin(a) * 14 * t, dir * z - across * x]
      }
      const tiles = 11 - i
      for (let j = 0; j < tiles; j++) {
        const a = (j * PI) / tiles,
          b = ((j + 1) * PI) / tiles
        m.face(j % 2 ? 0xb6d2de : silver, point(a, 0), point(a, 1), point(b, 1))
        m.face(ink, point(a + 0.04, 0.37, 0.25), point(b - 0.04, 0.37, 0.25), point((a + b) / 2, 0.9, 0.25))
        m.face(0xcbe0e6, point(a, 1), point(b, 1), point(b, 1, -3), point(a, 1, -3))
      }
    }
  }
  m.drum(silver, 0, 265, 0, 5, 23, 1.6)
  m.drum(0xceebf4, 0, 288, 0, 1.6, 31, 0.15)
  m.zone(0, 0, 6, 6, 319)
  return m
}

function liberty() {
  const m = new Model()
  const patina = 0x57b696,
    light = 0x8acdb0,
    dark = 0x348478
  // Fort Wood's eleven-pointed star below the stepped pedestal.
  const fort = (y: number): Section =>
    circle(0, y, 0, 1, 22).map(([x, , z], i) => {
      const r = i % 2 ? 29 : 39
      return [x * r, y, z * r]
    })
  const top = fort(6)
  m.wall(fort(1), top, 0xae8966)
  top.forEach((p, i) => m.face(0x93bb6e, p, top[(i + 1) % top.length], [0, 6, 0]))
  m.zone(0, 0, 58, 58, 6)
  for (const [y, width, h] of [
    [6, 38, 4],
    [10, 33, 2],
    [12, 31, 3],
    [15, 28, 2],
    [17, 26, 1],
  ]) {
    m.box(0xd9b98a, 0, y, 0, width, h, width)
  }
  m.wall(rectangle(25, 25, 18), rectangle(18.5, 18.5, 36), 0xe6c698)
  m.box(cream, 0, 36, 0, 21, 1, 21)
  m.box(0x926e54, 0, 37, 0, 18.5, 5, 18.5)
  for (const s of [-1, 1]) {
    for (let i = -9; i <= 9; i += 3) {
      m.box(stone, s * 9.4, 37, i, 1.4, 5, 1.65)
      m.box(stone, i, 37, s * 9.4, 1.65, 5, 1.4)
    }
  }
  m.box(cream, 0, 42, 0, 22, 1.6, 22)
  m.box(0xcbab80, 0, 43.6, 0, 18.5, 3, 18.5)
  m.box(cream, 0, 46.6, 0, 20, 1, 20)
  m.zone(0, 0, 26, 26, 47.6)

  // Shift the pleats across the hips and gather them onto the left shoulder.
  let last: Section = []
  for (const [y, radius, cx, tilt, shift] of [
    [47.6, 8.3, 0, 0, 0],
    [50, 7.9, 0, 0.2, 0.02],
    [56, 6.2, 0.8, 1.2, 0.13],
    [62, 5.1, 0.9, 1.5, 0.27],
    [65, 4.5, 0, 1, 0.42],
    [68, 5.2, -0.5, 2, 0.53],
    [71, 6.6, -0.4, 1.3, 0.65],
    [74, 4, -0.4, 0.3, 0.71],
    [74.3, 2, 0, 0, 0.8],
  ]) {
    const section: Section = []
    for (let i = 0; i < 30; i++) {
      const a = (i * PI) / 15 + shift
      const r = radius * (i % 2 ? 1 : 0.85)
      section.push([cx + r * sin(a), y + tilt * sin(a), r * 0.75 * cos(a)])
    }
    if (last.length) m.wall(last, section, patina)
    last = section
  }
  m.rod(light, [4, 73, 1.2], [-3, 65, 3], 1.4, 1)
  m.rod(patina, [5, 73, 0], [7, 64, 0.4], 2.6, 2.3)
  m.rod(light, [7, 64, 0.4], [5.3, 65, 4.5], 2.3, 1.4)
  m.rod(dark, [4, 58, 1], [6.7, 66, 1], 0.6, 2.1)
  // Tablet and fingers.
  const tablet: Section = [
    [2.4, 64, 4],
    [6.6, 63, 3.9],
    [8.5, 71, 3.7],
    [4.3, 72, 3.8],
  ]
  m.wall(
    tablet,
    tablet.map(([x, y, z]) => [x, y, z + 0.9]),
    dark,
  )
  m.face(patina, ...tablet)
  m.face(light, ...tablet.map(([x, y, z]): Point => [x, y, z + 0.9]))
  m.rod(patina, [7, 65, 3.8], [6, 65.5, 5.2], 1.3, 0.9)
  // Head, hair, diadem and seven rays.
  m.drum(patina, 0, 73, 0, 1.8, 2.4)
  m.drum(light, 0, 75, 0, 1.3, 2.9, 2.45)
  m.drum(patina, 0, 77.9, 0, 2.5, 1.7, 1.7)
  m.drum(dark, 0, 75, -1.6, 2, 3.8, 1.8)
  m.rod(light, [0, 77, 1.5], [0, 76.6, 2.7], 0.6, 0.2)
  m.drum(dark, 0, 77.8, 0, 2.8, 0.9)
  m.drum(light, 0, 78.7, 0, 3, 0.5)
  for (let i = -3; i <= 3; i++) {
    const a = (i * PI) / 6
    m.rod(patina, [2.4 * sin(a), 78.8, cos(a)], [6.3 * sin(a), 79.7 + 4.6 * cos(a), 1.7 * cos(a)], 0.57, 0.05)
  }
  // Raised arm, torch balcony and wind-blown gold flame.
  m.rod(patina, [-4.5, 70.5, 0], [-7.3, 76, 1.3], 3.1, 2.25, 8)
  m.rod(light, [-7.3, 75.5, 1.3], [-8, 84.7, 2.2], 1.65, 1.17, 8)
  m.drum(dark, -8, 81, 2.2, 0.86, 6.5, 1.15)
  m.drum(light, -8, 83, 2.2, 1.56, 2.42, 1.36)
  m.drum(patina, -8, 86, 2.2, 1.2, 1.4, 2.75)
  m.drum(dark, -8, 87.4, 2.2, 2.8, 0.55)
  m.drum(0xf8a626, -8, 87.9, 2.2, 1.1, 2.3, 1.72)
  m.rod(0xffdf43, [-8, 90.2, 2.2], [-9.3, 94, 2.2], 1.7, 0.05, 8)
  m.rod(0xffc536, [-7, 89, 2.2], [-6.6, 92.4, 2.2], 0.9, 0.04)
  m.zone(0, 0, 14, 11, 83)
  m.zone(-8, 2, 4, 4, 94)
  return m
}

function brooklynTower(m: Model, x: number) {
  const granite = 0xe5b37e,
    ledge = 0xffdb9c
  m.box(0xaf8671, x, 0, 0, 26, 9, 56)
  m.box(granite, x, 9, 0, 19, 27, 49)
  m.box(ledge, x, 35, 0, 21, 3, 51)
  for (const z of [-20, 0, 20]) {
    m.box(granite, x, 38, z, 16, 41, 6)
    m.box(ledge, x, 61, z, 17, 1.4, 7)
    m.box(ledge, x, 82, z, 14, 2, 8)
    m.box(granite, x, 84, z, 12, 2, 7)
  }
  // Two pointed arch openings through the granite of each tower.
  for (const center of [-10, 10]) {
    for (const s of [-1, 1]) {
      const points: Point[] = [
        [x - 8, 62, center + s * 7],
        [x - 8, 70, center + s * 4.8],
        [x - 8, 76, center],
        [x - 8, 79, center],
        [x - 8, 79, center + s * 7],
      ]
      const back: Point[] = points.map(([, y, z]) => [x + 8, y, z])
      m.face(granite, ...points)
      m.face(granite, ...back)
      m.wall(points, back, granite)
      for (const chain of [points, back]) {
        m.rod(ledge, chain[0], chain[1], 0.9)
        m.rod(ledge, chain[1], chain[2], 0.9)
      }
    }
  }
  m.box(ledge, x, 78, 0, 17, 1.4, 48)
  m.box(granite, x, 79.4, 0, 16, 2.6, 46)
  m.box(ledge, x, 82, 0, 17, 1.4, 48)
  m.rod(cream, [x, 85, 0], [x, 96, 0], 0.4)
}

function bridge(halfSpan: number, towerHeight: number, steel: number, brooklyn = false) {
  const m = new Model()
  const end = halfSpan + 240
  const width = 39
  m.box(steel, 0, 35, 0, end * 2, 4, width)
  m.box(0x6e7880, 0, 39, 0, end * 2, 1, width)
  m.box(cream, 0, 40, 0, end * 2, 0.6, 1.35)
  m.zone(0, 0, end * 2, width, 41)
  for (const s of [-1, 1]) {
    const x = s * halfSpan
    m.zone(x, 0, 18, 48, towerHeight)
    m.box(steel, 0, 40, s * 19, end * 2, 1.4, 1)
    // The viaduct tapers down to the street over the approaches.
    m.box(0x9d8375, s * (end - 50), 0, 0, 15, 35, 35)
    const ramp = (u: number, h: number): Point[] => [
      [s * u, h, -19],
      [s * u, h, 19],
      [s * u, h - 4, 19],
      [s * u, h - 4, -19],
    ]
    m.wall(ramp(end, 40), ramp(end + 130, 2), 0x818484)
    for (let i = 0; i < 6; i++) m.zone(s * (end + 11 + i * 22), 0, 22, width, 40 - i * 6.33)
    if (brooklyn) brooklynTower(m, x)
    else {
      m.box(0x97897f, x, 0, 0, 23, 8, 53)
      for (const z of [-21, 21]) {
        m.box(steel, x, 8, z, 12, towerHeight - 8, 6)
        m.box(silver, x, towerHeight, z, 12, 1.8, 6)
      }
      for (const y of [28, 71, towerHeight - 7]) m.box(steel, x, y, 0, 12, 5, 42)
      for (const z of [-20, 20]) {
        m.rod(steel, [x, 8, z], [x, 29, -z], 2)
        m.rod(steel, [x, 73, z], [x, towerHeight - 7, -z], 2)
      }
    }

    const z = s * 19
    const cable = (u: number): Point => {
      const v = Math.abs(u)
      const rise = v < halfSpan ? (v / halfSpan) ** 2 : ((end - v) / 240) ** 1.65
      return [u, 44 + rise * (towerHeight - 44), z]
    }
    for (const [start, stop, n] of [
      [-end, -halfSpan, 12],
      [-halfSpan, halfSpan, 26],
      [halfSpan, end, 12],
    ]) {
      const step = (stop - start) / n
      for (let i = 0; i < n; i++) {
        const u = start + step * i
        const a = cable(u),
          b = cable(u + step)
        m.rod(steel, a, b, 1.12)
        m.rod(steel, [u, 40, z], a, 0.42, 0.42, 4)
        m.zone(u + step / 2, z, step, 1, (a[1] + b[1]) / 2)
      }
    }
    if (brooklyn) {
      for (let i = -5; i <= 5; i++) {
        if (i === 0) continue
        for (const tower of [-halfSpan, halfSpan]) {
          m.rod(0xb17659, [tower, 82, z], [tower + i * 24, 40, z], 0.47, 0.47, 4)
        }
      }
    }
  }
  return m
}

export function addLandmarks(scene: T.Scene) {
  const colliders = [
    empireState().build(scene, 'Empire State Building', 3, -2),
    chrysler().build(scene, 'Chrysler Building', 591, -732),
    freedomTower().build(scene, 'One World Trade Center', -118, 4568, 0.03),
    liberty().build(scene, 'Statue of Liberty', -1150, 8157, 1.22),
    bridge(243, 85, 0x835443, true).build(scene, 'Brooklyn Bridge', 1457, 4570, -0.303),
    bridge(224, 105, 0x4878a4).build(scene, 'Manhattan Bridge', 1870, 4214, -0.664),
    bridge(244, 102, 0x914d57).build(scene, 'Williamsburg Bridge', 2889, 2832, 0.125),
  ]
  return (x: number, z: number, r: number) => {
    let height = 0
    for (const check of colliders) height = Math.max(height, check(x, z, r))
    return height
  }
}
