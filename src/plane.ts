import * as THREE from 'three/webgpu'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const { sin, cos, PI } = Math
const red = '#f82220',
  cream = '#fff7dc',
  gold = '#ffbe32',
  navy = '#102839'
const alloy = '#d3e0e6',
  rubber = '#13202b'
const V = THREE.Vector3

// One paint atlas. Draw the fuselage in longitudinal and angular coordinates,
// the wings in plan view, and the rudder in side elevation.
function paint() {
  const canvas = document.createElement('canvas')
  canvas.width = 2048
  canvas.height = 1024
  const c = canvas.getContext('2d')!
  c.fillStyle = red
  c.fillRect(0, 0, canvas.width, canvas.height)
  const disk = (x: number, y: number, radius: number, color: string) => {
    c.fillStyle = color
    c.beginPath()
    c.arc(x, y, radius, 0, 2 * PI)
    c.fill()
  }
  for (const side of [-1, 1]) {
    c.setTransform(1024 / 7, 0, 0, (side * 512) / PI, (1024 * 2.5) / 7, 512)
    for (const z of [-2.22, -1.05, 1.51, 2.85]) {
      c.fillStyle = '#77151764'
      c.fillRect(z, 0, 0.012, PI)
      for (let a = 0.07; a < PI; a += 0.12) disk(z - 0.035, a, 0.011, '#61121173')
    }
    c.fillStyle = gold
    c.beginPath()
    c.moveTo(-2.45, 2.18)
    c.bezierCurveTo(0.5, 2.04, 1.57, 1.36, 4.24, 1.17)
    c.bezierCurveTo(1.57, 1.52, 0.5, 2.11, -2.45, 2.26)
    c.fill()
    c.fillStyle = cream
    c.beginPath()
    c.moveTo(-2.45, 1.47)
    c.bezierCurveTo(-0.2, 1.56, 1.3, 0.93, 4.25, 0.89)
    c.bezierCurveTo(1.15, 1.25, 0.72, 1.96, -2.45, 2.09)
    c.fill()
    for (let i = 0; i < 3; i++) {
      const z = -2.03 + i * 0.26
      c.save()
      c.translate(z, 1.24)
      c.rotate(0.27)
      c.beginPath()
      c.roundRect(-0.069, -0.18, 0.138, 0.44, 0.069)
      c.fillStyle = '#630f18'
      c.fill()
      c.strokeStyle = '#ffbd8590'
      c.lineWidth = 0.018
      c.stroke()
      c.restore()
    }
    c.translate(0.565, 1.437)
    c.scale(0.613, 0.62)
    disk(0, 0, 1, cream)
    disk(0, 0, 0.91, navy)
    c.fillStyle = cream
    c.beginPath()
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 0.36 : 0.78
      c.lineTo(r * sin((i * PI) / 5), -r * cos((i * PI) / 5))
    }
    c.fill()
  }
  // Hinges, rivets, and racing stripes.
  for (const tail of [false, true]) {
    c.setTransform(tail ? 498 : 1000, 0, 0, 490, tail ? 1543 : 1036, tail ? 523 : 11)
    for (const [x, w, color] of [
      [0.695, 0.092, cream],
      [0.813, 0.043, cream],
      [0.665, 0.011, gold],
    ] as const) {
      c.fillStyle = color
      c.fillRect(x, 0, w, 1)
    }
    c.strokeStyle = '#48000169'
    c.lineWidth = 0.0038
    c.beginPath()
    c.moveTo(0.414, 0.92)
    c.lineTo(0.414, 0.662)
    c.lineTo(0.89, 0.625)
    c.lineTo(0.89, 0.834)
    c.stroke()
    if (!tail) {
      for (let i = 1; i < 34; i++) disk(0.414 + i * 0.014, 0.644 - i * 0.001, 0.0021, '#51000088')
      const shade = c.createLinearGradient(0.09, 0, 0.285, 0)
      shade.addColorStop(0, '#550000c4')
      shade.addColorStop(1, '#55000000')
      c.fillStyle = shade
      c.fillRect(0, 0, 0.3, 1)
    }
  }
  // A hand-lettered 7. UVs reverse on the opposite side of the fin.
  c.setTransform(495, 0, 0, 490, 1033, 523)
  c.fillStyle = cream
  c.fillRect(0, 0.104, 1, 0.061)
  c.fillStyle = gold
  c.fillRect(0, 0.181, 1, 0.013)
  c.beginPath()
  c.moveTo(0.306, 0.267)
  c.lineTo(0.719, 0.267)
  c.lineTo(0.702, 0.363)
  c.lineTo(0.464, 0.677)
  c.lineTo(0.307, 0.677)
  c.lineTo(0.56, 0.371)
  c.lineTo(0.284, 0.371)
  c.closePath()
  c.fillStyle = cream
  c.strokeStyle = '#761327'
  c.lineWidth = 0.03
  c.stroke()
  c.fill()
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

type Vertex = [number, number, number, number, number]

// Sweep a ring or an open arc along a set of stations.
function skin(
  rows: number,
  cols: number,
  point: (row: number, t: number) => Vertex,
  reverse = false,
  closed = true,
) {
  const positions: number[] = [],
    uv: number[] = [],
    indices: number[] = []
  for (let i = 0; i <= rows; i++) {
    for (let j = 0; j <= cols; j++) {
      const [x, y, z, u, v] = point(i, j / cols)
      positions.push(x, y, z)
      uv.push(u / 2048, 1 - v / 1024)
      if (i === rows || j === cols) continue
      const a = i * (cols + 1) + j,
        b = a + cols + 1
      indices.push(a, b, a + 1, a + 1, b, b + 1)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(reverse ? indices.reverse() : indices)
  g.computeVertexNormals()
  if (closed) {
    const n = g.getAttribute('normal')
    for (let i = 0; i <= rows; i++) {
      const first = i * (cols + 1),
        last = first + cols
      const v = new V().fromBufferAttribute(n, first).add(new V().fromBufferAttribute(n, last)).normalize()
      n.setXYZ(first, v.x, v.y, v.z)
      n.setXYZ(last, v.x, v.y, v.z)
    }
  }
  return g
}

function propWash() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const c = canvas.getContext('2d')!
  c.translate(128, 128)
  c.rotate(-PI / 2)
  for (let i = 0; i < 3; i++) {
    c.rotate((PI * 2) / 3)
    for (let j = 0; j < 88; j++) {
      c.globalAlpha = 0.18 * (1 - j / 88) ** 2 + 0.025
      c.beginPath()
      c.moveTo(0, 0)
      c.arc(0, 0, 124, 0.024 * j, 0.024 * (j + 1))
      c.fillStyle = navy
      c.fill()
      c.beginPath()
      c.arc(0, 0, 118, 0.024 * j, 0.024 * (j + 1))
      c.strokeStyle = gold
      c.lineWidth = 12
      c.globalAlpha *= 3
      c.stroke()
    }
  }
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  return new THREE.Mesh(
    new THREE.PlaneGeometry(4.48, 4.48),
    new THREE.MeshBasicMaterial({ map, transparent: true, side: THREE.DoubleSide, depthWrite: false }),
  )
}

export function makePlane(livery: THREE.Texture = paint(), wash: THREE.Object3D = propWash()) {
  const model = new THREE.Group()
  const paintwork: THREE.BufferGeometry[] = [],
    trim: THREE.BufferGeometry[] = []
  const metal: THREE.BufferGeometry[] = [],
    blades: THREE.BufferGeometry[] = []

  function tint(g: THREE.BufferGeometry, color: string, parts = trim) {
    const rgb = new THREE.Color(color)
    const colors = new Float32Array(3 * g.getAttribute('position').count)
    for (let i = 0; i < colors.length; i += 3) rgb.toArray(colors, i)
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    parts.push(g)
  }

  function rail(points: THREE.Vector3[], radius: number, color: string, list = metal) {
    const path = new THREE.CatmullRomCurve3(points)
    tint(new THREE.TubeGeometry(path, points.length, radius, 7), color, list)
  }

  function revolve(profile: number[][], color: string, parts = trim) {
    const g = new THREE.LatheGeometry(
      profile.map(([z, r]) => new THREE.Vector2(r, z)),
      40,
    )
    tint(g.rotateX(PI / 2), color, parts)
  }

  // Fuselage, radial cowling, front intake and spinner.
  const hull = new THREE.CatmullRomCurve3([
    new V(-2.46, 1.08),
    new V(-1.35, 1.16),
    new V(-0.21, 1.13),
    new V(0.87, 0.963),
    new V(2.26, 0.587),
    new V(3.47, 0.339),
    new V(3.95, 0.247),
    new V(4.14, 0.143),
    new V(4.19, 0.01),
  ])
  const stations = hull.getPoints(32)
  const axis = (z: number) => 0.023 * (z + 2.46)
  paintwork.push(
    skin(32, 48, (i, t) => {
      const { x: z, y: r } = stations[i]
      const a = (2 * t - 1) * PI
      return [r * sin(a), axis(z) + r * cos(a), z, ((z + 2.5) * 1024) / 7, t * 1024]
    }),
  )
  revolve(
    [
      [-3.34, 0.78],
      [-3.36, 0.94],
      [-3.31, 1.045],
      [-3.18, 1.11],
      [-2.73, 1.165],
      [-2.53, 1.17],
      [-2.42, 1.15],
      [-2.4, 1.03],
    ],
    red,
  )
  revolve(
    [
      [-2.64, 1.177],
      [-2.5, 1.178],
      [-2.46, 1.17],
    ],
    cream,
  )
  revolve(
    [
      [-3.322, 0.795],
      [-3.383, 0.837],
      [-3.381, 0.915],
      [-3.335, 0.996],
    ],
    alloy,
    metal,
  )
  revolve(
    [
      [-3.27, 0],
      [-3.27, 0.827],
    ],
    navy,
  )
  for (let i = 0; i < 12; i++) {
    const spoke = new THREE.BoxGeometry(0.052, 0.455, 0.05)
    tint(spoke.translate(0, 0.595, -3.3).rotateZ((PI * i) / 6), '#82949d', metal)
  }
  revolve(
    [
      [-3.65, 0.26],
      [-3.21, 0.26],
    ],
    rubber,
  )
  revolve(
    [
      [-4.406, 0.001],
      [-4.38, 0.141],
      [-4.25, 0.298],
      [-4.03, 0.426],
      [-3.87, 0.47],
      [-3.795, 0.44],
      [-3.79, 0],
    ],
    red,
  )
  revolve(
    [
      [-3.87, 0.469],
      [-3.81, 0.484],
      [-3.762, 0.454],
      [-3.761, 0.03],
    ],
    alloy,
    metal,
  )

  // A continuous canopy, trimmed where each side meets the hull.
  const canopy = new THREE.CatmullRomCurve3([
    new V(-1.79, 0.01, 0),
    new V(-1.55, 0.454, 0.26),
    new V(-1.05, 0.716, 0.648),
    new V(-0.39, 0.79, 0.83),
    new V(0.32, 0.725, 0.761),
    new V(0.98, 0.558, 0.484),
    new V(1.51, 0.295, 0.184),
    new V(1.72, 0.01, 0),
  ]).getPoints(28)
  const hood = (i: number, t: number) => {
    const { x: z, y: width, z: height } = canopy[i]
    const a = PI * (t - 0.5)
    const hi = stations.findIndex((p) => p.x > z)
    const lo = stations[hi - 1],
      up = stations[hi]
    const r = THREE.MathUtils.lerp(lo.y, up.y, (z - lo.x) / (up.x - lo.x))
    const x = width * sin(a)
    return new V(x, axis(z) + Math.sqrt(r * r - x * x) + height * cos(a), z)
  }
  const glass = skin(
    28,
    20,
    (i, t) => {
      const p = hood(i, t)
      return [p.x, p.y, p.z, 0, 0]
    },
    false,
    false,
  )
  const blues = [],
    horizon = new THREE.Color('#06233d'),
    sky = new THREE.Color('#51c7e3')
  for (let i = 0; i < glass.attributes.position.count; i++) {
    const n = glass.getAttribute('normal').getY(i)
    const color = horizon.clone().lerp(sky, Math.max(0, n) ** 2 * 0.71)
    blues.push(color.r, color.g, color.b)
  }
  glass.setAttribute('color', new THREE.Float32BufferAttribute(blues, 3))
  model.add(
    new THREE.Mesh(
      glass,
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        metalness: 0.42,
        roughness: 0.115,
        envMapIntensity: 1.18,
      }),
    ),
  )
  for (const t of [0, 1]) {
    const sill = canopy.map((_, i) => hood(i, t))
    rail(sill, 0.071, '#661420', trim)
    rail(
      sill.map((v) => v.clone().add(new V(0, 0.042, 0))),
      0.042,
      alloy,
    )
  }
  for (const i of [8, 20]) {
    const arch = Array.from({ length: 21 }, (_, j) => hood(i, j / 20))
    rail(arch, 0.055, '#312735', trim)
    rail(
      arch.map((p, j) =>
        p.clone().add(new V(-cos((j * PI) / 20), sin((j * PI) / 20), 0).multiplyScalar(0.028)),
      ),
      0.04,
      alloy,
    )
  }

  for (const s of [-1, 1]) {
    // Low, slightly upswept wings and stabilizers. Station data contains
    // span, leading edge, trailing edge and thickness.
    for (const tail of [false, true]) {
      const sections = tail
        ? [
            [0, 2.37, 3.92, 0.153],
            [1.4, 2.71, 3.97, 0.126],
            [1.9, 2.98, 3.96, 0.096],
            [2.14, 3.21, 3.9, 0.063],
            [2.23, 3.41, 3.76, 0.04],
            [2.25, 3.57, 3.58, 0.003],
          ]
        : [
            [0.32, -2.32, 0.95, 0.344],
            [1, -2.23, 0.893, 0.313],
            [1.4, -2.12, 0.8, 0.247],
            [2.6, -1.96, 0.754, 0.227],
            [5.25, -1.49, 0.645, 0.172],
            [5.66, -1.35, 0.573, 0.145],
            [5.85, -1.16, 0.456, 0.116],
            [5.955, -0.897, 0.25, 0.081],
            [6, -0.61, -0.031, 0.044],
            [6.013, -0.332, -0.328, 0.003],
          ]
      paintwork.push(
        skin(
          sections.length - 1,
          32,
          (i, t) => {
            const [x, front, back, h] = sections[i],
              a = 2 * PI * t
            const z = front + (back - front) * (0.5 - 0.5 * cos(a))
            const y = (tail ? 0.12 : -0.468 + x * 0.097) + h * sin(a) * (1 + 0.31 * cos(a))
            return tail
              ? [s * x, y, z, 1543 + (498 * x) / 2.26, 523 + (490 * (z - 2.21)) / 1.98]
              : [s * x, y, z, 1036 + (1000 * x) / 6.02, 11 + (490 * (z + 2.42)) / 3.55]
          },
          s > 0,
        ),
      )
    }
    const fin = [
      [-0.03, 1.66, 4.2, 0.19],
      [0.5, 1.96, 4.28, 0.17],
      [1.55, 2.435, 4.367, 0.137],
      [1.855, 2.65, 4.34, 0.112],
      [2.02, 2.859, 4.224, 0.08],
      [2.13, 3.17, 4.01, 0.049],
      [2.162, 3.59, 3.61, 0.002],
    ]
    paintwork.push(
      skin(
        fin.length - 1,
        16,
        (i, t) => {
          const [y, front, back, width] = fin[i]
          const z = front + (back - front) * (0.5 - 0.5 * cos(PI * t))
          const u = THREE.MathUtils.clamp(0.5 + (s * (3.37 - z)) / 2.63, 0, 1)
          return [s * width * sin(PI * t), y, z, 1033 + 495 * u, 523 + (490 * (2.29 - y)) / 2.5]
        },
        s < 0,
        false,
      ),
    )

    // Fixed gear and rounded wheel pants.
    rail([new V(s * 0.59, -0.74, -1.37), new V(s * 1.19, -1.8, -1.43)], 0.115, alloy)
    rail([new V(s * 0.76, -0.69, -0.27), new V(s * 1.19, -1.8, -1.43)], 0.056, navy, trim)
    const wheel = (g: THREE.BufferGeometry, offset = 0) => g.translate(s * (1.2 + offset), -1.813, -1.468)
    tint(wheel(new THREE.TorusGeometry(0.31, 0.138, 9, 24).rotateY(PI / 2)), rubber)
    tint(wheel(new THREE.CylinderGeometry(0.225, 0.225, 0.26, 20).rotateZ(PI / 2)), alloy, metal)
    tint(wheel(new THREE.SphereGeometry(0.125, 12, 8).scale(0.46, 1, 1), 0.13), red)
    tint(wheel(new THREE.SphereGeometry(1, 20, 10).scale(0.244, 0.24, 0.587).translate(0, 0.24, 0.07)), red)

    const lens = new THREE.SphereGeometry(1, 12, 8).scale(0.071, 0.055, 0.136)
    tint(lens.translate(s * 5.978, 0.116, -0.547), s < 0 ? '#ff886a' : '#5dfeb5')
  }
  rail([new V(0, -0.12, 3.54), new V(0, -0.49, 3.77)], 0.057, alloy)
  tint(new THREE.TorusGeometry(0.156, 0.084, 8, 18).rotateY(PI / 2).translate(0, -0.52, 3.8), rubber)
  tint(
    new THREE.CylinderGeometry(0.116, 0.116, 0.123, 16).rotateZ(PI / 2).translate(0, -0.52, 3.8),
    alloy,
    metal,
  )

  for (const [parts, options] of [
    [paintwork, { map: livery, metalness: 0.11, roughness: 0.255 }],
    [trim, { vertexColors: true, metalness: 0.1, roughness: 0.256 }],
    [metal, { vertexColors: true, metalness: 0.57, roughness: 0.252 }],
  ] as const) {
    model.add(new THREE.Mesh(mergeGeometries(parts), new THREE.MeshStandardMaterial(options)))
  }
  for (let i = 0; i < 3; i++) {
    const blade = (g: THREE.BufferGeometry) => g.rotateZ((i * 2 * PI) / 3)
    tint(blade(new THREE.SphereGeometry(1, 14, 8).scale(0.18, 1, 0.066).translate(0, 1.11, 0)), navy, blades)
    tint(
      blade(new THREE.SphereGeometry(1, 14, 8).scale(0.118, 0.183, 0.053).translate(0, 1.984, 0)),
      gold,
      blades,
    )
  }
  const prop = new THREE.Mesh(
    mergeGeometries(blades),
    new THREE.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      vertexColors: true,
      opacity: 0.485,
    }),
  )
  prop.position.z = -3.637
  prop.add(wash)
  model.add(prop)
  model.name = 'No. 7'
  return {
    model,
    update(dt: number, _time: number, boost: number) {
      prop.rotation.z = (prop.rotation.z + dt * (18 + boost * 14)) % (2 * PI)
      prop.material.opacity = 0.485 - 0.21 * boost
    },
  }
}
