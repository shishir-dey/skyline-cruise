import type { Builder, Point } from './kit.ts'

const { sin, cos, PI, abs, min, max, hypot } = Math
const signs = [-1, 1]
const cream = 0xffedc5,
  gold = 0xffbd44,
  turquoise = 0x337781
const unit = (n: number) => min(1, max(0, n))
const pick = (b: Builder, colors: number[]) => colors[Math.floor(b.rand() * colors.length)]

// Scatter along streets with closer spacing in the historic center. The outer
// districts are deliberately coarser so there is room for detailed landmarks.
function streets(
  b: Builder,
  spacing: number,
  visit: (x: number, y: number, z: number, pitch: number) => void,
) {
  for (const near of [true, false]) {
    const pitch = near ? spacing : spacing * 1.78
    const count = Math.ceil((near ? 2060 : 4470) / pitch)
    for (let i = -count; i <= count; i++)
      for (let j = -count - 5; j <= count + 5; j++) {
        const x = pitch * (i + 0.23 * (b.rand() - 0.5)),
          z = pitch * (j + 0.23 * (b.rand() - 0.5))
        if ((abs(x) < 2000 && abs(z) < 2100) !== near) continue
        const y = b.height(x, z)
        if (y > 3) visit(x, y, z, pitch)
      }
  }
}

function ferries(b: Builder, count: number) {
  for (let i = 0; i < count; i++) {
    const x = b.rand() * 5200 - 2600,
      z = b.rand() * 6100 - 2900
    if (b.height(x, z) > -5) continue
    const color = pick(b, [0xad4840, 0x223e5f, 0x398b94])
    const s = 0.5 + 0.75 * b.rand()
    b.box(color, x, 0, z, 16 * s, 5 * s, 48 * s)
    for (const h of signs) {
      const a: Point = [x - 8 * s, 5 * s, z + 24 * h * s],
        c: Point = [x + 8 * s, 5 * s, z + 24 * h * s],
        p: Point = [x, 5 * s, z + 35 * h * s]
      b.face(color, a, c, p)
      for (const [u, v, w] of [a, c]) b.face(color, [u, v, w], p, [x, 0, p[2]], [u, 0, w])
    }
    b.box(cream, x, s * 5, z, 14 * s, 6 * s, s * 42, 0, true)
    b.box(cream, x, s * 11, z, 12 * s, 4 * s, s * 24)
    b.box(0x2c5d74, x, 12 * s, z, 12.3 * s, 2 * s, s * 24.3)
    b.cone(color, x, s * 15, z, 1.8 * s, 1.8 * s, 6 * s, 6)
  }
}

function suspension(b: Builder, x: number, z: number, half: number) {
  const cable = (u: number) => 87 + 142 * (u / half) ** 2
  const end = half * 1.63
  b.box(0x687688, x, 70, z, end * 2, 9, 43)
  for (const h of signs) {
    const t = x + h * half
    b.box(0xe7e6de, t, 0, z, 45, 13, 85)
    for (const y of [61, 158, 217]) b.box(0xfff4df, t, y, z, 10, 12, 62)
    const landing = x + h * end
    b.box(0xd1d1c8, landing, 0, z, 27, 70, 42)
    for (const side of signs) b.rod(0xebbb83, [t, 239, z + side * 26], [t, 245, z + side * 26], 2.5)
    const p = landing + h * 146
    const y = b.height(p, z)
    b.face(0x687688, [landing, 79, z - 21], [p, y, z - 21], [p, y, z + 21], [landing, 79, z + 21])
    const u = z + h * 22
    b.glow(0xffcf77, [x - end, 80, u], [x + end, 80, u], [x + end, 82, u], [x - end, 82, u])
    for (const side of signs) {
      b.box(0xfff4df, t, 2, z + side * 26, 13, 235, 12)
      b.rod(0xffeee1, [t, 229, z + side * 23], [x + h * end, 76, z + side * 23], 2.6)
    }
    for (let i = 0; i < 16; i++) {
      const u = (half * i) / 16,
        v = u + half / 16
      const w = z + h * 23
      for (const s of signs) {
        b.rod(cream, [x + s * u, cable(u), w], [x + s * v, cable(v), w], 2.4)
        b.rod(cream, [x + s * v, 74, w], [x + s * v, cable(v), w], 0.97, 4)
      }
    }
  }
}

// A stack of circular drums, tile-clad half domes and a gold finial.
function dome(b: Builder, x: number, y: number, z: number, r: number) {
  b.cone(cream, x, y, z, r, r, r * 0.32, 16)
  b.cone(0xa0583d, x, y + r * 0.26, z, r * 1.015, r * 1.01, r * 0.05, 16)
  for (let i = 0; i < 5; i++) {
    const a = (i * PI) / 10,
      c = a + PI / 10
    b.cone(
      turquoise,
      x,
      y + r * (0.31 + 0.87 * sin(a)),
      z,
      r * 1.06 * cos(a),
      max(0.35, r * 1.06 * cos(c)),
      r * 0.87 * (sin(c) - sin(a)),
      16,
    )
  }
  b.cone(gold, x, y + r * 1.17, z, 0.065 * r, 0.013 * r, 0.36 * r, 8)
  b.ball(gold, x, y + r * 1.34, z, 0.086 * r, 0.086 * r, 0.086 * r)
}

function mosque(b: Builder, x: number, z: number, s: number, grand = false) {
  const y = b.height(x, z) + 6 * s
  b.box(0xebc499, x, -3, z, 304 * s, y + 3, 271 * s)
  b.box(cream, x, y, z, 310 * s, 5 * s, 278 * s)
  b.box(0xffdeb2, x, y, z, 172 * s, 70 * s, 154 * s, 0, true)
  b.box(cream, x, y + 66 * s, z, 181 * s, 6 * s, 160 * s)
  dome(b, x, y + 72 * s, z, s * 65)
  for (const u of signs) {
    b.cone(0xf7c898, x + u * 80 * s, y, z, 43 * s, 42 * s, 41 * s, 16)
    b.cone(0xf7c898, x, y, z + u * 74 * s, 43 * s, 42 * s, 41 * s, 16)
    dome(b, x + u * 80 * s, y + 41 * s, z, 42 * s)
    dome(b, x, y + 41 * s, z + u * 74 * s, 42 * s)
    for (const v of signs) {
      b.box(cream, x + u * 77 * s, y, z + v * 72 * s, 45 * s, 44 * s, 45 * s, 0, true)
      dome(b, x + u * 77 * s, y + s * 44, z + v * 72 * s, 24 * s)
    }
    for (const i of grand ? [-1, 0, 1] : [-1, 1]) {
      const a = x + u * s * (125 - i * 21),
        c = z + i * s * 102
      const h = s * (174 - i * 14)
      b.cone(0xf6d4aa, a, y, c, 15 * s, 10 * s, 38 * s)
      b.cone(cream, a, y + 38 * s, c, 10 * s, 6.8 * s, h - 38 * s)
      for (const t of [0.46, 0.67, 0.88]) {
        b.cone(0xd39362, a, y + t * h, c, s * 7, s * 13, 7 * s)
        b.cone(cream, a, y + t * h + 7 * s, c, s * 13, s * 13, 4 * s)
        b.cone(gold, a, y + t * h + 11 * s, c, s * 13.1, s * 13.1, 1.5 * s)
        for (let k = 0; k < 10; k++) {
          const balcony = (i: number, v: number): Point => [
            a + s * 13.25 * cos((i * PI) / 5),
            y + t * h + v * s,
            c + s * 13.25 * sin((i * PI) / 5),
          ]
          b.glow(0xffc456, balcony(k, 11), balcony(k + 1, 11), balcony(k + 1, 12.5), balcony(k, 12.5))
        }
      }
      b.cone(turquoise, a, y + h, c, s * 9, 0.45, 42 * s)
      b.rod(gold, [a, y + h + 40 * s, c], [a, y + h + 50 * s, c], 1.3 * s)
      b.ball(gold, a, y + h + 48 * s, c, s * 2.6, s * 2.6, s * 2.6)
    }
  }
}

export function istanbul(b: Builder) {
  b.water(0x48d9cc, 0x185aa5, 0.16)
  // The Golden Horn cuts into the European bank of the Bosphorus.
  const shore = (z: number) => 305 + 115 * sin(z / 442) - 0.67 * max(0, z - 250) + 0.55 * max(0, z - 1940)
  const asian = (z: number) => 1490 + 215 * sin(z / 698) + 165 * sin(z / 401)
  const horn = (x: number) => -619 + 0.19 * x + 160 * sin(x / 705)
  b.terrain(
    (x, z) => {
      const bank = max(x - asian(z), min(shore(z) - x, abs(z - horn(x)) - max(38, 244 + x * 0.052)))
      const hill =
        76 +
        28 * b.noise(x / 607, z / 593) +
        17 * b.noise(x / 257, z / 289) +
        unit((abs(x) - 2090) / 2290) * 148
      const h = min(bank * 0.33, 8 + unit(bank / 620) * hill)
      const terrace = unit((282 - hypot(x + 18, z - 432)) / 79)
      return h + (56 - h) * terrace
    },
    (x, z, h) =>
      h < 4 ? 0xfce1af : h < 20 ? 0x9fbd71 : b.noise(x / 345, z / 345) > 0.11 ? 0x7caa63 : 0xacc373,
  )

  const mosques = [
    [-18, 432, 1],
    [-1090, -56, 0.65],
    [1950, 460, 0.71],
    [-705, -1940, 0.58],
    [2320, -2550, 0.48],
  ]
  for (const [x, z, s] of mosques) mosque(b, x, z, s, s === 1)
  const gx = 164,
    gz = -1310,
    gy = b.height(gx, gz)
  b.cone(0xf4c999, gx, gy - 20, gz, 48, 39, 151, 16)
  for (const dy of [18, 42, 66, 92, 116])
    b.cone(0xd7a179, gx, gy + dy, gz, 46 - dy * 0.05, 46 - dy * 0.05, 4, 16)
  b.cone(0x6d5148, gx, gy + 128, gz, 49, 49, 27, 16)
  b.cone(cream, gx, gy + 133, gz, 48, 56, 7, 16)
  b.cone(0x485c77, gx, gy + 155, gz, 54, 1, 112, 16)
  b.cone(gold, gx, gy + 265, gz, 3, 0.6, 16, 8)
  // Maiden's Tower and its tiny quay.
  b.box(0xbb9075, 176, 0, 1125, 120, 5, 84)
  b.box(cream, 163, 5, 1125, 78, 22, 52, 0, true)
  b.roof(0xba5535, 163, 27, 1125, 83, 11, 55)
  b.box(cream, 191, 5, 1125, 30, 53, 31, 0, true)
  b.box(0xba634a, 191, 57, 1125, 37, 5, 38)
  dome(b, 191, 62, 1125, 15)
  b.rod(0x745743, [191, 81, 1125], [191, 110, 1125], 1)
  b.face(0xe73736, [191, 110, 1125], [210, 109, 1125], [210, 98, 1125], [191, 99, 1125])
  suspension(b, 878, -1880, 614)
  suspension(b, 945, -3810, 677)
  const homes = [0xffdd98, 0xffefa7, 0xf2a279, 0xfee9c7, 0xedd5b5, 0x9ddce7]
  const tiles = [0xc95838, 0xe48152, 0xae4330, 0xec9249]
  streets(b, 74, (x, y, z, p) => {
    if (
      hypot(x - gx, z - gz) < 90 ||
      (abs(z + 1880) < 82 && abs(x - 878) < 1170) ||
      (abs(z + 3810) < 93 && abs(x - 945) < 1250) ||
      mosques.some(([u, v, s]) => abs(x - u) < s * 163 + 38 && abs(z - v) < s * 148 + 38)
    )
      return
    if (b.rand() < 0.22) {
      const h = 19 + 30 * b.rand()
      b.cone(pick(b, [0x347650, 0x688a37, 0x3e7050]), x, y - 9, z, h * 0.36, 1, h * 1.43, 5)
      return
    }
    const a = 0.22 * sin(z / 390) + 0.16 * sin(x / 163)
    const h = 15 + b.rand() * 38,
      w = p * (0.48 + 0.34 * b.rand()),
      d = p * (0.47 + 0.32 * b.rand())
    b.box(pick(b, homes), x, y - 24, z, w, h + 24, d, a, true)
    b.roof(pick(b, tiles), x, y + h, z, w + 4, 7 + b.rand() * 6, d + 4, a)
  })
  ferries(b, 182)
}

// A red tied arch above two stacked roadway decks, with a flyable opening
// between the ribs and a second clear path under the lower deck.
function riverBridge(b: Builder, x: number, z: number, half: number) {
  const edge = half * 1.6
  const red = 0xe23831
  for (const y of [41, 68]) b.box(0x72708a, x, y, z, edge * 2, 6, 62)
  for (const h of signs) {
    for (const t of [half, half * 1.27, half * 1.56]) {
      b.box(0xe6dbcc, x + t * h, 0, z, 19, 72, 47)
      b.box(0xf0decb, x + t * h, 3, z, 29, 7, 64)
    }
    for (const y of [42, 69]) b.box(red, x, y, z + 30 * h, edge * 2, 7, 6)
    const point = (i: number): Point => [x + (half * i) / 20, 59 + 138 * (1 - (i / 20) ** 2), z + h * 28]
    for (let i = -20; i < 20; i++) {
      const a = point(i),
        c = point(i + 1)
      b.rod(red, a, c, 7.5, 7)
      if (i > -20 && abs(i) > 1) b.rod(0xf7a16b, [a[0], 44, a[2]], a, 1.8, 4)
      if (h === 1 && i % 2 === 0) b.rod(red, a, [a[0], a[1], z - 28], 3, 5)
    }
  }
}

// A pair of red cable cars suspended over the Yangtze.
function cableway(b: Builder) {
  const z = -495
  for (const x of [766, 1826]) {
    b.box(0xd1d8dd, x, 0, z, 66, 200, 97, 0, true)
    b.box(0x89404b, x, 200, z, 78, 16, 102)
    b.box(0xdde6e9, x, 216, z, 78, 20, 102, 0, true)
    b.box(0x465875, x, 236, z, 83, 5, 107)
  }
  for (const h of signs) {
    const w = z + h * 31
    const anchor = (i: number): Point => [766 + (1060 * i) / 28, 162 + 68 * ((i - 14) / 14) ** 2, w]
    for (let i = 0; i < 28; i++) b.rod(0x435367, anchor(i), anchor(i + 1), 1, 5)
    const [x, y] = anchor(14 + h * 5)
    for (const side of signs) b.rod(cream, [x + side * 11, y - 14, w], [x, y, w], 1.1, 5)
    b.box(0xe13525, x, y - 36, w, 39, 22, 17)
    b.box(0x305775, x, y - 28, w, 40, 10, 18)
    for (let j = -2; j <= 2; j++) b.box(0xe53d28, x + j * 8, y - 28, w, 1.4, 10, 18.5)
    b.box(cream, x, y - 16, w, 41, 2, 18.5)
  }
}

function raffles(b: Builder) {
  const stone = 0xd6e9ef
  b.box(0x357083, 0, 1, 444, 595, 73, 410, 0, true)
  for (let j = 0; j < 4; j++) {
    b.box(stone, 0, 15 + 19 * j, 465, 606 - j * 4, 5, 416 - j * 5)
    b.glow(
      0xffd886,
      [-280, 18 + j * 19, 674 - j * 2.5],
      [280, 18 + j * 19, 674 - j * 2.5],
      [280, 20 + j * 19, 674 - j * 2.5],
      [-280, 20 + j * 19, 674 - j * 2.5],
    )
  }
  // The eight pale towers frame a long glass conservatory across the roofs.
  for (const h of signs)
    for (const [u, v, height] of [
      [47, 476, 317],
      [143, 476, 317],
      [216, 340, 467],
      [252, 448, 288],
    ]) {
      const x = u * h
      b.box(0x4194b8, x, 73, v, 75, height - 73, 90, 0, true)
      for (let i = 1; i <= 6; i++) {
        const y = 70 + (height - 70) * (i / 6)
        b.box(stone, x, y - 2, v, 76, 3, 91)
      }
      for (const s of signs) {
        for (const t of signs) b.box(stone, x + s * 37, 73, v + t * 41, 5, height - 65, 11)
        b.box(stone, x + s * 32, 73, v - 47, 4, height - 65, 5)
        b.box(0xc2e7f7, x + s * 38, 73, v + 12, 4, height - 65, 43)
      }
      b.box(stone, x, height - 3, v, 79, 8, 96)
      b.box(0x559bb1, x, height + 5, v, 71, 3, 92)
      if (height > 400) b.box(stone, x, height + 8, v - 15, 51, 15, 33)
    }
  b.rod(0x8fe5f1, [-208, 336, 476], [208, 336, 476], 30, 18)
  for (let x = -202; x <= 202; x += 16) b.rod(stone, [x, 336, 476], [x + 2, 336, 476], 31, 18)
  for (const side of signs) b.box(stone, 0, 323, 476 + side * 26, 420, 5, 8)
}

// Tiered, tile-roofed stilt houses and glowing eaves along the old wharf.
function wharf(b: Builder, x: number, z: number) {
  for (let k = 0; k < 4; k++)
    for (let j = -3; j <= 3; j++) {
      const u = x + 61 * j,
        v = z - 61 * k
      const y = 30 + k * 34 + b.rand() * 12
      const w = 51 + b.rand() * 8
      b.box(0xab442c, u, 0, v, w, y, 55, 0, true)
      for (const h of signs) b.box(0x802b29, u + h * w * 0.45, 0, v + 28, 3, y, 3)
      for (let a = y - 4; a > max(1, y - 29); a -= 11) {
        b.box(0x6c3631, u, a, v + 28, w, 3, 8)
        b.glow(
          0xffbc43,
          [u - w / 2, a, v + 32.5],
          [u + w / 2, a, v + 32.5],
          [u + w / 2, a + 2, v + 32.5],
          [u - w / 2, a + 2, v + 32.5],
        )
      }
      b.roof(0x304557, u, y, v, w + 7, 15, 69)
      b.box(gold, u, y + 14, v, w + 7, 2, 2)
      for (const s of signs) b.rod(gold, [u + s * 20, y + 15, v], [u + s * 34, y + 20, v], 1.4, 5, 0.7)
    }
}

export function chongqing(b: Builder) {
  b.water(0x6bc2b5, 0x226688, 0.37)
  // The two rivers wrap around the projecting downtown plateau.
  b.terrain(
    (x, z) => {
      const u = x - 158 * sin((z - 660) / 522)
      const peninsula = min(702 - z, 288 + (702 - z) * 0.68 - abs(u))
      const hills = abs(u) - 826 - max(0, 702 - z) * 0.68 + 71 * sin(z / 217)
      const d = max(peninsula, hills, z - 3530 + 262 * sin(x / 570))
      const relief =
        108 +
        49 * b.noise(x / 499, z / 607) +
        30 * b.noise(x / 242, z / 220) +
        unit((abs(x) - 2100) / 1910) * (257 + 91 * b.noise(x / 370, z / 390))
      return min(d * 0.59, 14 + unit(d / 500) * relief)
    },
    (x, z, y) =>
      y < 8
        ? 0xe2c595
        : y < 24
          ? 0x96a391
          : y > 194
            ? 0x478772
            : b.noise(x / 387, z / 309) > 0.1
              ? 0x5b9d78
              : 0x97b699,
  )
  raffles(b)
  cableway(b)
  wharf(b, -530, 408)
  riverBridge(b, 0, 1030, 675)
  riverBridge(b, -2110, -1520, 500)
  suspension(b, 1590, -910, 450)
  const glass = [0x93cee3, 0x4199ba, 0xbfe9ee, 0xacc6da, 0x599caa, 0x6484bb]
  const brick = [0xeac8ab, 0xffebcd, 0xeab18b, 0xffc6b1, 0xeee4bb]
  streets(b, 82, (x, y, z, p) => {
    if (y > 247 || (abs(x) < 350 && z > 180 && z < 747) || (x < -307 && x > -789 && z > 177 && z < 465))
      return
    if (
      (abs(z - 1030) < 90 && abs(x) < 1160) ||
      (abs(z + 495) < 89 && x > 680 && x < 1910) ||
      (abs(z + 1520) < 80 && abs(x + 2110) < 873) ||
      (abs(z + 910) < 84 && abs(x - 1590) < 800)
    )
      return
    const core = unit(1 - hypot(x + 258, z + 381) / 2280)
    const w = p * (0.45 + b.rand() * 0.36),
      d = p * (0.42 + 0.37 * b.rand())
    const h = min(535 - y, 26 + b.rand() ** 2 * (130 + 279 * core) * (y > 160 ? 0.62 : 1))
    const a = 0.25 * sin(z / 307)
    if (h > 167) {
      b.box(pick(b, glass), x, y - 44, z, w, h + 44, d, 0, true)
      b.box(0xd7eeff, x, y + h - 5, z, w + 1, 6, d + 1)
      if (b.rand() < 0.62) {
        b.box(0x83bbcf, x, y + h, z, w * 0.73, 18, d * 0.68)
        b.box(0xd2ebec, x, y + h + 18, z, w * 0.75, 4, d * 0.7)
      }
      const light = pick(b, [0xffc46f, 0x6ff6ff, 0xff7273])
      for (const u of signs) {
        const l = x + u * (w / 2 - 1)
        b.glow(
          light,
          [l - 1, y, z + d / 2 + 0.3],
          [l + 1, y, z + d / 2 + 0.3],
          [l + 1, y + h, z + d / 2 + 0.3],
          [l - 1, y + h, z + d / 2 + 0.3],
        )
      }
    } else {
      b.box(pick(b, h > 104 ? glass : brick), x, y - 39, z, w, h + 39, d, a, true)
      if (h > 90) b.box(0xcbccc1, x, y + h, z, w * 0.6, 8, d * 0.52, a)
    }
  })
  ferries(b, 142)
}

const clay = [0xd77345, 0xea9f64, 0xc15d39, 0xec8b54, 0xfeb572, 0xe78950]

// The corner towers of the ksar narrow as they rise. Inset diamonds,
// projecting courses and merlons give the clay walls their broken skyline.
function tower(b: Builder, x: number, y: number, z: number, h: number, w: number) {
  const tint = pick(b, clay)
  const corners = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ]
  const r = w * 0.42
  const ring = (v: number, d: number) => corners.map(([u, t]): Point => [x + u * d, v, z + t * d])
  const a = ring(y, w * 0.53),
    c = ring(y + h, r)
  b.face(tint, ...c)
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4
    b.face(tint, a[i], a[j], c[j], c[i])
    const [u, v] = corners[i],
      [p, q] = corners[j]
    b.box(tint, x + u * (r - 2), y + h, z + v * (r - 2), 5, w * 0.21, 5)
    if (w <= 24) continue
    const point = (t: number, s: number): Point => {
      const d = r + 0.3 + (s * 0.11 * w) / h
      return [x + d * (u + (p - u) * t), y + h - s, z + d * (v + (q - v) * t)]
    }
    for (const t of [0.22, 0.5, 0.78]) {
      b.face(
        0x8d3b29,
        point(t - 0.094, w * 0.45),
        point(t, w * 0.33),
        point(t + 0.094, w * 0.45),
        point(t, w * 0.57),
      )
      b.glow(
        0xffb63a,
        point(t - 0.03, w * 0.82),
        point(t - 0.03, w * 0.66),
        point(t + 0.03, w * 0.66),
        point(t + 0.03, w * 0.82),
      )
    }
  }
  b.box(0xffc785, x, y + h - w * 0.21, z, w * 0.93, w * 0.07, w * 0.93)
}

function kasbah(b: Builder, x: number, z: number, s: number) {
  const y = b.height(x, z)
  b.box(0xcd6039, x, y - 65, z, 166 * s, 65 + 42 * s, 125 * s)
  b.box(0xf7aa60, x, y + 42 * s, z, 169 * s, 5 * s, 128 * s)
  b.box(0xb45034, x, y + 47 * s, z, 146 * s, 1 * s, 104 * s)
  b.box(0xdc8f49, x, y + 48 * s, z - 32 * s, 98 * s, 17 * s, 41 * s)
  for (const u of signs)
    for (const v of signs)
      tower(b, x + u * s * 81, y - 65, z + s * v * 61, s * (72 + 25 * b.rand()) + 65, 34 * s)
  for (let i = -4; i <= 4; i++) {
    b.box(0x82402c, x + i * 13 * s, y + 23 * s, z + s * 62.5, 4 * s, 9 * s, 1.3 * s)
    b.box(0xffcc94, x + i * 13 * s, y + 32 * s, z + s * 62.5, 6 * s, 2 * s, 3 * s)
  }
}

// The opening lines up with the approach from the river.
function gateway(b: Builder, x: number, z: number) {
  const y = b.height(x, z)
  for (const side of signs) tower(b, x + side * 69, y - 26, z, 185, 50)
  const arc = (i: number, d: number, r: number): Point => [
    x + r * cos((PI * i) / 16),
    y + 78 + r * sin((PI * i) / 16),
    z + d,
  ]
  b.box(0xd77640, x, y + 119, z, 103, 18, 32)
  for (let i = 0; i < 16; i++) {
    b.face(0xb7532b, arc(i, -16, 38), arc(i, 16, 38), arc(i + 1, 16, 38), arc(i + 1, -16, 38))
    for (const s of signs) {
      const u = arc(i, 16 * s, 38),
        v = arc(i + 1, 16 * s, 38)
      b.face(0xd77640, u, v, [v[0], y + 120, v[2]], [u[0], y + 120, u[2]])
      b.face(
        i % 2 ? 0x9e4e34 : 0xffcd82,
        arc(i, 16.5 * s, 38),
        arc(i + 1, 16.5 * s, 38),
        arc(i + 1, 16.5 * s, 45),
        arc(i, 16.5 * s, 45),
      )
    }
  }
  for (const s of signs) b.box(0xd77640, x + 44 * s, y - 23, z, 12, 103, 32)
}

function palms(b: Builder, x: number, z: number, h: number) {
  const y = b.height(x, z) - 2
  const v = x + h * 0.13 * (b.rand() - 0.5)
  b.rod(0x925337, [x, y, z], [v, y + h, z], h * 0.064, 5, h * 0.038)
  const leaf = pick(b, [0x3e9248, 0x438c4b, 0x6aad43, 0x387859])
  for (let i = 0; i < 8; i++) {
    const a = (PI * i) / 4 + z,
      w = h * (0.39 + b.rand() * 0.22)
    const dx = w * cos(a),
      dz = w * sin(a)
    const tip: Point = [v + dx, y + h * (i % 2 ? 0.88 : 1.2), z + dz]
    const mid: Point = [v + 0.5 * dx, y + 1.29 * h, z + 0.5 * dz]
    for (const s of signs) {
      const side: Point = [mid[0] + dz * 0.2 * s, mid[1] - h * 0.099, mid[2] - dx * 0.2 * s]
      b.face(leaf, [v, y + h, z], side, mid)
      b.face(leaf, tip, side, mid)
    }
  }
}

function balloon(b: Builder, x: number, y: number, z: number, s: number, paint: number) {
  const profile = [
    [0, 7],
    [8, 9],
    [29, 29],
    [48, 38],
    [66, 39],
    [81, 32],
    [91, 19],
    [96, 0.8],
  ]
  const p = (i: number, j: number): Point => [
    x + cos((PI * j) / 10) * s * profile[i][1],
    y + s * profile[i][0],
    z + sin((PI * j) / 10) * s * profile[i][1],
  ]
  for (let i = 0; i < profile.length - 1; i++)
    for (let j = 0; j < 20; j++) {
      const color = i === 0 ? 0x633747 : i === 4 ? gold : j % 4 < 2 ? paint : cream
      b.face(color, p(i, j), p(i, j + 1), p(i + 1, j + 1), p(i + 1, j))
    }
  b.box(0x935839, x, y - s * 17, z, 10 * s, 6 * s, 10 * s)
  for (const u of signs)
    for (const v of signs)
      b.rod(
        0x704c39,
        [x + u * 4 * s, y - 11 * s, z + v * 4 * s],
        [x + u * 5 * s, y, z + v * 5 * s],
        s * 0.46,
        4,
      )
}

export function morocco(b: Builder) {
  b.water(0x4edad1, 0x20766d, 0.58)
  const river = (x: number) => 1015 + 229 * sin(x / 655) + 61 * sin(x / 224)
  const sand = [0xffd289, 0xffbd73, 0xf2a460, 0xf1ae66, 0xe4975c, 0xe4905a]
  b.terrain(
    (x, z) => {
      const bank = abs(z - river(x)) - 94 - 28 * sin(x / 140)
      const mound = 218 * unit(1 - hypot(x * 0.78, z - 168) / 585)
      const far = unit(max(abs(x) / 2260 - 1, (-z - 780) / 2300))
      const ridge = far * (363 + 125 * b.noise(x / 420, z / 523) + 64 * b.noise(x / 179, z / 245))
      const foothill =
        (1 - unit(mound / 35)) * (44 + 24 * b.noise(x / 510, z / 612) + 14 * b.noise(x / 192, z / 198))
      return min(
        0.32 * bank,
        10 +
          mound +
          unit(bank / 780) * (ridge + foothill + 47 * unit((z - 2380) / 1710) * sin(x / 83 + z / 296)),
      )
    },
    (x, z, y) => {
      const n = b.noise(x / 181, z / 202)
      if (y > 435 + 30 * n) return 0xfff9db
      if (y > 305) return n > 0.2 ? 0xad6c58 : 0xc98a66
      if (y < 4) return 0xffdb97
      if (y < 20 && n > -0.48) return n > 0 ? 0x8bb94c : 0xa8c159
      return sand[Math.floor(2.5 + 2.4 * b.noise(x / 561, z / 422) + 0.4 * n + 0.5)]
    },
  )

  // The summit fortress anchors a cascade of homes going down to the wadi.
  const forts = [
    [0, 145, 1.19],
    [-233, 302, 0.84],
    [205, 367, 1],
    [-384, 523, 0.9],
    [470, 198, 0.78],
    [984, -211, 0.84],
    [-1720, 729, 1.11],
    [2010, 493, 0.88],
    [-1090, 1970, 0.88],
    [1134, 2070, 0.86],
    [-2676, -1724, 1.2],
    [1161, -1439, 0.96],
    [2220, 3376, 0.8],
  ]
  for (const [x, z, s] of forts) kasbah(b, x, z, s)
  gateway(b, -5, 635)
  for (const [x, z, d] of [
    [0, 169, 13],
    [990, -221, 5],
    [-1720, 729, 6],
    [2010, 493, 5],
    [-1090, 1970, 4],
    [1134, 2070, 5],
    [-2676, -1724, 4],
    [1161, -1439, 6],
    [2220, 3376, 5],
  ]) {
    for (let i = -d; i <= d; i++)
      for (let j = -d; j <= d; j++) {
        if (i * i + j * j > d * d || b.rand() < 0.14) continue
        const u = x + 52 * i + 12 * b.rand(),
          v = z + j * 52 + 10 * b.rand()
        const y = b.height(u, v)
        if (
          y < 9 ||
          forts.some(([a, c, s]) => abs(u - a) < 110 * s + 18 && abs(v - c) < 90 * s + 20) ||
          (abs(u + 5) < 132 && abs(v - 635) < 71)
        )
          continue
        const h = 14 + b.rand() * 31,
          w = 26 + b.rand() * 22,
          r = 25 + b.rand() * 23,
          a = 0.3 * sin(i)
        b.box(pick(b, clay), u, y - 36, v, w, h + 36, r, a, true)
        b.box(0xffb56c, u, y + h, v, w + 1, 2, r + 1, a)
        if (b.rand() < 0.17) tower(b, u + w * 0.43, y - 32, v + r * 0.33, h + 50, 19)
        if (b.rand() < 0.33)
          b.box(pick(b, [0x329290, cream, 0xc7433d]), u, y + h + 2, v, w * 0.38, 5, r * 0.68, a)
      }
  }
  for (let i = 0; i < 1330; i++) {
    const x = b.rand() * 8700 - 4350,
      z = river(x) + (b.rand() > 0.5 ? 1 : -1) * (132 + b.rand() * 296)
    if (b.height(x, z) < 4 || b.noise(x / 140, z / 136) < -0.34 || (abs(x + 5) < 95 && abs(z - 635) < 110))
      continue
    palms(b, x, z, 22 + 22 * b.rand())
  }
  for (let i = 0; i < 92; i++) {
    const x = 8900 * b.rand() - 4450,
      z = 10800 * b.rand() - 5400
    if (hypot(x, z) < 990 || abs(z - river(x)) < 380 || b.height(x, z) > 467) continue
    const h = b.height(x, z),
      r = 48 + b.rand() * 154
    b.ball(0xc06a45, x, h - 18, z, r, r * 0.67, r * 0.74)
    b.ball(0xe79253, x + r * 0.6, h - 21, z + r * 0.26, r * 0.77, r * 0.42, r * 0.84)
  }
  balloon(b, 236, 332, 826, 1.05, 0xea4e32)
  balloon(b, -653, 376, 171, 1.27, 0x248888)
  balloon(b, -871, 176, 734, 0.82, 0xe16725)
  balloon(b, 1175, 278, 37, 1.21, 0xb95139)
  balloon(b, -2071, 374, 2770, 1.3, 0x29817a)
  balloon(b, 1242, 320, -1783, 1.5, 0xae4540)
}
