import * as T from 'three/webgpu'
import { addLandmarks, exclusions } from './landmarks'
import { ground, softShade } from './ground'
import { fetchMap, paint, random } from './utils'

const masonry = [0xffcf99, 0xffdfa6, 0xffedd0, 0xebb995, 0xe5a581, 0xe5c6b6, 0xf2c999, 0xf0daba, 0xc2d3dc]
const towers = [0xa1d8e9, 0x94bfd5, 0xadd1d7, 0xf1f3df, 0x94b3d5, 0xffdaab, 0xe7d2bb, 0xffe9c4]
const reserved = [...exclusions, [-1150, 8157, 29]]

function windows() {
  const rand = random(578)
  const tile = paint(256, 256, (c) => {
    c.fillStyle = '#fffdf5'
    c.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 8; i++)
      for (let j = 0; j < 8; j++) {
        const x = 32 * i,
          y = 32 * j
        c.fillStyle = '#b4a99d'
        c.fillRect(x + 6, y + 6, 20, 21)
        c.fillStyle = rand() > 0.93 ? '#fffcc7' : rand() > 0.5 ? '#8097b0' : '#72879f'
        c.fillRect(x + 6, y + 7, 20, 16)
        c.fillStyle = '#425874'
        c.fillRect(x + 6, y + 6, 20, 3)
        c.fillStyle = '#fff4d9'
        c.fillRect(x + 5, y + 24, 22, 3)
      }
  })
  tile.wrapS = tile.wrapT = T.RepeatWrapping
  tile.anisotropy = 4
  return tile
}

interface Index {
  tileSize: number
  cells: string[]
  hash: string
}
type Batch = { mesh: T.Mesh; shadow: T.InstancedMesh; bounds: Map<number, number[]> }
const cell = (x: number, z: number) => Math.floor(x / 80) + Math.floor(z / 80) * 1000

export async function city(scene: T.Scene, reflection: T.Scene, start: { x: number; z: number }) {
  const silhouettes: number[] = []
  const indexPromise: Promise<Index> = fetchMap('index.json').then((r) => r.json())
  const skyline = fetchMap('skyline.bin').then((r) => r.arrayBuffer())
  const land = ground(scene)
  const landmark = addLandmarks(scene)
  const building = new T.MeshBasicMaterial({ map: windows(), vertexColors: true, side: T.DoubleSide })
  const shade = softShade()
  const patch = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
  const matrix = new T.Matrix4()
  const rgb = new T.Color(),
    roof = new T.Color()

  function batch(buffer: ArrayBuffer): Batch {
    const p = new Int16Array(buffer)
    const pos: number[] = [],
      uv: number[] = [],
      colors: number[] = [],
      ids: number[] = []
    const shadows: number[] = []
    const bounds = new Map<number, number[]>()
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
      // Keep the collision index with its geometry so streamed tiles are collectible.
      for (let a = Math.floor((minX - 8) / 80); a <= Math.floor((maxX + 8) / 80); a++)
        for (let b = Math.floor((minZ - 8) / 80); b <= Math.floor((maxZ + 8) / 80); b++) {
          const id = a + b * 1000
          if (!bounds.has(id)) bounds.set(id, [])
          bounds.get(id)!.push(minX, minZ, maxX, maxZ, height)
        }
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
    const mesh = new T.Mesh(geom, building)
    const shadow = new T.InstancedMesh(patch, shade, shadows.length / 4)
    for (let i = 0; i < shadows.length; i += 4)
      shadow.setMatrixAt(
        i / 4,
        matrix.makeScale(shadows[i + 2], 1, shadows[i + 3]).setPosition(shadows[i], 3.1, shadows[i + 1]),
      )
    scene.add(mesh, shadow)
    return { mesh, shadow, bounds }
  }

  const [{ tileSize, cells, hash }, tall] = await Promise.all([indexPromise, skyline, land])
  const distant = batch(tall)
  // Distant reflections need only the mass of the buildings. Render a single
  // instanced set at low resolution instead of drawing the whole city twice.
  const proxies = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshBasicMaterial(), silhouettes.length / 5)
  for (let i = 0; i < silhouettes.length; i += 5) {
    const h = silhouettes[i + 4]
    proxies.setMatrixAt(
      i / 5,
      matrix
        .makeScale(silhouettes[i + 2], h, silhouettes[i + 3])
        .setPosition(silhouettes[i], -h / 2, silhouettes[i + 1]),
    )
    proxies.setColorAt(i / 5, rgb.set(towers[(i / 5) % towers.length]))
  }
  reflection.add(proxies)
  const available = new Set(cells)
  const active = new Map<string, Batch>()
  const pending = new Set<string>()
  let lastX = Infinity,
    lastZ = Infinity
  async function load(key: string) {
    pending.add(key)
    try {
      const r = await fetchMap(hash + '-' + key + '.bin')
      const data = await r.arrayBuffer()
      if (!data.byteLength || data.byteLength % 2) throw Error('Invalid tile')
      active.set(key, batch(data))
    } catch (e) {
      console.warn('Will retry map cell on next pass', key, e)
    } finally {
      pending.delete(key)
    }
  }
  function update(x: number, z: number) {
    if (Math.hypot(x - lastX, z - lastZ) < 130) return []
    lastX = x
    lastZ = z
    const todo: { key: string; distance: number }[] = []
    const tx = Math.floor(x / tileSize),
      tz = Math.floor(z / tileSize)
    for (let i = tx - 3; i <= tx + 3; i++)
      for (let j = tz - 3; j <= tz + 3; j++) {
        const key = i + '_' + j
        const distance = Math.hypot(x - (i + 0.5) * tileSize, z - (j + 0.5) * tileSize)
        if (distance < 2360 && available.has(key) && !active.has(key) && !pending.has(key))
          todo.push({ key, distance })
      }
    for (const [key, tile] of active) {
      const [i, j] = key.split('_').map(Number)
      if (Math.hypot(x - (i + 0.5) * tileSize, z - (j + 0.5) * tileSize) < 2930) continue
      scene.remove(tile.mesh, tile.shadow)
      tile.mesh.geometry.dispose()
      tile.shadow.dispose()
      active.delete(key)
    }
    return todo.sort((a, b) => a.distance - b.distance).map((t) => load(t.key))
  }
  function terrain(x: number, z: number, r: number) {
    const key = cell(x, z)
    let top = Math.max(2.8, landmark(x, z, r))
    function check(b: Batch) {
      const block = b.bounds.get(key)
      if (!block) return
      for (let i = 0; i < block.length; i += 5)
        if (
          block[i + 4] > top &&
          x >= block[i] - r &&
          x <= block[i + 2] + r &&
          z >= block[i + 1] - r &&
          z <= block[i + 3] + r
        )
          top = block[i + 4]
    }
    check(distant)
    for (const b of active.values()) check(b)
    return top
  }
  const nearby = update(start.x, start.z)
  await Promise.all(nearby.slice(0, 5))
  return { update, terrain }
}
