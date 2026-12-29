import type { Builder } from './kit.ts'
import { cuba, normandy, udupi } from './coasts.ts'
import { morocco, istanbul, chongqing } from './cities.ts'
import { uyuni, namibia, kamchatka, antarctica } from './wilderness.ts'

export interface Place {
  id: string
  title: string
  detail: string
  build?: (b: Builder) => void
  seed?: number
  turn?: number
  heading?: number
  arch?: [number, number, number]
}

// Keep each seed independent of menu order so scenery and routes stay aligned.
export const places: Place[] = [
  { id: 'new-york', title: 'New York City', detail: 'Manhattan · USA' },
  { id: 'cuba', title: 'Cuba', detail: 'Havana Harbor', build: cuba, seed: 301, heading: -0.23 },
  { id: 'bolivia', title: 'Bolivia', detail: 'Salar de Uyuni salt flats', build: uyuni, seed: 302, turn: -1 },
  {
    id: 'normandy',
    title: 'Normandy',
    detail: 'Étretat · France',
    build: normandy,
    seed: 303,
    heading: 0.29,
    arch: [252, 46, 1010],
  },
  { id: 'morocco', title: 'Morocco', detail: 'Aït Benhaddou', build: morocco, seed: 304 },
  { id: 'istanbul', title: 'Istanbul', detail: 'Bosphorus · Türkiye', build: istanbul, seed: 305 },
  { id: 'namibia', title: 'Namibia', detail: 'Sossusvlei dunes', build: namibia, seed: 306, turn: -1 },
  { id: 'udupi', title: 'Udupi', detail: 'Karnataka · India', build: udupi, seed: 307, turn: -1 },
  { id: 'chongqing', title: 'Chongqing', detail: 'China', build: chongqing, seed: 308 },
  {
    id: 'kamchatka',
    title: 'Kamchatka',
    detail: 'Kamchatka Peninsula · Russia',
    build: kamchatka,
    seed: 309,
    heading: 0.055,
    turn: -1,
  },
  {
    id: 'antarctica',
    title: 'Antarctica',
    detail: 'Ice shelves & icebergs',
    build: antarctica,
    seed: 310,
    arch: [0, 150, 550],
  },
]
