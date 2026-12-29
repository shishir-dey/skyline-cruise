import * as T from 'three/webgpu'
import { exclusions } from './landmarks.ts'

const masonry = [0xffcf99, 0xffdfa6, 0xffedd0, 0xebb995, 0xe5a581, 0xe5c6b6, 0xf2c999, 0xf0daba, 0xc2d3dc]
export const towers = [0xa1d8e9, 0x94bfd5, 0xadd1d7, 0xf1f3df, 0x94b3d5, 0xffdaab, 0xe7d2bb, 0xffe9c4]
const reserved = [...exclusions, [-1150, 8157, 29]]

// Build a single mesh for both rendering and collision. Keep the rooftop
// details, ledges and irregular footprints identical in both systems.
export function buildingGeometry(p: Int16Array) {
  const rgb = new T.Color(),
    roof = new T.Color()

  const silhouettes: number[] = []
  const pos: number[] = [],
    uv: number[] = [],
    colors: number[] = [],
    ids: number[] = []
  const shadows: number[] = []
  for (let k = 0, next = 0; k < p.length; k = next) {
    const height = p[k] + 2,
      n = p[k + 1],
      faces = p[k + 2]
    const first = k + 3,
      triangles = first + 2 * n
    next = triangles + 3 * faces
    let minX = Infinity,
      minZ = Infinity,
      maxX = -Infinity,
      maxZ = -Infinity
    for (let i = first; i < triangles; i += 2) {
      minX = Math.min(minX, p[i])
      maxX = Math.max(maxX, p[i])
      minZ = Math.min(minZ, p[i + 1])
      maxZ = Math.max(maxZ, p[i + 1])
    }
    const x = (minX + maxX) / 2,
      z = (minZ + maxZ) / 2
    if (reserved.some(([a, b, r]) => (x - a) ** 2 + (z - b) ** 2 < r * r)) continue
    const tint = Math.abs(Math.round(x * 79 + z * 57))
    const palette = height > 81 ? towers : masonry
    rgb.set(palette[tint % palette.length])
    const sx = maxX - minX,
      sz = maxZ - minZ
    if (height >= 50) silhouettes.push(x, z, sx, sz, height)
    const offset = Math.min(height * 0.27, 46)
    shadows.push(x - offset * 0.63, z - offset * 0.34, sx * 1.7 + offset * 1.4, sz * 1.6 + offset * 0.7)
    roof.set(tint % 3 === 0 ? 0xffe4bf : 0xd1c6b7)
    const start = pos.length / 3
    for (let i = first; i < triangles; i += 2) {
      pos.push(p[i], height, p[i + 1])
      uv.push(0.005, 0.005)
      colors.push(roof.r, roof.g, roof.b)
    }
    for (let i = triangles; i < next; i++) ids.push(start + p[i])
    // Narrow setback and mechanical penthouse on the taller rooftops.
    if (height > 40 && sx > 15 && sz > 15) {
      const eq = tint % 5 === 0 ? 9 : 4
      const size = Math.min(sx, sz) * (0.09 + 0.022 * (tint % 5))
      const a = pos.length / 3
      for (let side = 0; side < 4; side++) {
        const u = x + (side === 0 || side === 3 ? -size : size)
        const v = z + (side < 2 ? -size * 0.84 : size * 0.84)
        pos.push(u, height, v, u, height + eq, v)
        uv.push(0.005, 0.005, 0.005, 0.005)
        colors.push(0.18, 0.17, 0.15, 0.7, 0.63, 0.52)
        const b = a + 2 * side,
          d = a + ((2 * side + 2) % 8)
        ids.push(b, b + 1, d + 1, b, d, d + 1)
      }
      ids.push(a + 1, a + 3, a + 5, a + 5, a + 7, a + 1)
    }
    for (let i = first; i < triangles; i += 2) {
      const j = i + 2 === triangles ? first : i + 2
      const u = p[i],
        v = p[i + 1],
        a = p[j],
        b = p[j + 1]
      const length = Math.hypot(u - a, v - b) || 1
      const lit = ((v - b) * 0.84 + (a - u) * 0.54) / length
      const light = 0.78 + lit * 0.5
      const r = rgb.r * light,
        g = rgb.g * (0.73 + lit * 0.36),
        blue = rgb.b * (0.82 + lit * 0.13)
      const base = pos.length / 3
      pos.push(u, 1, v, a, 1, b, a, height, b, u, height, v)
      const s = Math.max(1, Math.round(length / (3.3 + (tint % 4)))) * 0.125
      const h = Math.max(1, Math.round((height - 2) / (tint % 4 === 0 ? 2.6 : 4.55))) * 0.125
      uv.push(0, 0, s, 0, s, h, 0, h)
      colors.push(r * 0.55, g * 0.64, blue * 0.83, r * 0.55, g * 0.64, blue * 0.83, r, g, blue, r, g, blue)
      ids.push(base, base + 1, base + 2, base, base + 2, base + 3)
      if (height > 55) {
        // Raised coping, with an occasional string course below the crown.
        const dx = (0.55 * (v - b)) / length,
          dz = (0.55 * (a - u)) / length
        const crown = tint % 3 === 0 ? 2 : 1
        for (let e = 0; e < crown; e++) {
          const y = height - e * 11
          const l = pos.length / 3
          pos.push(
            u + dx,
            y - 2,
            v + dz,
            a + dx,
            y - 2,
            b + dz,
            a + dx,
            y + 0.4,
            b + dz,
            u + dx,
            y + 0.4,
            v + dz,
          )
          for (let j = 0; j < 4; j++) {
            uv.push(0.005, 0.005)
            colors.push(0.92 * light, 0.83 * light, 0.75 * light)
          }
          ids.push(l, l + 1, l + 2, l, l + 2, l + 3)
        }
      }
    }
  }
  const geom = new T.BufferGeometry()
  geom.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geom.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geom.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geom.setIndex(ids)
  return { geometry: geom, shadows, silhouettes }
}
