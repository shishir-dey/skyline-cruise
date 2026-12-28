// Convert the checked-in open database into small, independently fetchable cells.
// Coordinates fit in signed 16 bits. Each building is [height, count, triangles, x0,z0,...]
// followed by the local triangle indices for the roof (three indices each).
import { readFile, writeFile, mkdir, readdir, unlink, copyFile } from 'node:fs/promises'
import { gunzipSync, gzipSync } from 'node:zlib'
import { createHash } from 'node:crypto'
import { ShapeUtils, Vector2 } from 'three'

const input = await readFile('data/nyc.json.gz')
const { buildings, ...geography } = JSON.parse(gunzipSync(input))
const tileSize = 800
const hash = createHash('sha256').update(input).digest('hex').slice(0, 10)
const folder = 'public/nyc/'
await mkdir(folder, { recursive: true })
for (const name of await readdir(folder)) {
  if (/^[0-9a-f]{10}--?\d+_-?\d+\.bin$/.test(name) && !name.startsWith(hash)) await unlink(folder + name)
}
await copyFile('data/README.md', folder + 'README.md')
const tiles = new Map()
const skyline = []
let tall = 0
for (const [height, ...points] of buildings) {
  const poly = []
  let x = 0,
    z = 0
  for (let i = 0; i < points.length; i += 2) {
    const p = new Vector2(points[i], points[i + 1])
    poly.push(p)
    x += p.x
    z += p.y
  }
  const n = poly.length
  if (n < 3 || height <= 0) continue
  x /= n
  z /= n
  if (!ShapeUtils.isClockWise(poly)) poly.reverse()
  const roof = ShapeUtils.triangulateShape(poly, [])
  if (!roof.length) continue
  const key = Math.floor(x / tileSize) + '_' + Math.floor(z / tileSize)
  let list = skyline
  if (height < 48) {
    if (!tiles.has(key)) tiles.set(key, [])
    list = tiles.get(key)
  } else tall++
  list.push(Math.round(height), poly.length, roof.length)
  for (const p of poly) list.push(p.x, p.y)
  for (const face of roof) list.push(...face)
}
const packed = (list) => Buffer.from(new Int16Array(list).buffer)
for (const [key, data] of tiles) await writeFile(folder + hash + '-' + key + '.bin', packed(data))
await writeFile(folder + 'skyline.bin', packed(skyline))
await writeFile(folder + 'land.gz', gzipSync(JSON.stringify(geography), { level: 9 }))
await writeFile(folder + 'index.json', JSON.stringify({ hash, tileSize, cells: [...tiles.keys()] }))
console.info(buildings.length, 'buildings,', tall, 'on the skyline,', tiles.size, 'local tiles')
