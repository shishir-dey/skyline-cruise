import type { Builder, Point } from './kit.ts'

const { cos, sin, PI, hypot, abs, max, min, floor } = Math
const turn = 2 * PI
const saturate = (n: number) => max(0, min(1, n))

// Successive irregular contours give the distant skyline actual ridges and
// valleys. A common radial offset at each azimuth keeps the ribs connected.
function peak(
  b: Builder,
  x: number,
  z: number,
  r: number,
  h: number,
  rock: number,
  shade: number,
  cap: number,
) {
  const n = 17
  const skew = (b.rand() - 0.5) * 0.45
  const facets = Array.from({ length: n }, () => 0.74 + b.rand() * 0.38)
  let next: Point[] = []
  for (const [size, y] of [
    [1, -0.05],
    [0.67, 0.29],
    [0.36, 0.63],
    [0.14, 0.88],
  ]) {
    const layer: Point[] = facets.map((d, j) => {
      const theta = (turn * j) / n
      return [
        x + r * (size * d * cos(theta) + y * skew),
        h * (y + b.rand() * 0.11 - 0.065),
        z + r * size * d * sin(theta) * 0.8,
      ]
    })
    if (next.length)
      for (let j = 0; j < n; j++) {
        const k = (j + 1) % n
        const stone = facets[j] < 0.9 ? shade : rock
        b.face(y > 0.8 && j % 3 ? cap : stone, next[j], next[k], layer[j])
        b.face(y > 0.8 || (y > 0.5 && facets[j] > 0.99) ? cap : stone, next[k], layer[k], layer[j])
      }
    next = layer
  }
  next.forEach((p, j) => b.face(cap, p, next[(j + 1) % n], [x + skew * r, h, z]))
}

function horizon(b: Builder, rock: number, shade: number, cap: number) {
  for (let i = 0; i < 42; i++) {
    const a = (turn * i) / 42
    const scale = 1 / max(abs(cos(a)), abs(sin(a)))
    peak(
      b,
      4900 * cos(a) * scale,
      6100 * sin(a) * scale,
      950 + b.rand() * 900,
      350 + b.rand() * 535,
      rock,
      shade,
      cap,
    )
  }
}

function cactus(b: Builder, x: number, z: number, h: number) {
  const y = b.height(x, z) - 1.5
  const green = b.rand() < 0.5 ? 0x42734b : 0x66873c
  b.cone(green, x, y, z, h * 0.085, h * 0.063, h, 7)
  for (const s of [-1, 1]) {
    const base = y + h * (0.3 + b.rand() * 0.24)
    const knee: Point = [x + h * 0.19 * s, base + 0.067 * h, z + 0.07 * s * h]
    b.rod(green, [x, base, z], knee, h * 0.054, 5)
    b.rod(green, knee, [knee[0], base + 0.32 * h, knee[2]], h * 0.054, 5, h * 0.039)
  }
}

// A warped honeycomb splits into individual ridges at the margin of the
// brine. Draw three edges per cell so adjacent salt polygons share seams.
function crust(b: Builder) {
  const r = 68
  const point = (x: number, z: number): Point => {
    const a = x + 18 * sin(z / 148 + x / 97)
    const c = z + 17 * cos(x / 106 - z / 112)
    return [a, 1.64, c]
  }
  for (let i = -36; i <= 36; i++)
    for (let j = -40; j <= 40; j++) {
      const x = i * 1.5 * r,
        z = (j + (i & 1) / 2) * r * Math.sqrt(3)
      if (b.height(x, z) < 1.45) continue
      let p = point(x + r, z)
      for (let k = 1; k <= 3; k++) {
        const q = point(x + r * cos((k * PI) / 3), z + r * sin((k * PI) / 3))
        if (b.height(p[0], p[2]) > 1.45 && b.height(q[0], q[2]) > 1.45) {
          const dx = (q[2] - p[2]) * 0.036,
            dz = (p[0] - q[0]) * 0.036
          b.face(0xb4cde2, p, q, [q[0] + dx, q[1], q[2] + dz], [p[0] + dx, p[1], p[2] + dz])
        }
        p = q
      }
    }
}

export function uyuni(b: Builder) {
  b.water(0xb4e1fa, 0x639eda, 0.96)
  const islands = [
    [490, 370, 340, 245, 124],
    [-1510, -1600, 515, 480, 180],
    [2200, -2800, 230, 350, 96],
    [-2350, 3410, 630, 390, 157],
  ]
  b.terrain(
    (x, z) => {
      const channel = abs(x + 235 + 160 * sin(z / 315)) - 225 + 100 * sin(z / 228)
      let y = min(1.5, 0.025 * (channel + 95 * b.noise(x / 158, z / 158)))
      for (const [cx, cz, w, d, h] of islands) {
        const u = (x - cx) / w,
          v = (z - cz) / d
        const alpha = 1 - u * u - v * v
        if (alpha > 0) y = max(y, alpha * (h + 26 * b.noise(x / 73, z / 73) + 22 * b.noise(x / 107, z / 89)))
      }
      return y
    },
    (x, z, y) =>
      y > 8
        ? y > 60
          ? 0xa26b53
          : 0xd79f63
        : y < 0.45
          ? 0x96c7ec
          : b.noise(x / 212, z / 147) > 0.15
            ? 0xfff9f1
            : 0xe6f2ff,
    50,
  )
  crust(b)
  horizon(b, 0xa97d82, 0x7e6382, 0xeedac6)
  for (let i = -4; i <= 4; i++) {
    const r = i === 0 ? 1280 : 730
    peak(
      b,
      i * 810 + 135,
      -1420 - abs(i) * 175,
      r,
      i === 0 ? 555 : 215 + b.rand() * 172,
      0xb68078,
      0x835e72,
      0xffede1,
    )
  }
  for (const [cx, cz, w, d] of islands) {
    for (let j = 0; j < 164; j++) {
      const x = cx + w * (2 * b.rand() - 1),
        z = cz + d * (2 * b.rand() - 1),
        y = b.height(x, z)
      if (y < 8) continue
      if (j % 3) cactus(b, x, z, 14 + 25 * b.rand())
      else b.ball(0x805849, x, y, z, 18, 10 + b.rand() * 10, 15)
    }
  }
  // The salt harvest and a line of tiny four-wheel drives on the edge of the flats.
  for (const s of [-1, 1]) {
    const cx = s < 0 ? -750 : 135
    for (let i = 0; i < 8; i++)
      for (let j = 0; j < 3; j++) {
        const x = cx + 58 * j,
          z = 1150 - i * 58
        if (b.height(x, z) > 1.45) b.cone(0xfffcf0, x, 1.3, z, 24, 4, 15 + 10 * b.rand(), 10)
      }
    for (let j = 0; j < 3; j++) {
      const x = (s < 0 ? -800 : 330) + j * 27,
        z = 1285 - j * 48
      b.box(0x35414d, x, 5, z, 28, 12, 17)
      b.box([0xf65534, 0xffcf41, 0xfffced][j], x, 5, z, 33, 7, 18)
      b.box(0xfff8e9, x, 17, z, 28, 2, 18)
      for (const a of [-1, 1])
        for (const c of [-1, 1]) b.ball(0x172b3d, x + a * 10, 5, z + c * 8, 4.5, 4.5, 2)
    }
  }
}

function thorn(b: Builder, x: number, z: number, h: number, green: boolean) {
  const y = b.height(x, z) - 1
  const bark = green ? 0x704532 : 0x48252d
  const lean = b.rand() - 0.5
  const fork: Point = [x + lean * h * 0.38, y + h * 0.43, z]
  b.rod(bark, [x, y, z], fork, h * 0.072, 5, h * 0.048)
  if (!green && y < 12) {
    b.face(
      0xc28f76,
      [x - 3, y + 1.18, z - 2],
      [x + 2, y + 1.18, z + 3],
      [x - h * 0.87, y + 1.18, z + h * 0.44],
    )
  }
  for (const s of [-1, 1]) {
    const elbow: Point = [fork[0] + s * h * 0.25, y + h * 0.63, z + lean * h * s * 0.47]
    const end: Point = [elbow[0] + s * h * 0.09, y + h * (0.85 + 0.25 * b.rand()), elbow[2]]
    b.rod(bark, fork, elbow, h * 0.05, 5, h * 0.034)
    b.rod(bark, elbow, end, h * 0.034, 5, h * 0.012)
    b.rod(bark, elbow, [elbow[0] + s * h * 0.24, y + h * 0.77, elbow[2] + h * 0.18], h * 0.023, 4, h * 0.005)
    if (green) b.ball(s < 0 ? 0x887538 : 0xb6af44, ...end, h * 0.65, h * 0.2, h * 0.49)
  }
}

export function namibia(b: Builder) {
  // Offset the crests in successive waves. The steep lee face is shorter
  // than the windward slope, with a light mineral pan cutting through both.
  const pans = [
    [-74, 1110, 375, 668],
    [1290, -780, 385, 1210],
    [-1760, -2080, 490, 750],
    [-2340, 2885, 390, 1060],
    [2200, 3200, 630, 570],
  ]
  function phase(x: number, z: number) {
    const u = (x + 138 * sin(z / 290) + 111 * sin(z / 460 + x / 540) + 46 * cos(x / 378 + z / 190)) / 962
    return u - floor(u)
  }
  b.terrain(
    (x, z) => {
      let flatten = 1
      for (const [cx, cz, rx, rz] of pans) {
        const d = hypot((x - cx) / rx, (z - cz) / rz)
        if (d < 2) flatten = min(flatten, saturate((d - 1 + 0.17 * b.noise(x / 244, z / 263)) * 1.4))
      }
      const u = phase(x, z)
      const slope = u < 0.48 ? u / 0.48 : (1 - u) / 0.52
      const h = 183 + 112 * b.noise(x / 770, z / 605) + 68 * cos(z / 370 + x / 340)
      return (
        12 +
        flatten *
          (28 + max(52, h) * slope ** 1.35 + 18 * b.noise(x / 570, z / 480) + 5 * sin(x / 195 - z / 44))
      )
    },
    (x, z, y) => {
      if (y < 13) return 0xffebcc
      if (y < 30) return 0xf4be75
      const u = phase(x, z)
      if (u > 0.45 && u < 0.51) return 0xffae58
      if (u < 0.45) return y > 92 ? 0xc94f2d : 0xe97936
      return y > 103 ? 0xff9034 : 0xffaf52
    },
    45,
  )
  horizon(b, 0xa95742, 0x743d44, 0xffb667)
  for (const [cx, cz, w, d] of pans) {
    for (let j = 0; j < 65; j++) {
      const x = cx + (2 * b.rand() - 1) * w * 1.23,
        z = cz + (2 * b.rand() - 1) * d * 1.23
      const y = b.height(x, z)
      if (y < 12.01 || (y > 22 && y < 55)) thorn(b, x, z, 18 + b.rand() * 32, y > 22)
    }
  }
  for (let i = 0; i < 2100; i++) {
    const x = (b.rand() - 0.5) * 8400,
      z = (b.rand() - 0.5) * 10900,
      y = b.height(x, z)
    if (y < 31 || y > 71) continue
    if (i % 6 === 1) thorn(b, x, z, 20 + b.rand() * 24, true)
    else b.ball(b.rand() > 0.5 ? 0xc26940 : 0xae913c, x, y, z, 9, 6, 8)
  }
}

// Nested crater rings fold down and inward at the vent. Each radial row
// reuses a common set of flutes so snow sits in connected gullies.
function volcano(b: Builder, x: number, z: number, r: number, h: number, active: boolean) {
  const sides = 42
  const flutes = Array.from({ length: sides }, () => b.rand() - 0.5)
  const lava = active ? 0xff5b21 : 0xa8daee
  let last: Point[] = []
  const profile = [
    [1, -0.05],
    [0.77, 0.104],
    [0.49, 0.36],
    [0.315, 0.595],
    [0.22, 0.77],
    [0.123, 0.96],
    [0.095, 1],
    [0.073, 0.927],
    [0.057, 0.892],
  ]
  profile.forEach(([width, lift], row) => {
    const layer: Point[] = flutes.map((d, j) => {
      const a = (j * turn) / sides
      const radius = width * r * (1 + d * 0.142)
      const height = lift + (row === profile.length - 1 ? 0 : (row === 3 ? 0.18 : 0.042) * d)
      return [x + radius * cos(a), h * height, z + radius * sin(a)]
    })
    if (row)
      for (let j = 0; j < sides; j++) {
        const k = (j + 1) % sides
        const rock = flutes[j] < 0.02 ? 0x513e4b : 0x845757
        const snow = flutes[j] > 0.04 ? 0xe8f4ff : 0xb7d6ed
        const color =
          row === 1
            ? flutes[j] < 0
              ? 0x546e3b
              : 0x728747
            : row === 2
              ? flutes[j] < -0.2
                ? 0x564a47
                : flutes[j] < 0.2
                  ? 0x776047
                  : 0x916a59
              : row > 6
                ? 0x4a2b34
                : row === 6 && active
                  ? rock
                  : row > 3 || (row === 3 && flutes[j] < -0.17)
                    ? snow
                    : rock
        b.face(color, last[j], last[k], layer[k], layer[j])
        if (active && row >= 3 && (j === 9 || j === 13 || j === 29 || j === 37)) {
          const edge = (p: Point, q: Point, t: number): Point => [
            p[0] + (q[0] - p[0]) * t,
            p[1] + (q[1] - p[1]) * t + 1.3,
            p[2] + (q[2] - p[2]) * t,
          ]
          const a = last[j],
            c = last[k],
            d = layer[k],
            e = layer[j]
          b.glow(lava, edge(a, c, 0.48), edge(a, c, 0.69), edge(a, d, 0.69), edge(a, d, 0.48))
          b.glow(lava, edge(a, d, 0.48), edge(a, d, 0.69), edge(e, d, 0.69), edge(e, d, 0.48))
        }
      }
    last = layer
  })
  b.face(lava, ...last)
  if (active) b.glow(0xff9a2c, ...last.map(([a, y, c]): Point => [a, y + 0.55, c]))
}

function stack(b: Builder, x: number, z: number, r: number, h: number) {
  const n = 9
  const ridge = Array.from({ length: n }, () => 0.73 + b.rand() * 0.32)
  let last: Point[] = []
  for (const [width, base, color] of [
    [1.41, -0.03, 0x92dddf],
    [1, 0.023, 0xc8e0df],
    [0.88, 0.21, 0x393442],
    [0.56, 0.79, 0x654c48],
    [0.28, 0.95, 0x4e4247],
  ]) {
    const next: Point[] = ridge.map((d, j) => {
      const a = (turn * j) / n
      return [x + r * (width * d * cos(a) - 0.24 * base), base * h * d, z + r * width * d * sin(a)]
    })
    if (last.length)
      for (let j = 0; j < n; j++) {
        const k = (j + 1) % n
        b.face(color, last[j], last[k], next[k], next[j])
      }
    last = next
  }
  b.face(0x93ac51, ...last)
}

export function kamchatka(b: Builder) {
  b.water(0x3297ae, 0x0a4676, 0.09)
  b.terrain(
    (x, z) => {
      const coast = min(
        z + 46 + 326 * sin(x / 683),
        1010 + 227 * sin(z / 570) + 144 * cos(z / 200) - abs(x - 195 * sin(z / 1200)),
      )
      const rough = b.noise(x / 207, z / 204) * 62 + b.noise(x / 672, z / 552) * 117
      return min(max(9, 128 + rough), 48 - 0.81 * coast + rough)
    },
    (x, z, y) =>
      y < 12
        ? 0x9f8470
        : y < 44
          ? 0x694e43
          : y > 172
            ? 0x3a684d
            : b.noise(x / 228, z / 274) > 0.35
              ? 0xa3a941
              : 0x688945,
  )
  horizon(b, 0x74616a, 0x454467, 0xd7ebff)
  const cones = [
    [98, -279, 1260, 595],
    [-1360, 51, 956, 482],
    [1547, -786, 1050, 540],
    [-1180, -2960, 1440, 583],
    [840, -3780, 1468, 465],
    [2620, 2910, 996, 397],
  ]
  cones.forEach(([x, z, r, h], i) => volcano(b, x, z, r, h, i === 0 || i === 3))
  // Three Brothers at the mouth of Avacha Bay.
  stack(b, -224, 1155, 76, 212)
  stack(b, -347, 1230, 64, 160)
  stack(b, -444, 1264, 47, 115)
  for (let i = 0; i < 59; i++) {
    const x = (i % 2 ? 1 : -1) * (480 + b.rand() * 480),
      z = 370 + b.rand() * 4600
    if (b.height(x, z) < 0) stack(b, x, z, 22 + b.rand() * 51, 21 + b.rand() * 78)
  }
  for (let i = 0; i < 4700; i++) {
    const x = (b.rand() - 0.5) * 8400,
      z = (b.rand() - 0.5) * 10900,
      y = b.height(x, z)
    if (y < 37 || cones.some(([a, c, r]) => hypot(a - x, c - z) < r * 0.89)) continue
    const h = 17 + b.rand() * 39
    if (i % 14 === 0) {
      b.box(0xef8654, x, y - 12, z, 32, 27, 20)
      b.roof(0x4c2935, x, y + 15, z, 40, 10, 27)
    } else b.cone(i % 3 === 1 ? 0x336051 : 0x1e5248, x, y - 4, z, h * 0.37, 0.7, h, 6)
  }
}

const snow = 0xe7faff
function floe(b: Builder, x: number, z: number, w: number, d: number, h: number) {
  const n = 8
  const a = Array.from({ length: n }, () => 0.71 + b.rand() * 0.29)
  let last: Point[] = []
  for (const [r, lift, c] of [
    [1.12, -0.3, 0x50cce1],
    [1, 0.11, 0x27b7da],
    [0.91, 0.84, 0x79d6f4],
    [0.83, 1, snow],
  ]) {
    const layer: Point[] = a.map((size, i) => {
      const theta = (turn * i) / n
      return [x + r * w * cos(theta) * size, lift * h, z + r * d * sin(theta) * size]
    })
    if (last.length)
      last.forEach((p, i) => {
        const j = (i + 1) % n
        b.face(c, p, last[j], layer[j], layer[i])
      })
    last = layer
  }
  b.face(snow, ...last)
}

function iceArch(b: Builder) {
  // The exposed fracture runs around the entire underside of the span.
  const profile = [
    [-172, -6, -346, -6],
    [-169, 56, -321, 102],
    [-138, 147, -300, 209],
    [-69, 198, -193, 277],
    [36, 218, 6, 291],
    [102, 183, 135, 267],
    [147, 119, 223, 234],
    [178, 45, 289, 145],
    [181, -6, 329, -6],
  ]
  const layers = profile.map(([ix, iy, ox, oy]) => {
    const points: Point[] = [
      [ix + 19, iy, 460],
      [ix, iy, 643],
      [ix * 0.84 + ox * 0.16, iy * 0.84 + oy * 0.16, 679],
      [ox, oy * 0.96, 618],
      [ox * 0.96, oy, 466],
      [ix * 0.8 + ox * 0.2, iy * 0.8 + oy * 0.2, 426],
    ]
    return points
  })
  const band = [0x3ba9cb, 0x5accec, 0xa5e9ff, snow, 0x8bcfe9, 0x68badb]
  for (let i = 1; i < layers.length; i++) {
    const a = layers[i - 1],
      c = layers[i]
    a.forEach((p, j) => {
      const k = (j + 1) % a.length
      b.face(band[j], p, a[k], c[k], c[j])
    })
  }
}

function icebreaker(b: Builder, x: number, z: number) {
  const red = 0xf44927,
    ink = 0x123458
  let last: Point[] = []
  for (const [y, r, c] of [
    [-3, 0.87, ink],
    [6, 0.93, ink],
    [23, 1, red],
    [25, 1, snow],
  ]) {
    const layer: Point[] = [
      [-96, 0],
      [-48, 18],
      [84, 18],
      [93, 10],
      [93, -10],
      [84, -18],
      [-48, -18],
    ].map(([dx, dz]) => [x + r * dx, y, z + r * dz])
    if (last.length)
      last.forEach((p, i) => {
        const j = (i + 1) % layer.length
        b.face(c, p, last[j], layer[j], layer[i])
      })
    last = layer
  }
  b.face(0x527580, ...last)
  b.box(snow, x - 21, 25, z, 48, 27, 32)
  b.box(ink, x - 24, 52, z, 49, 8, 40)
  b.box(snow, x - 24, 60, z, 53, 3, 43)
  b.box(red, x + 22, 25, z, 17, 28, 16)
  b.box(ink, x + 22, 53, z, 17, 7, 16)
  b.cone(snow, x - 24, 62, z, 2, 1.2, 27)
  b.box(snow, x - 24, 79, z, 18, 2, 2)
  for (const side of [-1, 1]) {
    b.ball(0xffa325, x + 6, 32, z + side * 16, 10, 4, 4)
    for (let i = 0; i < 5; i++) b.box(ink, x - 38 + i * 8, 38, z + side * 16, 5, 5, 1)
  }
  b.rod(0xe9ae27, [x + 42, 25, z], [x + 42, 51, z], 3)
  b.rod(0xffc331, [x + 42, 49, z], [x + 79, 63, z], 2)
  b.rod(ink, [x + 79, 63, z], [x + 79, 39, z], 0.5)
}

export function antarctica(b: Builder) {
  b.water(0x369bb5, 0x103e73, 0.42)
  b.terrain(
    (x, z) => {
      const channel =
        abs(x - 376 * sin(z / 1100)) - 994 + 231 * sin(z / 399) + 182 * b.noise(x / 222, z / 273)
      const shelf = 87 + 53 * b.noise(x / 579, z / 564) + 12 * b.noise(x / 141, z / 141)
      return min(shelf, channel * 1.65)
    },
    (x, z, y) => (y > 65 ? snow : y > 25 ? 0xaedefa : 0x48c6e3),
  )
  horizon(b, 0x91b6da, 0x486f9e, snow)
  for (let i = 0; i < 36; i++) {
    const x = (i % 2 ? 1 : -1) * (1530 + 815 * b.rand()),
      z = (i / 36 - 0.5) * 11500
    peak(b, x, z, 589 + b.rand() * 670, 213 + b.rand() * 380, 0x799fca, 0x485c80, snow)
  }
  peak(b, -617, -1340, 914, 549, 0x86afd2, 0x456489, snow)
  peak(b, 310, -1770, 1025, 454, 0x86afd2, 0x456489, snow)
  iceArch(b)
  icebreaker(b, 231, 1322)
  for (let i = 0; i < 610; i++) {
    const x = (b.rand() - 0.5) * 2960,
      z = (b.rand() - 0.5) * 10900
    if (
      b.height(x, z) > -6 ||
      (abs(x) < 163 && z > -640) ||
      (abs(z - 560) < 222 && abs(x) < 462) ||
      hypot(x - 224, z - 1322) < 197
    )
      continue
    const r = 16 + 113 * b.rand() ** 3
    floe(b, x, z, r, r * 0.77, r * (i % 6 === 0 ? 0.86 : 0.14))
  }
  for (const [cx, cz] of [
    [-209, 1380],
    [335, 937],
    [-175, -503],
    [83, 2560],
  ]) {
    floe(b, cx, cz, 97, 62, 13)
    for (let i = 0; i < 13; i++) {
      const x = cx + (b.rand() - 0.5) * 89,
        z = cz + (b.rand() - 0.5) * 54
      b.ball(0x152a47, x, 20, z, 4.4, 8, 4)
      b.ball(0xffffff, x, 19, z + 2, 3.5, 6, 3.1)
      b.ball(0xffac38, x, 25, z + 4, 1.5, 1.1, 2)
    }
  }
}
