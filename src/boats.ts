import * as T from 'three/webgpu'

type Point = [number, number, number]
type Boat = [x: number, z: number, heading: number, scale: number]

// Hand-placed in open water using the shoreline and pier polygons. Headings
// measure radians from the positive X axis toward positive Z.
const fleet: Boat[] = [
  [-390, 5945, 2.47, 0.76],
  [242, 6069, -0.88, 0.87],
  [637, 5945, -0.24, 1.1],
  [982, 5784, 2.16, 0.84],
  [903, 7812, -1.55, 0.98],
  [-933, 7958, 0.3, 0.72],
  [-760, 8283, -0.37, 0.85],
  [-1762, 7755, 0.87, 0.95],
  [-533, 7028, -1.1, 0.69],
  [-963, 5341, 0.77, 0.91],
  [-624, 5072, -1.5, 0.9],
  [-1183, 4523, 1.7, 1.08],
  [-752, 4190, 2.2, 0.68],
  [-1215, 4079, -0.8, 0.86],
  [-1710, 3105, 0.53, 1],
  [-1664, 2074, -1.3, 0.78],
  [-1780, 1980, -1.1, 0.96],
  [-2260, 1258, 0.99, 0.85],
  [-2518, 630, -2.4, 0.87],
  [-2204, 271, -1.44, 1.04],
  [-2574, -814, 1.77, 0.79],
  [-2851, -1785, 1.2, 0.99],
  [-2318, -2812, -1.84, 0.76],
  [-2661, -3362, 2.31, 0.91],
  [-2380, -5230, -0.9, 0.95],
  [-2730, -6106, -1.5, 0.86],
  [-2610, -8128, 1.3, 0.72],
  [-3050, -9892, -2.1, 0.88],
  [-2990, -11650, 1.9, 1],
  [-3220, -12680, -1.4, 0.79],
  [1320, 5542, -2, 0.79],
  [1479, 4818, 1.96, 0.93],
  [1730, 4411, -0.7, 0.82],
  [2227, 3925, 2.2, 1.06],
  [2880, 3292, -0.49, 0.73],
  [2699, 2110, 1.1, 0.91],
  [2046, 670, 1.3, 0.87],
  [1692, -266, -1.3, 1.08],
  [1877, -1210, 1.62, 0.7],
  [1638, -2189, -1.71, 0.9],
  [1737, -2985, 1.5, 0.68],
  [1470, -6015, -1, 0.75],
]

// Baked vertex colours keep both sides of the sails luminous. The boats
// share one opaque draw and one feathered, translucent draw for the wakes.
export function addBoats(scene: T.Scene) {
  const hull: number[] = [],
    hues: number[] = [],
    foam: number[] = [],
    tint: number[] = []
  const rgb = new T.Color()
  fleet.forEach(([x, z, angle, scale], index) => {
    const c = Math.cos(angle) * scale,
      s = Math.sin(angle) * scale
    function add(vertices: number[], [u, y, v]: Point) {
      vertices.push(x + c * u - s * v, scale * y, z + s * u + c * v)
    }
    function face(color: number, ...p: Point[]) {
      rgb.setHex(color)
      for (let i = 2; i < p.length; i++) {
        for (const point of [p[0], p[i - 1], p[i]]) {
          add(hull, point)
          hues.push(rgb.r, rgb.g, rgb.b)
        }
      }
    }
    function wash(color: number, alpha: number[], ...points: Point[]) {
      rgb.setHex(color)
      for (let i = 2; i < points.length; i++) {
        for (const j of [0, i - 1, i]) {
          add(foam, points[j])
          tint.push(rgb.r, rgb.g, rgb.b, alpha[j])
        }
      }
    }

    const band = index % 2 === 0 ? 0xf23d26 : 0xffae13
    const navy = 0x164268,
      white = 0xfffced
    for (const side of [-1, 1]) {
      const rail: Point[] = [
        [-8, 2, side * 1.7],
        [-2, 2, side * 2.45],
        [4, 2, side * 1.85],
        [9, 2.6, 0],
      ]
      const waterline: Point[] = rail.map(([a, , b]) => [a * 0.92, 0, b * 0.78])
      face(0xffdfab, ...rail, [-8, 2, 0])
      for (let i = 0; i < 3; i++) {
        face(i === 0 ? navy : 0x245d83, rail[i], rail[i + 1], waterline[i + 1], waterline[i])
      }
      const v = side * 1.35
      face(0xf9f4dc, [-6, 2, v], [-5, 3.5, v], [-1.5, 3.5, v], [0, 2, v])
      face(navy, [-4.8, 2.5, v * 1.02], [-4.5, 3.2, v * 1.02], [-2, 3.2, v * 1.02], [-1.5, 2.5, v * 1.02])
      face(white, [-0.13, 2, 0], [0, 2, side * 0.17], [0, 21.6, 0])

      // A tapering line of spray diverges on each side of the transom.
      wash(
        0xf1ffff,
        [0.1, 0.87, 0.52, 0.05],
        [6, 0.22, side],
        [-7, 0.22, 4 * side],
        [-18, 0.22, 6.5 * side],
        [-7, 0.22, 2.4 * side],
      )
      wash(0xe9ffff, [0.62, 0, 0.14], [-7, 0.22, 4 * side], [-43, 0.22, 12 * side], [-23, 0.22, 6 * side])
    }
    face(white, [-8, 2, -1.7], [-8, 2, 1.7], [-7.36, 0, 1.33], [-7.36, 0, -1.33])
    face(white, [-5, 3.5, -1.35], [-5, 3.5, 1.35], [-1.5, 3.5, 1.35], [-1.5, 3.5, -1.35])
    face(band, [0, 21.6, 0], [-3.6, 20.9, 0.4], [0, 20.1, 0])

    // The cloth billows out at mid-chord, with a coloured reef band.
    for (const side of [-1, 1]) {
      const y = side < 0 ? 4.1 : 3.2
      const top = side < 0 ? 19.7 : 17.2
      function sail(t: number, u: number): Point {
        const chord = 8 * (1 - t)
        return [side * (0.42 + chord * u), y + (top - y) * t, (1 - t) * (u + Math.sin(Math.PI * u) * 1.32)]
      }
      for (const [a, b, shade] of [
        [0, 0.17, white],
        [0.17, 0.31, band],
        [0.31, 0.36, white],
        [0.36, 0.4, band],
        [0.4, 1, white],
      ]) {
        face(shade, sail(a, 0), sail(a, 0.5), sail(b, 0.5), sail(b, 0))
        face(shade === white ? 0xffebce : shade, sail(a, 0.5), sail(a, 1), sail(b, 1), sail(b, 0.5))
      }
    }
    wash(0x055778, [0, 0.57, 0, 0.58], [-13, 0.18, 1], [-3, 0.18, -4], [12, 0.18, 0], [-3, 0.18, 6])
    wash(0xe5ffff, [0.84, 0.84, 0], [-7, 0.25, 1.5], [-7, 0.25, -1.5], [-33, 0.25, -0.7])
  })

  function batch(positions: number[], colors: number[], transparent: boolean) {
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    geometry.setAttribute('color', new T.Float32BufferAttribute(colors, transparent ? 4 : 3))
    const mesh = new T.Mesh(
      geometry,
      new T.MeshBasicMaterial({
        vertexColors: true,
        side: T.DoubleSide,
        transparent,
        depthWrite: !transparent,
      }),
    )
    mesh.material.forceSinglePass = true
    mesh.name = transparent ? 'Wakes' : 'Sailboats'
    scene.add(mesh)
  }
  batch(hull, hues, false)
  batch(foam, tint, true)
}
