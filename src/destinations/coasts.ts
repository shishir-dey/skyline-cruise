import type { Builder, Point } from './kit.ts'

const { sin, cos, PI, abs, max, min } = Math
const white = 0xfff6d9,
  navy = 0x18466a,
  clay = 0xc84a29,
  gold = 0xffbc3f
const ramp = (v: number) => max(0, min(1, v))
const pick = (b: Builder, colors: number[]) => colors[Math.floor(colors.length * b.rand())]

// A split fan of folded, drooping leaves and a leaning trunk.
function coconut(b: Builder, x: number, y: number, z: number, h: number, lush = false) {
  const a = b.rand() * 2 * PI
  const u = x + h * 0.2 * cos(a),
    v = z + h * 0.2 * sin(a)
  b.rod(0x9f612e, [x, y - 2, z], [u, y + h, v], h * 0.046, 4, h * 0.022)
  const n = lush ? 10 : 7
  for (let i = 0; i < n; i++) {
    const t = i * 2.4 + a,
      r = h * (0.45 + b.rand() * 0.18)
    const point = (d: number, w: number, k: number): Point => [
      u + r * (cos(t) * d - sin(t) * w),
      y + h + r * k,
      v + r * (sin(t) * d + cos(t) * w),
    ]
    const lift = (i / n) * 0.52
    const color = pick(b, [0x19734b, 0x61ab32, 0x178357, 0x338b3a, 0x80bf36])
    const root = point(0, 0, 0),
      tip = point(1, 0, lift * 1.5 - 0.47)
    for (const side of [-1, 1]) {
      const edge = point(0.5, 0.17 * side, lift)
      if (lush) b.face(color, root, edge, tip, point(0.53, 0, lift + 0.1))
      else b.face(color, root, edge, tip)
    }
  }
}

// Hulls are built in a local frame so a whole fleet can follow the coast.
function boat(b: Builder, x: number, z: number, length: number, sail: boolean) {
  const hue = pick(b, [0xf05242, navy, 0x0c999f, gold, 0xf97928])
  const a = b.rand() * 2 * PI
  const p = (u: number, h: number, v: number): Point => [
    x + length * (u * cos(a) - v * sin(a)),
    h * length,
    z + length * (v * cos(a) + u * sin(a)),
  ]
  const bow = p(0.56, 0.18, 0)
  for (const s of [-1, 1]) {
    const u = p(-0.45, 0.13, s * 0.16),
      v = p(0.19, 0.13, s * 0.16)
    b.face(hue, u, v, p(0.19, -0.06, s * 0.1), p(-0.4, -0.06, s * 0.1))
    b.face(hue, v, bow, p(0.47, -0.06, 0), p(0.19, -0.06, s * 0.1))
    b.face(white, u, v, bow, p(-0.45, 0.13, 0))
    b.face(
      white,
      p(-0.45, 0.13, s * 0.165),
      p(0.19, 0.13, s * 0.165),
      p(0.19, 0.092, s * 0.15),
      p(-0.45, 0.092, s * 0.15),
    )
  }
  b.face(hue, p(-0.45, 0.13, -0.16), p(-0.45, 0.13, 0.16), p(-0.4, -0.06, 0.1), p(-0.4, -0.06, -0.1))
  b.rod(0x80462d, p(0, 0.12, 0), p(0, sail ? 1.37 : 0.7, 0), length * 0.012, 4)
  if (sail) {
    b.face(white, p(-0.03, 1.31, 0), p(-0.48, 0.24, 0), p(-0.03, 0.24, 0))
    b.face(hue, p(0.03, 1.08, 0), p(0.47, 0.19, 0), p(0.03, 0.19, 0))
    b.face(hue, p(-0.038, 1.255, 0.01), p(-0.2, 0.91, 0.01), p(-0.038, 0.91, 0.01))
  } else {
    b.box(white, x, 0.13 * length, z, 0.34 * length, 0.16 * length, 0.245 * length, -a, true)
    b.box(hue, x, 0.29 * length, z, 0.38 * length, 0.04 * length, 0.29 * length, -a)
    b.rod(0xa98a69, p(0, 0.6, 0), p(0.58, 0.28, 0), length * 0.011, 4)
  }
  b.face(hue, p(0, sail ? 1.37 : 0.7, 0), p(0.28, sail ? 1.3 : 0.64, 0), p(0, sail ? 1.24 : 0.58, 0))
}

// Havana. The entrance to the harbor runs between the Malecón and the fort.
function capitol(b: Builder, x: number, y: number, z: number) {
  const marble = 0xffedc3,
    bronze = 0x3e8b88
  b.box(0xe7cda2, x, y, z, 295, 6, 148)
  for (const s of [-1, 1]) {
    b.box(marble, x + s * 89, y + 6, z, 98, 48, 88, 0, true)
    b.box(white, x + s * 89, y + 54, z, 103, 5, 93)
    b.box(marble, x + s * 119, y + 6, z + 5, 47, 58, 100, 0, true)
    b.box(white, x + s * 119, y + 64, z + 5, 51, 5, 103)
    b.box(0xe9b480, x + s * 119, y + 69, z + 5, 43, 3, 82)
  }
  for (let i = 0; i < 7; i++) b.box(marble, x, y + 6 + 2 * i, z + 64 - i * 2, 104, 2, 46)
  b.box(marble, x, y + 6, z - 4, 110, 64, 95)
  b.box(0x9c7857, x, y + 20, z + 43, 85, 43, 3)
  for (let i = -5; i <= 5; i++) {
    b.cone(white, x + i * 9, y + 20, z + 57, 2.7, 2.1, 41, 8)
    b.box(marble, x + i * 9, y + 58, z + 57, 7, 4, 7)
  }
  b.box(white, x, y + 61, z + 50, 108, 7, 33)
  b.roof(marble, x, y + 68, z + 50, 35, 17, 108, PI / 2)
  b.face(0xf2c985, [x - 42, y + 70, z + 67.8], [x + 42, y + 70, z + 67.8], [x, y + 82, z + 67.8])
  b.cone(0xd8b786, x, y + 70, z, 46, 40, 11, 24)
  b.cone(navy, x, y + 81, z, 35, 34, 40, 24)
  for (let i = 0; i < 24; i++) {
    const a = (i * PI) / 12
    b.cone(marble, x + 35 * cos(a), y + 81, z + 35 * sin(a), 2.9, 2.5, 40, 6)
  }
  b.cone(white, x, y + 121, z, 41, 41, 6, 24)
  for (let i = 0; i < 6; i++) {
    const r = (j: number) => 37 * cos((j * PI) / 12)
    const h = (j: number) => 127 + 54 * sin((j * PI) / 12)
    b.cone(i === 5 ? gold : bronze, x, y + h(i), z, r(i), r(i + 1), h(i + 1) - h(i), 24)
    for (let j = 0; j < 14; j++) {
      const point = (k: number): Point => [
        x + r(k) * cos((j * PI) / 7),
        y + h(k),
        z + r(k) * sin((j * PI) / 7),
      ]
      b.rod(0x84c6ab, point(i), point(i + 1), 1.05, 4)
    }
  }
  b.cone(white, x, y + 178, z, 9, 7, 15)
  b.cone(gold, x, y + 193, z, 10, 1, 12)
  b.ball(gold, x, y + 206, z, 3, 4, 3)
}

function morro(b: Builder) {
  const stone = 0xd49a5c
  b.box(stone, 290, -3, 1100, 269, 39, 184)
  for (const x of [174, 405])
    for (const z of [1026, 1172]) {
      b.cone(stone, x, -3, z, 50, 36, 43, 6)
      b.cone(0xffcc84, x, 40, z, 39, 39, 4, 6)
    }
  for (let i = 0; i < 18; i++) b.box(0xebbe85, 180 + 13 * i, 36, 1185, 9, 6, 9)
  b.box(white, 319, 36, 1074, 100, 20, 57, 0, true)
  b.roof(clay, 319, 56, 1074, 104, 14, 62)
  const x = 186,
    z = 1134
  b.cone(0xebc79d, x, 36, z, 27, 16, 77, 18)
  for (let i = 0; i < 4; i++) {
    b.cone(white, x, 47 + 17 * i, z, 26 - 2.4 * i, 26 - 2.4 * i, 2, 18)
    b.box(navy, x, 52 + 17 * i, z + 24 - 2.4 * i, 4, 8, 3)
  }
  b.cone(navy, x, 113, z, 21, 21, 5, 18)
  b.cone(white, x, 118, z, 20, 20, 3, 18)
  b.cone(gold, x, 121, z, 12, 12, 16, 12)
  for (let i = 0; i < 12; i++) {
    const a = (i * PI) / 6,
      edge = (angle: number, h: number): Point => [x + 12 * cos(angle), h, z + 12 * sin(angle)]
    b.rod(navy, edge(a, 121), edge(a, 137), 0.8, 4)
    b.glow(0xffdb77, edge(a, 122), edge(a + PI / 6, 122), edge(a + PI / 6, 136), edge(a, 136))
  }
  b.cone(navy, x, 137, z, 17, 2, 12, 18)
  b.rod(navy, [x, 149, z], [x, 157, z], 1)
  // The five stripes and lone star over the sea wall.
  b.rod(white, [358, 36, 1154], [358, 112, 1154], 1.4)
  for (let i = 0; i < 5; i++) {
    const h = 111 - i * 4.8
    b.face(
      i % 2 ? white : 0x1752aa,
      [358, h, 1154],
      [403, h - 4, 1149],
      [403, h - 8.8, 1149],
      [358, h - 4.8, 1154],
    )
  }
  for (const s of [-1, 1]) {
    const v = 1154 + s * 0.6
    b.face(0xe52639, [358, 111, v], [358, 87, v], [379, 97, v - 2.3])
  }
  b.ball(white, 365, 98, 1153, 3.2, 3, 1.8)
}

export function cuba(b: Builder) {
  b.water(0x30dcca, 0x0072ad)
  const front = (x: number) =>
    x < 0
      ? 1060 + max(0, -x - 1600) * 0.22 + max(0, -x - 1800) * 0.14 * sin(x * 0.003)
      : 1270 + max(0, x - 700) * (0.24 + 0.21 * cos(x * 0.002))
  const coast = (x: number, z: number) => {
    const bend = ramp((-z - 180) / 1200)
    const channel = abs(x - 540 * bend) - 116 - 720 * bend
    return min(front(x) - z, max(channel, -2300 - z))
  }
  b.terrain(
    (x, z) => {
      const plain = x < 0 ? 9 : 17
      const hills = ramp(max((abs(x) - 1850) / 1000, (-z - 1150) / 1500))
      const h =
        plain +
        hills *
          (135 +
            95 * b.noise(x / 440, z / 440) +
            52 * b.noise(x / 198, z / 198) +
            70 * b.noise(x / 870, z / 870))
      return min(max(5, h), coast(x, z) * 0.36)
    },
    (x, z, y) => {
      if (y < 4 || (x > 0 && (z > front(x) - 48 || coast(x, z) < 48))) return 0xffe7ae
      if (x < 0 && x > -1900 && z > -1350) return 0xd3b38c
      if (y > 175) return 0x408952
      const fields = b.noise(Math.floor((x + z * 0.28) / 260), Math.floor(z / 220))
      return fields < -0.3 ? 0xc0d465 : fields < 0.2 ? 0x84bf5c : 0x539f4d
    },
    65,
  )
  const colors = [0x22bfc1, 0xfa826b, 0xffb23b, 0x8fdbbd, 0xffdf88, 0x75c9ec, 0xfa96a1, 0xffead4]
  // Paved causeways and the broad oceanfront promenade.
  b.box(0xe4c08f, -897, -2, 1000, 1555, 12, 126)
  b.box(0x727c83, -897, 10, 1011, 1555, 0.6, 49)
  b.box(0xfff3c0, -897, 10, 1060, 1555, 4, 8)
  b.box(0xe4c08f, -150, -2, 216, 66, 12, 1590)
  b.box(0x636f78, -156, 10, 216, 29, 0.5, 1590)
  for (let i = 0; i < 36; i++) {
    const x = -1630 + i * 41
    coconut(b, x, 10, 1044, 27 + b.rand() * 16, true)
    if (b.rand() > 0.6) continue
    b.box(pick(b, colors), x, 11, 1007, 16, 4, 7)
    b.box(white, x - 1, 15, 1007, 9, 3, 6)
  }
  for (let i = 0; i < 17; i++) {
    const x = -233 - i * 96
    b.box(0x8e8580, x + 47, 9, i === 0 ? 212 : 8, 14, 0.2, i === 0 ? 1532 : 1940)
    for (let j = 0; j < 21; j++) {
      const z = 926 - j * 96
      if (i === 0) {
        const end = z < -500 ? -276 : -181
        b.box(0x8e8580, (end - 1821) / 2, 9.25, z - 47, 1821 + end, 0.15, 12)
      }
      if ((i < 4 && j < 6) || coast(x, z) < 110) continue
      const count = i < 9 && j < 10 ? 4 : 2
      for (let k = 0; k < count; k++) {
        const u = x + (k % 2 ? 20 : -20),
          v = z + (count === 4 ? (k < 2 ? 20 : -20) : 0),
          d = count === 4 ? 38 : 76
        const h = 18 + Math.floor(6 * b.rand()) * 7
        b.box(pick(b, colors), u, 7, v, 39, h, d, 0, true)
        b.box(pick(b, [0xffebc5, 0xffe3a3, 0xe6915b]), u, 7 + h, v, 41, 3, d + 2)
        if (b.rand() < 0.45) b.box(0xf4c78a, u + 5, 10 + h, v - 6, 19, 6, 15)
      }
    }
  }
  b.box(0xffdea8, -353, 10, 729, 335, 1, 381)
  capitol(b, -355, 11, 706)
  for (const side of [-1, 1])
    for (let i = 0; i < 7; i++) coconut(b, -355 + side * 67, 11, 814 + i * 21, 27 + 9 * b.rand(), true)
  for (let i = 0; i < 9; i++) {
    const x = -224 - 31 * i,
      z = 498
    const h = 33 + 12 * b.rand()
    b.box(pick(b, colors), x, 8, z, 30, h, 37, 0, true)
    b.box(white, x, 8 + h, z, 31, 3, 39)
  }
  // Pastel arcades and cantilevered balconies along the Malecón.
  for (let i = 0; i < 27; i++) {
    const x = -612 - i * 39,
      h = 24 + (i % 4) * 4
    b.box(colors[(i * 3) % colors.length], x, 10, 969, 38, h, 14, 0, true)
    b.box(white, x, h + 10, 969, 39, 2, 17)
    b.box(white, x, 21, 977, 39, 2, 8)
    for (const s of [-1, 1]) {
      b.box(white, x + 17 * s, 10, 979, 2, 11, 2)
      const cx = x + s * 8
      b.box(navy, cx, 10, 976, 11, 6, 1)
      for (let j = 0; j < 6; j++) {
        const p = (k: number): Point => [cx + 5.5 * cos((k * PI) / 6), 16 + 5 * sin((k * PI) / 6), 976.6]
        b.face(navy, p(j), p(j + 1), [cx, 16, 976.6])
      }
    }
  }
  morro(b)
  for (let i = 0; i < 38; i++) {
    const x = -73 + 146 * b.rand(),
      z = 350 + i * 58
    if (i < 12 || i > 16)
      boat(b, x + (z > 1310 ? (b.rand() - 0.5) * 1950 : 0), z, 20 + b.rand() * 26, b.rand() > 0.42)
  }
  for (let i = 0; i < 980; i++) {
    const x = b.rand() * 8300 - 4150,
      z = b.rand() * 6900 - 5200
    const y = b.height(x, z)
    if (y < 7 || (x < 0 && x > -1860 && z > -1250) || (x > 104 && x < 485 && z > 925)) continue
    if (i % 3) coconut(b, x, y, z, 21 + b.rand() * 23)
    else {
      b.box(pick(b, colors), x, y - 15, z, 54, 40, 40, 0, true)
      b.roof(clay, x, y + 25, z, 59, 15, 47)
    }
  }
  // Coastal hotels beyond the old town and a second marina across the bay.
  for (let i = 0; i < 108; i++) {
    const x = -1920 - (i % 20) * 92,
      z = 1000 - 244 * Math.floor(i / 20) + sin(i) * 42
    const y = b.height(x, z),
      h = 34 + 100 * b.rand()
    b.box(pick(b, [0x56c3d4, white, 0xffc988]), x, y - 33, z, 66, h + 33, 58, 0, true)
    b.box(white, x, y + h, z, 71, 6, 62)
  }
  for (let i = 0; i < 12; i++) {
    const x = 656 + i * 64,
      shore = front(x)
    b.box(0xdeaa77, x, -1, shore + 64, 10, 7, 198)
    boat(b, x - 20, shore + 123, 23 + b.rand() * 16, true)
  }
}

// A continuous hollow span, modelled all the way around its underside.
// Columns describe the irregular chalk profile above and below the arch.
function aval(b: Builder) {
  const profile = [
    [54, 90, 100],
    [62, 47, 109],
    [78, -3, 119],
    [107, -3, 128],
    [135, -3, 134],
    [151, 27, 139],
    [172, 60, 143],
    [203, 84, 146],
    [227, 96, 151],
    [258, 98, 154],
    [289, 93, 156],
    [326, 75, 161],
    [359, 48, 166],
    [394, -3, 175],
    [451, -3, 184],
    [534, -8, 182],
    [622, -10, 187],
    [760, -12, 170],
  ]
  const bands = [0, 0.04, 0.12, 0.16, 0.35, 0.43, 0.46, 0.7, 0.75, 0.96, 1]
  const strata = [
    0x7b725f, 0xb09d7b, 0xc4af95, 0xf6dbbd, 0xd8c9b6, 0xf4edde, 0xfff4d8, 0xd7c5ae, 0xffffff, 0xc6b186,
  ]
  function surface(i: number, k: number, s: number): Point {
    const [x, lo, hi] = profile[i],
      f = bands[k]
    const width = 31 + x * 0.064 + 7 * sin(i * 1.32) + (1 - f) * 17 + 2 * sin(k * 4)
    return [x, lo + (hi - lo) * f, 1050 - x * 0.11 + 19 * sin(x / 66) + s * width]
  }
  for (let i = 1; i < profile.length; i++) {
    const last = bands.length - 1
    for (const s of [-1, 1]) {
      for (let k = 0; k < last; k++) {
        const p = (col: number, row: number) => surface(col, row, s)
        const c = i % 4 === 0 && k === 5 ? 0xe4cda9 : strata[k]
        b.face(c, p(i - 1, k), p(i - 1, k + 1), p(i, k + 1), p(i, k))
      }
    }
    b.face(0x928579, surface(i, 0, 1), surface(i, 0, -1), surface(i - 1, 0, -1), surface(i - 1, 0, 1))
    b.face(
      i < 3 ? 0xf4e8d6 : 0x99c948,
      surface(i, last, -1),
      surface(i, last, 1),
      surface(i - 1, last, 1),
      surface(i - 1, last, -1),
    )
  }
  for (const i of [0, profile.length - 1])
    b.face(0xe2d7c2, surface(i, 0, 1), surface(i, 0, -1), surface(i, 10, -1), surface(i, 10, 1))
  // The detached needle and stacks along the neighboring headlands.
  function stack(x: number, z: number, h: number, r: number) {
    const profile = [
      [0, 1],
      [0.12, 0.93],
      [0.16, 0.8],
      [0.48, 0.67],
      [0.62, 0.51],
      [0.87, 0.33],
      [0.96, 0.17],
      [1, 0.07],
    ]
    const point = (i: number, j: number): Point => {
      const [t, w] = profile[j],
        a = (PI * i) / 5
      const u = r * w * (1 + 0.09 * sin(i * 5 + j))
      return [x + u * cos(a) + r * 0.4 * t, -2 + t * h, z + u * sin(a) + sin(t * 8) * 3]
    }
    for (let i = 0; i < 10; i++)
      for (let j = 0; j < profile.length - 1; j++) {
        const c = [0x958166, 0xb39f87, 0xf5e9cf, 0xd6c7ae, 0xfff4dd, 0xddd1ba, 0xfff1d6][j]
        b.face(c, point(i, j), point(i + 1, j), point(i + 1, j + 1), point(i, j + 1))
      }
    b.face(0xffefd4, ...Array.from({ length: 10 }, (_, i) => point(i, 7)))
  }
  stack(-117, 1047, 183, 59)
  stack(-158, 1030, 68, 32)
  for (const [x, z] of [
    [-1550, 1600],
    [1920, 1800],
    [3380, 1000],
    [-2470, 1780],
  ]) {
    stack(x, z, 132, 95)
    stack(x + 120, z + 116, 89, 54)
  }
  for (let i = 0; i < 295; i++) {
    const x = b.rand() * 3500 - 1750,
      z = 850 + 900 * b.rand()
    if (b.height(x, z) > -35 || abs(x) < 42 || (x > 140 && x < 390)) continue
    const r = 3 + 16 * b.rand()
    b.ball(pick(b, [0xd4c8ae, 0x9d8a7b, 0xf7edde]), x, 0, z, r, r * b.rand() * 0.9, r * 0.75)
  }
}

function chapel(b: Builder, x: number, z: number, scale: number) {
  const y = b.height(x, z)
  const slate = 0x34516b
  b.box(white, x, y - 22, z, 120 * scale, 22 + 39 * scale, 52 * scale, 0, true)
  b.roof(slate, x, y + 39 * scale, z, 126 * scale, 29 * scale, 59 * scale)
  b.box(0xe9cca2, x - 43 * scale, y - 16, z, 35 * scale, 16 + 80 * scale, 48 * scale, 0, true)
  b.cone(slate, x - 43 * scale, y + 80 * scale, z, 35 * scale, 1, 76 * scale, 4)
  b.rod(gold, [x - 43 * scale, y + 151 * scale, z], [x - 43 * scale, y + 168 * scale, z], 2 * scale)
  b.rod(gold, [x - 50 * scale, y + 162 * scale, z], [x - 36 * scale, y + 162 * scale, z], 2 * scale)
}

export function normandy(b: Builder) {
  b.water(0x71d4c9, 0x166396)
  const bay = (x: number) => ramp((abs(x + 390) - 540) / 585)
  const coast = (x: number) =>
    -40 + bay(x) * (1350 + 139 * sin(x * 0.0038) + 86 * sin(x * 0.009)) + 39 * sin(x * 0.005)
  b.terrain(
    (x, z) => {
      const d = coast(x) - z
      const hill =
        166 +
        82 * b.noise(x / 1400, z / 980) +
        51 * b.noise(x / 611, z / 604) +
        19 * b.noise(x / 225, z / 225)
      const upper = bay(x) * 159 + 12 + (hill - 171) * ramp(max((abs(x) - 750) / 1500, (-z + 900) / 1150))
      const y = 12 + (upper - 12) * bay(x) + max(0, hill - 12) * ramp((-z - 960) / 1600) * (1 - bay(x))
      const cliff = min(max(9, y), max(0.14 * d, (d - 42) * 4))
      return d < 0 ? d * 0.58 : cliff
    },
    (x, z, y) => {
      const d = coast(x) - z
      if (y < 10 || d < 54) return 0xf1dcb5
      if (d < 92 && bay(x) > 0.6) return 0xfff3dc
      const patch = b.noise(Math.floor((x - z * 0.2) / 300), Math.floor(z / 246))
      return patch < -0.45
        ? 0xe4c75c
        : patch < -0.14
          ? 0x80bb4e
          : patch < 0.25
            ? 0xadce5d
            : patch < 0.55
              ? 0x559252
              : 0x90b741
    },
    52,
  )
  aval(b)
  b.box(0xd8c9ac, -389, 11.9, -559, 1017, 0.8, 735)
  b.box(0xf9dda2, -389, 7, -177, 1017, 6, 129)
  b.box(0xba9881, -389, 13, -172, 1017, 0.5, 19)
  for (let i = 0; i < 20; i++) {
    const x = -861 + 50 * i
    for (let j = 0; j < 13; j++) {
      const z = -229 - 54 * j
      if (i >= 8 && i <= 12 && j >= 3 && j <= 6) continue
      const h = 15 + b.rand() * 18,
        c = pick(b, [0xffe8c5, 0xffc394, 0xebac81, 0xf3c56b, 0xfff7de])
      const slate = pick(b, [0x435a71, 0x40546b, 0x284766, 0xa44b36, 0x707a7b])
      b.box(c, x, 10, z, 38, h, 35, 0, true)
      b.roof(slate, x, 10 + h, z, 42, 12 + b.rand() * 7, 39)
      b.box(0xad5746, x + 11, 16 + h, z - 6, 5, 15, 6)
      if (j < 5) {
        b.box(0x815236, x, 9 + h, z + 17.7, 39, 2, 2)
        for (const s of [-1, 1]) b.box(0x81432b, x + s * 16, 11, z + 17.8, 1.7, h, 2)
      }
    }
  }
  chapel(b, -350, -470, 1)
  chapel(b, 852, 972, 0.65)
  chapel(b, -1320, 863, 0.54)
  for (let i = 0; i < 43; i++) {
    const x = -846 + i * 22
    b.box(white, x, 12, -124, 14, 10, 13)
    b.roof(i % 2 ? 0x4aa9ca : clay, x, 22, -124, 16, 6, 15)
  }
  for (let i = 0; i < 45; i++) {
    const x = -870 + b.rand() * 846,
      z = 40 + 625 * b.rand()
    if (b.height(x, z) < -31) boat(b, x, z, 17 + b.rand() * 24, true)
  }
  // Isolated farms, orchard hedges and windmills in the bocage.
  const tree = (x: number, z: number) => {
    const h = 8 + b.rand() * 15
    b.ball(pick(b, [0x497c35, 0x447c45, 0x7a9e37, 0x86b334]), x, b.height(x, z) + h * 0.54, z, h, h * 1.18, h)
  }
  for (let i = 0; i < 178; i++) {
    const x = b.rand() * 7950 - 4000,
      z = 1000 - b.rand() * 6340
    if ((bay(x) < 1 && z > -1350) || z > coast(x) - 280) continue
    const y = b.height(x, z)
    if (i % 6 === 1) {
      b.cone(white, x, y - 14, z, 31, 19, 82, 12)
      b.cone(clay, x, y + 68, z, 28, 0, 29, 12)
      const pitch = b.rand() * PI
      for (let k = 0; k < 4; k++) {
        const a = pitch + (k * PI) / 2
        const p = (r: number, w: number): Point => [
          x + r * cos(a) - w * sin(a),
          y + 60 + r * sin(a) + w * cos(a),
          z + 32,
        ]
        b.rod(0x754526, p(0, 0), p(60, 0), 2, 4)
        b.face(white, p(20, 0), p(60, 0), p(60, 11), p(20, 7))
      }
    } else {
      b.box(white, x, y - 11, z, 74, 32, 39, 0, true)
      b.roof(i % 2 ? clay : navy, x, y + 21, z, 79, 19, 42)
      b.box(0xe5aa79, x + 51, y - 11, z - 45, 32, 33, 38)
      b.roof(clay, x + 51, y + 22, z - 45, 38, 18, 44)
    }
    for (let j = 0; j < 22; j++) tree(x + j * 17 - 144, z - 112 + b.rand() * 12)
    for (let j = 0; j < 4; j++) tree(x - 106 + b.rand() * 20, z + b.rand() * 65)
  }
}

// The temple quarter has a stepped tank, broad Mangalore tile eaves,
// and a brightly painted gateway with a procession of gilded finials.
function temple(b: Builder) {
  const ochre = 0xf38825,
    turquoise = 0x159697
  const pavilion = (x: number, z: number, w: number, d: number, n: number) => {
    for (let i = 0; i < n; i++) {
      const y = 16 + i * 27,
        a = w - i * 22,
        c = d - i * 16
      b.box(0xfcce79, x, y, z, a, 18, c, 0, true)
      b.box(0x923c29, x, y + 16, z, a + 16, 3, c + 18)
      b.roof(i % 2 ? 0xd94c19 : 0xd9602b, x, y + 19, z, a + 17, 16, c + 18)
      b.box(gold, x, y + 35, z, a + 17, 2.4, 3)
      for (const s of [-1, 1]) b.cone(gold, x + s * (a / 2 + 6), y + 36, z, 3, 0.5, 9, 8)
    }
  }
  b.box(0xffca7a, -50, 11, 419, 626, 5, 595)
  for (const s of [-1, 1]) {
    pavilion(-50 + 273 * s, 410, 61, 457, 1)
    pavilion(-50 + 193 * s, 659, 203, 72, 1)
    pavilion(-50 + 155 * s, 179, 264, 67, 1)
  }
  pavilion(-147, 361, 144, 121, 4)
  pavilion(-145, 518, 115, 82, 2)
  for (let i = 0; i < 6; i++) {
    const size = 220 - i * 13
    b.box(i === 5 ? 0x12aaa0 : i % 2 ? 0xd99d73 : 0xffebae, 88, 16 + i, 423, size, 1, size)
  }
  b.box(0xe6b052, 88, 21, 423, 44, 6, 44)
  for (const dx of [-16, 16]) for (const dz of [-16, 16]) b.cone(white, 88 + dx, 27, 423 + dz, 2.7, 2, 27)
  b.cone(clay, 88, 54, 423, 43, 4, 24, 4)
  b.ball(gold, 88, 80, 423, 5, 7, 5)
  const x = -96,
    z = 671
  for (const s of [-1, 1]) {
    b.box(ochre, x + s * 45, 16, z, 34, 48, 71)
    for (let i = 0; i < 4; i++) b.box(i % 2 ? 0xfcd359 : turquoise, x + s * 45, 18 + i * 11, z, 37, 3, 77)
  }
  for (let i = 0; i < 8; i++) {
    const y = 64 + i * 15,
      w = 137 - 10 * i,
      d = 87 - i * 6
    b.box(i % 2 ? 0x00b3bb : 0x267dca, x, y, z, w - 10, 14, d - 8)
    b.box(i % 3 === 1 ? 0xff7a33 : 0xf8be47, x, y + 12, z, w, 3, d)
    b.box(i % 2 ? 0xef5280 : 0xce394d, x, y + 9, z, w - 4, 3, d - 2)
    for (const s of [-1, 1]) {
      const n = 12 - i
      for (let j = 0; j < n; j++) {
        const u = x + ((j + 0.5) / n - 0.5) * (w - 11)
        b.cone(
          [white, 0xdc82b7, 0xffa34c, 0x69d5a9][(i + j) % 4],
          u,
          y,
          z + s * (d * 0.5 - 3),
          3.7,
          1.8,
          9,
          5,
        )
        b.ball(j % 2 ? gold : white, u, y + 9, z + s * (d * 0.5 - 3), 2.6, 3.2, 2.6)
      }
    }
  }
  b.rod(0xe78b23, [x - 33, 188, z], [x + 33, 188, z], 15, 10)
  for (let i = -3; i <= 3; i++) {
    b.ball(gold, x + 10 * i, 205, z, 4.2, 6, 4.2)
    b.cone(gold, x + 10 * i, 210, z, 2, 0, 6, 7)
  }
  for (const s of [-1, 1]) {
    b.cone(gold, x + s * 36, 11, 784, 2, 1.2, 69)
    const u = x + s * 36
    b.face(0xff6513, [u, 80, 784], [u, 62, 784], [u + 25, 68, 784], [u + 40, 78, 784])
  }
}

export function udupi(b: Builder) {
  b.water(0x31cfb9, 0x007494, 0.09)
  // The river bends inland behind the sand spit and fishing harbor.
  const river = (z: number) => -1370 + 510 * sin(z / 696) + 144 * sin(z / 391)
  const shore = (x: number) => 1120 + 240 * sin(x / 485) + 84 * sin(x / 188)
  const distance = (x: number, z: number) => {
    const delta = abs(x - river(z)) - 123 - 130 * ramp((z - 150) / 630)
    const estuary = abs(z + 1187 + 205 * sin(x / 438)) - 104 + max(0, x - 1714) + max(0, -x - 1520)
    return min(shore(x) - z, delta, estuary)
  }
  b.terrain(
    (x, z) => {
      const d = distance(x, z)
      const ridge = ramp(max((-z - 1330) / 2370, (abs(x) - 2250) / 1800))
      const hill = max(
        17,
        245 +
          123 * b.noise(x / 640, z / 640) +
          108 * b.noise(x / 337, z / 337) +
          41 * b.noise(x / 134, z / 134),
      )
      return min(12 + ridge * hill, d * 0.107)
    },
    (x, z, y) => {
      if (y < 10) return y < 2 ? 0xf8edba : 0xffdb88
      if (y > 104) return y > 302 ? 0x39796a : 0x338954
      const plot = b.noise(Math.floor((x + 0.16 * z) / 179), Math.floor(z / 202))
      return plot < -0.4
        ? 0xaac737
        : plot < -0.18
          ? 0x4da257
          : plot < 0.2
            ? 0x7ebf36
            : plot < 0.52
              ? 0x399c48
              : 0xdbd54d
    },
    56,
  )
  temple(b)
  const village = [white, 0xffdd71, 0x8bdac0, 0xef7a51, 0xff9496, 0x6ec6dd]
  const town = (x: number, z: number) => x > -427 && x < 337 && z > 68 && z < 826
  for (let i = 0; i < 2100; i++) {
    const x = b.rand() * 6800 - 3200,
      z = b.rand() * 5180 - 3580
    const y = b.height(x, z)
    if (y < 10 || town(x, z)) continue
    if (i % 4 === 0) {
      const h = 14 + 15 * b.rand(),
        a = b.rand() * 0.42
      b.box(pick(b, village), x, y - 9, z, 51, h + 9, 33, a, true)
      b.roof(pick(b, [0x9e3e2b, 0xce4226, 0xff7233]), x, y + h, z, 57, 13, 40, a)
    } else if (i % 3 === 0) {
      b.ball(pick(b, [0x337844, 0x319453, 0x589934, 0x77b83a]), x, y + 15, z, 27, 29, 27)
    } else coconut(b, x, y, z, 21 + b.rand() * 26)
  }
  for (let i = 0; i < 640; i++) {
    const x = b.rand() * 4930 - 2500,
      z = shore(x) - 65 - b.rand() * 214
    const y = b.height(x, z)
    if (y < 4 || town(x, z) || abs(x + 96) < 35) continue
    coconut(b, x, y, z, 26 + 34 * b.rand(), true)
  }
  // Fishing skiffs, fringed parasols, and piers on Malpe Beach.
  for (let i = 0; i < 260; i++) {
    const x = i * 11 - 1230,
      z = shore(x) - 35 + b.rand() * 16
    const y = b.height(x, z)
    if (y < 1 || b.rand() < 0.44) continue
    b.cone(white, x, y, z, 0.7, 0.7, 7, 4)
    b.cone(pick(b, [0xde3254, gold, 0xfd8f24, 0x1698c5]), x, y + 7, z, 7, 0.5, 4, 8)
  }
  for (const x of [-377, 448, 1510]) {
    const edge = shore(x)
    b.box(0xc78e4d, x, 5, edge + 112, 16, 3, 390)
    b.box(0xc78e4d, x, 5, edge + 306, 167, 3, 16)
    for (let i = 0; i < 18; i++) {
      b.cone(0x72452e, x, -4, edge + i * 18, 3, 3, 10, 6)
      if (i > 3 && i < 16) boat(b, x + (i % 2 ? 23 : -23), edge + i * 18, 24 + b.rand() * 21, false)
    }
  }
  for (let i = 0; i < 83; i++) {
    const x = b.rand() * 3770 - 1930,
      z = 1120 + b.rand() * 1310
    if (abs(x) < 48 || b.height(x, z) > -6) continue
    boat(b, x, z, 30 + b.rand() * 29, i % 5 === 0)
  }
  // Columnar volcanic rocks and coconut-topped islets offshore.
  for (const [x, z] of [
    [1050, 1950],
    [-1460, 2280],
    [-1180, 3020],
    [631, 3460],
    [2520, 2450],
    [-2902, 3890],
  ]) {
    b.ball(0xffdc8c, x, -15, z, 255, 47, 213, 1)
    b.ball(0x72ab47, x, -10, z, 205, 55, 163, 1)
    for (let k = 0; k < 64; k++) {
      const u = x + 212 * cos(k * 2.4) + b.rand() * 106,
        v = z + 179 * sin(k * 2.4) + b.rand() * 91
      b.cone(pick(b, [0x635657, 0x958079, 0x806763]), u, -6, v, 22, 18, 19 + 45 * b.rand(), 6)
    }
    for (let k = 0; k < 36; k++)
      coconut(b, x + b.rand() * 189 - 90, 27, z + b.rand() * 135 - 66, 41 + b.rand() * 38)
  }
}
