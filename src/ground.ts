import * as T from 'three/webgpu'
import { fetchMap, paint, random } from './utils'

type Geography = Record<'land' | 'parks' | 'roads' | 'piers' | 'water', number[][]>

function inside(x: number, z: number, shape: number[]) {
  let hit = false
  for (let i = 0, j = shape.length - 2; i < shape.length; j = i, i += 2) {
    const a = shape[i + 1],
      b = shape[j + 1]
    if (a > z !== b > z && x < shape[i] + ((shape[j] - shape[i]) * (z - a)) / (b - a)) hit = !hit
  }
  return hit
}

export function softShade() {
  const map = paint(64, 64, (c) => {
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32)
    g.addColorStop(0, '#112348aa')
    g.addColorStop(0.55, '#11234880')
    g.addColorStop(1, '#11234800')
    c.fillStyle = g
    c.fillRect(0, 0, 64, 64)
  })
  return new T.MeshBasicMaterial({
    map,
    transparent: true,
    opacity: 0.66,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  })
}

export async function ground(scene: T.Scene) {
  const bytes = await (await fetchMap('land.gz')).arrayBuffer()
  const raw = new Response(bytes)
  const data: Geography = await (
    new Uint8Array(bytes)[0] === 31
      ? new Response(raw.body!.pipeThrough(new DecompressionStream('gzip')))
      : raw
  ).json()
  const rand = random(198)
  const trees: [number, number, number][] = []
  const positions: number[] = [],
    colors: number[] = [],
    indices: number[] = []
  const rgb = new T.Color()
  function point(x: number, y: number, z: number, color: number) {
    positions.push(x, y, z)
    rgb.set(color)
    colors.push(rgb.r, rgb.g, rgb.b)
  }
  function strip(x: number, z: number, u: number, v: number, w: number, y: number, col: number) {
    const scale = w / (Math.hypot(u - x, v - z) || 1) / 2
    const a = (v - z) * scale,
      b = (x - u) * scale
    const i = positions.length / 3
    point(x - a, y, z - b, col)
    point(x + a, y, z + b, col)
    point(u + a, y, v + b, col)
    point(u - a, y, v - b, col)
    indices.push(i, i + 1, i + 2, i, i + 2, i + 3)
  }
  function fill(p: number[], y: number, color: number, wall = false) {
    const offset = positions.length / 3
    const path: T.Vector2[] = []
    for (let i = 0; i < p.length; i += 2) {
      point(p[i], y, p[i + 1], color)
      path.push(new T.Vector2(p[i], p[i + 1]))
    }
    for (const face of T.ShapeUtils.triangulateShape(path, []))
      indices.push(offset + face[0], offset + face[1], offset + face[2])
    if (!wall) return
    for (let i = 0; i < p.length; i += 2) {
      const j = (i + 2) % p.length
      const base = positions.length / 3
      point(p[i], y, p[i + 1], 0xddbe90)
      point(p[j], y, p[j + 1], 0xddbe90)
      point(p[j], 0, p[j + 1], 0x4d6878)
      point(p[i], 0, p[i + 1], 0x4d6878)
      indices.push(base, base + 1, base + 2, base, base + 2, base + 3)
      strip(p[i], p[i + 1], p[j], p[j + 1], 8, 0.23, 0xb6ece1)
    }
  }
  for (const p of data.land) fill(p, 2, 0xc1b6a0, true)
  for (const p of data.piers) fill(p, 2.25, 0xdeb888, true)
  for (const [width, ...p] of data.roads) {
    for (let i = 2; i < p.length; i += 2) {
      strip(p[i - 2], p[i - 1], p[i], p[i + 1], width, 2.45, 0x7e8994)
      if (width >= 13) strip(p[i - 2], p[i - 1], p[i], p[i + 1], 0.75, 2.56, 0xe6ce92)
    }
  }
  for (const p of data.parks) {
    fill(p, 2.72, 0x91c861)
    let west = Infinity,
      east = -Infinity,
      north = Infinity,
      south = -Infinity
    for (let i = 0; i < p.length; i += 2) {
      west = Math.min(west, p[i])
      east = Math.max(east, p[i])
      north = Math.min(north, p[i + 1])
      south = Math.max(south, p[i + 1])
    }
    const park = south - north > 3800
    const step = park ? 32 : 46
    for (let a = west; a < east; a += step)
      for (let b = north; b < south; b += step) {
        const x = a + rand() * step,
          z = b + rand() * step
        if (
          inside(x, z, p) &&
          !data.water.some((w) => inside(x, z, w)) &&
          (!park || Math.sin(x * 0.02) + Math.cos(z * 0.011) < 1.2)
        )
          trees.push([x, z, 6 + rand() * 7])
      }
  }
  for (const p of data.water) fill(p, 2.99, 0x4bb1bb)
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.setIndex(indices)
  const ground = new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }))
  scene.add(ground)

  const canopy = new T.IcosahedronGeometry(1, 0)
  const leaves = new T.MeshLambertMaterial({ flatShading: true })
  const shadow = softShade(),
    patch = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
  const matrix = new T.Matrix4()
  const groups = new Map<number, typeof trees>()
  for (const tree of trees) {
    const key = Math.floor(tree[1] / 1400)
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key)!.push(tree)
  }
  for (const forest of groups.values()) {
    const tree = new T.InstancedMesh(canopy, leaves, forest.length)
    const shade = new T.InstancedMesh(patch, shadow, forest.length)
    const greens = [0x60ae46, 0x389e66, 0x88bf43, 0x4db15a, 0xd5b345]
    forest.forEach(([x, z, h], i) => {
      matrix.makeScale(h, h * 1.22, h).setPosition(x, h * 0.81 + 2, z)
      tree.setMatrixAt(i, matrix)
      tree.setColorAt(i, rgb.set(greens[Math.floor(rand() * greens.length)]))
      shade.setMatrixAt(i, matrix.makeScale(h * 3.4, 1, h * 2.9).setPosition(x - h * 0.5, 3.03, z - h * 0.19))
    })
    scene.add(tree, shade)
  }
  return { ground, leaves }
}
