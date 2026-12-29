import * as T from 'three/webgpu'
import { random } from '../utils.ts'

export type Point = [number, number, number]
export type Water = { shallow: number; deep: number; calm: number }
export const spanX = 12800,
  spanZ = 14400
const { sin, cos, PI, hypot, floor, max, min } = Math
const { lerp, clamp } = T.MathUtils

// Pack all faces of one material into a single draw call. Bake directional
// light into the colors so the little flat facets are visible on phones too.
class Batch {
  positions: number[] = []
  colors: number[] = []
  uv: number[] = []
  indices: number[] = []
  private tint = new T.Color()

  face(color: number, points: Point[], shade = true, windows = false) {
    const [a, b, c] = points
    const u = b[0] - a[0],
      v = b[1] - a[1],
      w = b[2] - a[2]
    const s = c[0] - a[0],
      t = c[1] - a[1],
      r = c[2] - a[2]
    let nx = v * r - w * t,
      ny = w * s - u * r,
      nz = u * t - v * s
    const area = hypot(nx, ny, nz)
    if (!area) return
    const length = ny < 0 ? -area : area
    nx /= length
    ny /= length
    nz /= length
    const brightness = shade ? 0.65 + 0.36 * ny + 0.33 * nx - 0.21 * nz : 1
    const tint = this.tint.setHex(color)
    const start = this.positions.length / 3
    const width = windows ? max(1, Math.round(hypot(u, w) / 4.6)) * 0.125 : 0
    const height = windows ? max(1, Math.round(Math.abs(t) / 4.6)) * 0.125 : 0
    for (let i = 0; i < points.length; i++) {
      const [x, y, z] = points[i]
      this.positions.push(x, y, z)
      const light = windows && i < 2 ? brightness * 0.75 : brightness
      this.colors.push(tint.r * light, tint.g * (light * 0.94 + 0.045), tint.b * (light * 0.79 + 0.2))
      if (windows) this.uv.push(i === 0 || i === 3 ? 0 : width, i < 2 ? 0 : height)
      if (i >= 2) this.indices.push(start, start + i - 1, start + i)
    }
  }

  geometry() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3))
    if (this.uv.length) g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    g.setIndex(this.indices)
    this.positions = []
    this.colors = []
    this.uv = []
    this.indices = []
    return g
  }
}

const balls = new Map<number, T.BufferAttribute>()
function rectangle(x: number, y: number, z: number, w: number, d: number, yaw: number) {
  const dx = w * 0.5 * cos(yaw),
    dz = -w * 0.5 * sin(yaw),
    sx = d * 0.5 * sin(yaw),
    sz = d * 0.5 * cos(yaw)
  return [
    [x - dx - sx, y, z - dz - sz],
    [x + dx - sx, y, z + dz - sz],
    [x + dx + sx, y, z + dz + sz],
    [x - dx + sx, y, z - dz + sz],
  ] as Point[]
}

export class Builder {
  readonly rand: () => number
  private solid = new Batch()
  private walls = new Batch()
  private lights = new Batch()
  private land = new Batch()
  private noiseGrid = new Float32Array(256 * 256)
  private shadows: number[] = []
  sea?: Water
  height = (_x: number, _z: number) => 0

  constructor(seed: number) {
    this.rand = random(seed)
    const rng = random(seed + 37)
    for (let i = 0; i < this.noiseGrid.length; i++) this.noiseGrid[i] = rng() * 2 - 1
  }

  noise = (x: number, z: number) => {
    const i = floor(x),
      j = floor(z)
    const u = x - i,
      v = z - j
    const a = u * u * (3 - 2 * u),
      b = v * v * (3 - 2 * v)
    const p = i & 255,
      q = (i + 1) & 255,
      s = (j & 255) * 256,
      t = ((j + 1) & 255) * 256
    const noise = this.noiseGrid
    return lerp(lerp(noise[p + s], noise[q + s], a), lerp(noise[p + t], noise[q + t], a), b)
  }

  water(shallow: number, deep: number, calm = 0) {
    this.sea = { shallow, deep, calm }
  }

  // Each cell has the same diagonal for drawing, placing scenery and flight.
  terrain(
    height: (x: number, z: number) => number,
    color: (x: number, z: number, y: number) => number,
    step = 55,
  ) {
    const nx = Math.ceil(spanX / step),
      nz = Math.ceil(spanZ / step)
    const dx = spanX / nx,
      dz = spanZ / nz
    const samples = new Float32Array((nx + 1) * (nz + 1))
    for (let j = 0; j <= nz; j++)
      for (let i = 0; i <= nx; i++) {
        samples[j * (nx + 1) + i] = height(i * dx - spanX / 2, j * dz - spanZ / 2)
      }
    this.height = (x, z) => {
      const u = clamp((x + spanX / 2) / dx, 0, nx),
        v = clamp((z + spanZ / 2) / dz, 0, nz)
      const i = min(nx - 1, floor(u)),
        j = min(nz - 1, floor(v)),
        k = j * (nx + 1) + i
      const a = u - i,
        b = v - j
      const h = samples[k],
        r = samples[k + 1],
        s = samples[k + nx + 1],
        t = samples[k + nx + 2]
      return a + b <= 1 ? h + a * (r - h) + b * (s - h) : t + (1 - a) * (s - t) + (1 - b) * (r - t)
    }
    const tri = (p: Point, q: Point, r: Point) => {
      if (max(p[1], q[1], r[1]) < 0) return
      const x = (p[0] + q[0] + r[0]) / 3,
        y = (p[1] + q[1] + r[1]) / 3,
        z = (p[2] + q[2] + r[2]) / 3
      this.land.face(color(x, z, y), [p, q, r])
      for (const corner of [p, q, r]) this.land.uv.push(corner[0] / spanX + 0.5, 0.5 - corner[2] / spanZ)
    }
    for (let j = 0; j < nz; j++)
      for (let i = 0; i < nx; i++) {
        const k = j * (nx + 1) + i
        const x = i * dx - spanX / 2,
          z = j * dz - spanZ / 2
        const a: Point = [x, samples[k], z],
          d: Point = [x + dx, samples[k + nx + 2], z + dz]
        const b: Point = [x + dx, samples[k + 1], z],
          c: Point = [x, samples[k + nx + 1], z + dz]
        tri(a, c, b)
        tri(b, c, d)
      }
  }

  face(color: number, ...points: Point[]) {
    this.solid.face(color, points)
  }
  glow(color: number, ...points: Point[]) {
    this.lights.face(color, points, false)
  }
  private shadow(x: number, y: number, z: number, w: number, h: number, d: number) {
    if (h < 10 || h > 480 || w > 450 || d > 450) return
    const ground = this.height(x, z)
    if (ground < 0 || y - ground > 20 || y + h - ground < 8) return
    const reach = min(88, (y + h - ground) * 0.38)
    this.shadows.push(x - reach * 0.58, z + reach * 0.25, w * 0.72 + reach * 0.82, d * 0.75 + reach * 0.4)
  }
  box(
    color: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    yaw = 0,
    windows = false,
  ) {
    this.shadow(x, y, z, w, h, d)
    const base = rectangle(x, y, z, w, d, yaw)
    const top = base.map(([a, b, c]): Point => [a, b + h, c])
    const batch = windows ? this.walls : this.solid
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4
      batch.face(color, [base[j], base[i], top[i], top[j]], true, windows)
    }
    this.solid.face(color, top)
    this.solid.face(color, base)
  }
  roof(color: number, x: number, y: number, z: number, w: number, h: number, d: number, yaw = 0) {
    const [a, b, c, e] = rectangle(x, y, z, w, d, yaw)
    const dx = w * 0.5 * cos(yaw),
      dz = -w * 0.5 * sin(yaw)
    const p: Point = [x - dx, y + h, z - dz],
      q: Point = [x + dx, y + h, z + dz]
    this.face(color, a, b, q, p)
    this.face(color, c, e, p, q)
    this.face(color, b, c, q)
    this.face(color, e, a, p)
  }
  cone(color: number, x: number, y: number, z: number, r: number, top: number, h: number, sides = 10) {
    this.shadow(x, y, z, r * 2, h, r * 2)
    this.rod(color, [x, y, z], [x, y + h, z], r, sides, top)
  }
  rod(color: number, a: Point, b: Point, radius: number, sides = 6, endRadius = radius) {
    const delta = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize()
    const u = Math.abs(delta.y) > 0.98 ? new T.Vector3(0, 0, 1) : new T.Vector3(0, 1, 0)
    u.cross(delta).normalize()
    const v = new T.Vector3().crossVectors(delta, u)
    const base: Point[] = [],
      top: Point[] = []
    for (let i = 0; i < sides; i++) {
      const angle = (i * 2 * PI) / sides
      const dx = u.x * cos(angle) + v.x * sin(angle),
        dy = u.y * cos(angle) + v.y * sin(angle),
        dz = u.z * cos(angle) + v.z * sin(angle)
      base.push([a[0] + dx * radius, a[1] + dy * radius, a[2] + dz * radius])
      top.push([b[0] + dx * endRadius, b[1] + dy * endRadius, b[2] + dz * endRadius])
    }
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides
      if (!endRadius) this.face(color, base[i], base[j], b)
      else if (!radius) this.face(color, top[i], top[j], a)
      else this.face(color, base[i], base[j], top[j], top[i])
    }
    if (radius) this.solid.face(color, base)
    if (endRadius) this.solid.face(color, top)
  }
  ball(color: number, x: number, y: number, z: number, rx: number, ry: number, rz: number, detail = 0) {
    this.shadow(x, y - ry, z, rx * 2, ry * 2, rz * 2)
    let unit = balls.get(detail)
    if (!unit) {
      unit = new T.IcosahedronGeometry(1, detail).attributes.position as T.BufferAttribute
      balls.set(detail, unit)
    }
    const point = (i: number): Point => [x + rx * unit.getX(i), y + ry * unit.getY(i), z + rz * unit.getZ(i)]
    for (let i = 0; i < unit.count; i += 3) this.face(color, point(i), point(i + 1), point(i + 2))
  }
  finish() {
    return {
      shadows: this.shadows,
      land: this.land.geometry(),
      solid: this.solid.geometry(),
      walls: this.walls.geometry(),
      lights: this.lights.geometry(),
      water: this.sea,
    }
  }
}
