import * as T from 'three/webgpu'
import { mix, texture, uniform, uv, vec3, vertexColor } from 'three/tsl'
import { CollisionWorld } from './collision'
import { buildingGeometry, towers } from './buildings'
import { addLandmarks } from './landmarks'
import { ground, softShade } from './ground'
import { fetchMap, paint, random } from './utils'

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

// A larger repeating mask lets neighboring floors light up independently.
function windowLights() {
  const rand = random(781)
  const tile = paint(1024, 1024, (c) => {
    c.fillStyle = '#000'
    c.fillRect(0, 0, 1024, 1024)
    for (let x = 0; x < 1024; x += 32)
      for (let y = 0; y < 1024; y += 32) {
        if (rand() < 0.69) continue
        c.fillStyle = rand() < 0.28 ? '#9ce4ff' : rand() < 0.58 ? '#ffbc57' : '#ffe7a1'
        c.globalAlpha = 0.45 + rand() * 0.55
        c.fillRect(x + 6, y + 7, 20, 16)
      }
  })
  tile.wrapS = tile.wrapT = T.RepeatWrapping
  tile.anisotropy = 4
  return tile
}

export function facades() {
  const night = uniform(0)
  const building = new T.MeshBasicNodeMaterial({ side: T.DoubleSide })
  const dayMap = windows(),
    lightMap = windowLights()
  const walls = texture(dayMap).rgb.mul(vertexColor().rgb)
  const glow = texture(lightMap, uv().mul(0.25)).rgb
  building.colorNode = walls.mul(mix(vec3(1), vec3(0.054, 0.094, 0.22), night)).add(glow.mul(night))

  return {
    night,
    building,
    dispose() {
      dayMap.dispose()
      lightMap.dispose()
    },
  }
}

interface Index {
  tileSize: number
  cells: string[]
  hash: string
}
type Batch = { mesh: T.Mesh; shadow: T.InstancedMesh }

export async function city(
  scene: T.Scene,
  reflection: T.Scene,
  start: { x: number; z: number },
  plane: T.Group,
) {
  const indexPromise: Promise<Index> = fetchMap('index.json').then((r) => r.json())
  const skyline = fetchMap('skyline.bin').then((r) => r.arrayBuffer())
  const land = ground(scene)
  const world = new CollisionWorld(plane)
  const landmarks = addLandmarks(scene)
  for (const { geometry } of landmarks) world.add(geometry)
  let retired = false
  const { night, building, dispose } = facades()
  const shade = softShade()
  const patch = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
  const matrix = new T.Matrix4()
  function batch(buffer: ArrayBuffer) {
    const { geometry: geom, shadows, silhouettes } = buildingGeometry(new Int16Array(buffer))
    const mesh = new T.Mesh(geom, building)
    const shadow = new T.InstancedMesh(patch, shade, shadows.length / 4)
    for (let i = 0; i < shadows.length; i += 4)
      shadow.setMatrixAt(
        i / 4,
        matrix.makeScale(shadows[i + 2], 1, shadows[i + 3]).setPosition(shadows[i], 3.1, shadows[i + 1]),
      )
    scene.add(mesh, shadow)
    world.add(geom)
    return { mesh, shadow, silhouettes }
  }

  const [{ tileSize, cells, hash }, tall, { ground: groundMesh, leaves }] = await Promise.all([
    indexPromise,
    skyline,
    land,
  ])
  world.add(groundMesh.geometry)
  const { silhouettes } = batch(tall)
  const rgb = new T.Color()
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
      if (retired) return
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
      world.remove(tile.mesh.geometry)
      tile.mesh.geometry.dispose()
      tile.shadow.dispose()
      active.delete(key)
    }
    return todo.sort((a, b) => a.distance - b.distance).map((t) => load(t.key))
  }
  const nearby = update(start.x, start.z)
  await Promise.all(nearby.slice(0, 5))
  const white = new T.Color(0xffffff),
    streets = new T.Color(0x394876),
    stone = new T.Color(0x97ade6)
  function illuminate(darkness: number) {
    if (night.value === darkness) return
    night.value = darkness
    groundMesh.material.color.lerpColors(white, streets, darkness)
    leaves.color.lerpColors(white, stone, darkness)
    for (const { material } of landmarks) material.color.lerpColors(white, stone, darkness)
  }
  return {
    update,
    illuminate,
    retire() {
      retired = true
      dispose()
    },
    terrain: world.terrain,
    contact: world.contact,
  }
}
