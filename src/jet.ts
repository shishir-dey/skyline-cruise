import * as T from 'three/webgpu'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const blue = 0x124dcc,
  midnight = 0x0b2869,
  gold = 0xffac0b,
  ivory = 0xfff7d9
const graphite = 0x172137,
  silver = 0xb4c7d6
const V = T.Vector3
const { sin, cos, PI } = Math

// Join closed cross-sections. The normals are smooth across paint boundaries,
// but each panel keeps a crisp, solid color even at very small screen sizes.
function loft<Row>(
  rows: Row[],
  sample: (row: Row, angle: number) => T.Vector3,
  paint: (row: Row, panel: number) => number,
  reverse = false,
) {
  const positions: number[] = [],
    indices: number[] = [],
    colors: number[] = []
  const count = 32,
    color = new T.Color()
  for (let i = 0; i < rows.length; i++) {
    for (let j = 0; j < count; j++) {
      const p = sample(rows[i], (2 * PI * j) / count)
      positions.push(p.x, p.y, p.z)
      if (i === rows.length - 1) continue
      const a = i * count + j,
        b = i * count + ((j + 1) % count)
      if (reverse) indices.push(a, b, a + count, b, b + count, a + count)
      else indices.push(a, a + count, b, b, a + count, b + count)
      color.setHex(paint(rows[i], j))
      for (let k = 0; k < 6; k++) colors.push(color.r, color.g, color.b)
    }
  }
  const indexed = new T.BufferGeometry()
  indexed.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  indexed.setIndex(indices)
  indexed.computeVertexNormals()
  const geometry = indexed.toNonIndexed()
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  return geometry
}

type Body = [z: number, halfWidth: number, height: number, axis: number, color?: number]
type Foil = [span: number, front: number, back: number, thickness: number, color?: number]

export function makeJet() {
  const model = new T.Group()
  model.name = 'Comet'
  const panels: T.BufferGeometry[] = []
  const engines: T.BufferGeometry[] = []
  const plumes: T.BufferGeometry[] = []
  function detail(source: T.BufferGeometry, tint: number) {
    const part = source.toNonIndexed()
    part.deleteAttribute('uv')
    const colors = new Float32Array(part.attributes.position.count * 3)
    const color = new T.Color(tint)
    for (let i = 0; i < colors.length; i += 3) color.toArray(colors, i)
    part.setAttribute('color', new T.BufferAttribute(colors, 3))
    panels.push(part)
  }

  // A rounded radome, broad wing roots, and raised spine between the engines.
  panels.push(
    loft<Body>(
      [
        [-6.55, 0.004, 0.004, -0.13, midnight],
        [-6.47, 0.115, 0.11, -0.13, ivory],
        [-6.19, 0.235, 0.23, -0.11, ivory],
        [-5.65, 0.43, 0.39, -0.07, ivory],
        [-5.13, 0.582, 0.52, -0.03, gold],
        [-4.94, 0.632, 0.56, -0.01, midnight],
        [-4.82, 0.66, 0.586, 0],
        [-4.18, 0.79, 0.68, 0.02],
        [-3.09, 0.94, 0.797, 0.055],
        [-2.2, 1.05, 0.878, 0.058],
        [-1.12, 1.27, 0.92, 0.066],
        [0.06, 1.45, 0.92, 0.05],
        [1.44, 1.34, 0.82, 0.023],
        [2.8, 1.12, 0.724, 0],
        [3.86, 0.84, 0.547, 0],
        [4.95, 0.38, 0.248, 0.054],
        [5.4, 0.028, 0.017, 0.086],
      ],
      ([z, w, h, y], a) => new V(w * sin(a), y + h * cos(a), z),
      ([z, , , , color], j) => {
        const arc = Math.min(j, 31 - j)
        if (arc === 0 && z >= -1.12) return ivory
        return color ?? (arc >= 11 ? ivory : arc === 8 ? gold : arc === 7 ? ivory : blue)
      },
    ),
  )

  // Smoked bubble with an arched frame, sloping down toward the nose.
  const canopy = new T.SphereGeometry(1, 44, 22, 0, 2 * PI, 0, PI / 2)
  const glass = canopy.attributes.position
  const blues: number[] = []
  const low = new T.Color(0x041632),
    high = new T.Color(0x53dcff)
  const hood = (x: number, y: number, z: number) =>
    new V(0.75 * x, 0.777 + 0.97 * y + 0.115 * z, -2.09 + 1.92 * z)
  for (let i = 0; i < glass.count; i++) {
    const y = glass.getY(i)
    const p = hood(glass.getX(i), y, glass.getZ(i))
    glass.setXYZ(i, p.x, p.y, p.z)
    const c = low.clone().lerp(high, 0.62 * y ** 4)
    blues.push(c.r, c.g, c.b)
  }
  canopy.computeVertexNormals()
  canopy.setAttribute('color', new T.Float32BufferAttribute(blues, 3))
  model.add(
    new T.Mesh(canopy, new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.42, roughness: 0.105 })),
  )
  const sill = Array.from({ length: 52 }, (_, i) => hood(sin((i * PI) / 26), 0, cos((i * PI) / 26)))
  detail(new T.TubeGeometry(new T.CatmullRomCurve3(sill, true), 52, 0.066, 8, true), ivory)
  const arch = Array.from({ length: 29 }, (_, i) =>
    hood(0.97 * cos((i * PI) / 28), 0.97 * sin((i * PI) / 28), 0.256),
  )
  detail(new T.TubeGeometry(new T.CatmullRomCurve3(arch), 28, 0.054, 8), graphite)

  for (const s of [-1, 1]) {
    // Flared scoops transition from a rounded rectangle to circular nozzles.
    const root = (v: number) => Math.sign(v) * Math.abs(v) ** 0.59
    panels.push(
      loft<Body>(
        [
          [-1.7, 0.01, 0.01, 1.29, graphite],
          [-1.89, 0.44, 0.45, 1.29, 0x050e22],
          [-2.29, 0.515, 0.55, 1.29, midnight],
          [-2.32, 0.576, 0.62, 1.29, ivory],
          [-2.29, 0.625, 0.667, 1.29, gold],
          [-2.11, 0.675, 0.711, 1.29],
          [-1.58, 0.758, 0.783, 1.28],
          [0, 0.887, 0.841, 1.19],
          [1.2, 0.941, 0.889, 1.08],
          [2.34, 0.926, 0.897, 1.03],
          [3.73, 0.855, 0.844, 0.985],
          [4.42, 0.812, 0.809, 0.98, ivory],
          [4.62, 0.785, 0.78, 0.98, gold],
          [4.71, 0.77, 0.77, 0.98],
        ],
        ([z, w, h, x], a) => {
          const rounded = T.MathUtils.smoothstep(z, -2.29, 2.8)
          const shift = (v: number) => T.MathUtils.lerp(root(v), v, rounded)
          return new V(
            s * (x + w * shift(sin(a))),
            -0.09 + h * shift(cos(a)),
            z - (1 - rounded) * 0.21 * cos(a),
          )
        },
        ([, , , , color], j) =>
          color ?? (j === 5 ? gold : j === 6 || j === 7 ? ivory : j >= 11 && j <= 20 ? midnight : blue),
        s < 0,
      ),
    )

    // The wings and smaller tailplanes both taper toward their clipped tips.
    const wing = (sections: Foil[], tail = false) =>
      panels.push(
        loft(
          sections,
          ([x, front, back, h], a) => {
            const z = front + (back - front) * (1 - cos(a)) * 0.5
            const y = (tail ? 0.025 - 0.049 * x : 0.022 + 0.036 * x) + h * sin(a) * (1 + 0.34 * cos(a))
            return new V(s * x, y, z)
          },
          ([, , , , color], j) => {
            const chord = Math.min(j, 31 - j)
            return color ?? (chord < 3 ? ivory : chord === 3 ? gold : chord >= 13 ? midnight : blue)
          },
          s > 0,
        ),
      )
    wing([
      [0.55, -2.03, 2.65, 0.355],
      [1.77, -1.86, 2.756, 0.296],
      [3.85, 0.08, 2.98, 0.196],
      [4.77, 0.92, 3.09, 0.154, ivory],
      [5.06, 1.18, 3.12, 0.137, blue],
      [5.22, 1.33, 3.14, 0.122, gold],
      [5.84, 1.89, 3.22, 0.094],
      [6.4, 2.39, 3.24, 0.073, midnight],
      [6.5, 2.52, 3.16, 0.046, midnight],
      [6.53, 2.58, 3.09, 0.001],
    ])
    detail(
      new T.SphereGeometry(1, 12, 8).scale(0.062, 0.066, 0.155).translate(s * 6.49, 0.265, 2.7),
      s > 0 ? 0x55ffb0 : 0xff4c3d,
    )
    wing(
      [
        [0.59, 2.92, 4.32, 0.233],
        [1.66, 3.51, 4.84, 0.178],
        [3.41, 4.86, 6.05, 0.104, gold],
        [3.83, 5.19, 6.11, 0.072, gold],
        [3.9, 5.33, 6.02, 0.001],
      ],
      true,
    )
    panels.push(
      loft<Foil>(
        [
          [0.29, 1.33, 4.78, 0.187],
          [0.86, 1.96, 4.86, 0.161],
          [1.92, 3.09, 5.16, 0.122],
          [2.22, 3.39, 5.26, 0.098, ivory],
          [2.43, 3.61, 5.32, 0.081, gold],
          [2.81, 4.01, 5.43, 0.06, gold],
          [2.875, 4.12, 5.38, 0.001],
        ],
        ([y, front, back, h], a) =>
          new V(s * (1.073 + y * 0.37) + h * sin(a), y, front + (back - front) * (1 - cos(a)) * 0.5),
        ([, , , , color], j) => color ?? (Math.min(j, 31 - j) > 11 ? midnight : blue),
      ),
    )

    // A swept lightning flash on the outer face of each canted stabilizer.
    const flash = new T.Shape()
    flash.moveTo(-s * 4.62, 2.05)
    flash.lineTo(-s * 3.29, 1.47)
    flash.lineTo(-s * 3.65, 1.45)
    flash.lineTo(-s * 2.62, 0.89)
    flash.lineTo(-s * 4.32, 1.64)
    flash.lineTo(-s * 3.94, 1.66)
    const badge = new T.ShapeGeometry(flash)
    const points = badge.attributes.position
    for (let i = 0; i < points.count; i++) {
      const y = points.getY(i)
      const thickness = 0.21 - 0.04 * y
      points.setXYZ(i, s * (1.073 + 0.37 * y + thickness), y, -s * points.getX(i))
    }
    badge.computeVertexNormals()
    detail(badge, ivory)

    const x = s * 0.98
    const nozzle = ([z, r]: number[], a: number) => new V(x + r * sin(a), -0.09 + r * cos(a), z)
    panels.push(
      loft(
        [
          [4.68, 0.776, graphite],
          [4.81, 0.772, silver],
          [4.9, 0.773, midnight],
          [4.96, 0.77, 0x435273],
          [5.51, 0.683, silver],
          [5.54, 0.641, graphite],
          [5.48, 0.594, graphite],
          [5.22, 0.55, graphite],
          [5.21, 0.01],
        ],
        nozzle,
        ([, , color], j) => (color === 0x435273 && j % 2 === 0 ? graphite : color),
      ),
    )
    engines.push(
      loft(
        [
          [5.43, 0.56, gold],
          [5.43, 0.442, 0xff5619],
          [5.43, 0.307, 0xfff3b5],
          [5.43, 0.001],
        ],
        nozzle,
        ([, , color]) => color,
      ),
    )
    const plume = new T.LatheGeometry(
      [0, 0.08, 0.29, 0.55, 1].map((z, i) => new T.Vector2([0.49, 0.528, 0.37, 0.29, 0.005][i], z)),
      24,
    )
    plume.rotateX(PI / 2).translate(x, -0.09, 0)
    const vertices = plume.attributes.position
    const colors: number[] = []
    for (let i = 0; i < vertices.count; i++) {
      const t = vertices.getZ(i)
      colors.push(1, 0.9 - t * 0.88, 0.33 - t * 0.32, 0.93 * (1 - t))
    }
    plume.setAttribute('color', new T.Float32BufferAttribute(colors, 4))
    plumes.push(plume)
  }
  model.add(
    new T.Mesh(
      mergeGeometries(panels),
      new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.267, metalness: 0.16 }),
    ),
  )
  const exhaust = new T.Mesh(mergeGeometries(engines), new T.MeshBasicMaterial({ vertexColors: true }))
  model.add(exhaust)
  // Only solid meshes are direct children, keeping hot gas out of collisions.
  const flames = new T.Mesh(
    mergeGeometries(plumes),
    new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }),
  )
  flames.position.z = 5.44
  exhaust.add(flames)
  return {
    model,
    update(_dt: number, time: number, boost: number) {
      const flicker = 0.98 + 0.04 * sin(37 * time) + 0.03 * sin(57 * time)
      exhaust.material.color.setScalar((0.72 + 1.65 * boost) * flicker)
      flames.scale.z = (0.22 + 3.75 * boost) * flicker
      flames.material.opacity = 0.32 + boost * 0.66
    },
  }
}
