import type { Builder } from './kit.ts'
import { cuba, normandy, udupi } from './coasts.ts'
import { morocco, istanbul, chongqing } from './cities.ts'
import { uyuni, namibia, kamchatka, antarctica } from './wilderness.ts'

export interface Place {
  id: string
  title: string
  detail: string
  timeZone: string
  latitude: number
  longitude: number
  build?: (b: Builder) => void
  seed?: number
  turn?: number
  heading?: number
  arch?: [number, number, number]
}

// Keep each seed independent of menu order so scenery and routes stay aligned.
export const places: Place[] = [
  {
    id: 'new-york',
    timeZone: 'America/New_York',
    latitude: 40.74,
    longitude: -73.99,
    title: 'New York City',
    detail: 'Manhattan · USA',
  },
  {
    id: 'cuba',
    timeZone: 'America/Havana',
    latitude: 23.14,
    longitude: -82.35,
    title: 'Cuba',
    detail: 'Havana Harbor',
    build: cuba,
    seed: 301,
    heading: -0.23,
  },
  {
    id: 'bolivia',
    timeZone: 'America/La_Paz',
    latitude: -20.13,
    longitude: -67.49,
    title: 'Bolivia',
    detail: 'Salar de Uyuni salt flats',
    build: uyuni,
    seed: 302,
    turn: -1,
  },
  {
    id: 'normandy',
    timeZone: 'Europe/Paris',
    latitude: 49.71,
    longitude: 0.21,
    title: 'Normandy',
    detail: 'Étretat · France',
    build: normandy,
    seed: 303,
    heading: 0.29,
    arch: [252, 46, 1010],
  },
  {
    id: 'morocco',
    timeZone: 'Africa/Casablanca',
    latitude: 31.05,
    longitude: -7.13,
    title: 'Morocco',
    detail: 'Aït Benhaddou',
    build: morocco,
    seed: 304,
  },
  {
    id: 'istanbul',
    timeZone: 'Europe/Istanbul',
    latitude: 41.02,
    longitude: 28.98,
    title: 'Istanbul',
    detail: 'Bosphorus · Türkiye',
    build: istanbul,
    seed: 305,
  },
  {
    id: 'namibia',
    timeZone: 'Africa/Windhoek',
    latitude: -24.73,
    longitude: 15.29,
    title: 'Namibia',
    detail: 'Sossusvlei dunes',
    build: namibia,
    seed: 306,
    turn: -1,
  },
  {
    id: 'udupi',
    timeZone: 'Asia/Kolkata',
    latitude: 13.34,
    longitude: 74.75,
    title: 'Udupi',
    detail: 'Karnataka · India',
    build: udupi,
    seed: 307,
    turn: -1,
  },
  {
    id: 'chongqing',
    timeZone: 'Asia/Shanghai',
    latitude: 29.56,
    longitude: 106.58,
    title: 'Chongqing',
    detail: 'China',
    build: chongqing,
    seed: 308,
  },
  {
    id: 'kamchatka',
    timeZone: 'Asia/Kamchatka',
    latitude: 53.01,
    longitude: 158.65,
    title: 'Kamchatka',
    detail: 'Kamchatka Peninsula · Russia',
    build: kamchatka,
    seed: 309,
    heading: 0.055,
    turn: -1,
  },
  {
    id: 'antarctica',
    timeZone: 'Antarctica/Palmer',
    latitude: -64.77,
    longitude: -64.05,
    title: 'Antarctica',
    detail: 'Ice shelves & icebergs',
    build: antarctica,
    seed: 310,
    arch: [0, 150, 550],
  },
]
