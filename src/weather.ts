import type { Place } from './destinations/catalogue.ts'

type Kind =
  | 'clear'
  | 'mainly-clear'
  | 'partly-cloudy'
  | 'overcast'
  | 'fog'
  | 'drizzle'
  | 'rain'
  | 'snow'
  | 'thunderstorm'
  | 'hail'
export interface Weather {
  kind: Kind
  label: string
  temperature: number
  intensity: number
  cover: number
  visibility: number
  windSpeed: number
  windDirection: number
}

// Open-Meteo WMO interpretation codes. The last value is the particle density
// for our diorama, not a measurement of rainfall.
const conditions: Record<number, [Kind, string, number?]> = {
  0: ['clear', 'Clear'],
  1: ['mainly-clear', 'Mainly clear'],
  2: ['partly-cloudy', 'Partly cloudy'],
  3: ['overcast', 'Overcast'],
  45: ['fog', 'Fog'],
  48: ['fog', 'Rime fog'],
  51: ['drizzle', 'Light drizzle', 0.22],
  53: ['drizzle', 'Drizzle', 0.48],
  55: ['drizzle', 'Dense drizzle', 0.83],
  56: ['drizzle', 'Icy drizzle', 0.35],
  57: ['drizzle', 'Icy drizzle', 0.8],
  61: ['rain', 'Light rain', 0.23],
  63: ['rain', 'Rain', 0.56],
  65: ['rain', 'Heavy rain', 0.95],
  66: ['rain', 'Freezing rain', 0.32],
  67: ['rain', 'Freezing rain', 0.9],
  71: ['snow', 'Light snow', 0.24],
  73: ['snow', 'Snow', 0.54],
  75: ['snow', 'Heavy snow', 0.94],
  77: ['snow', 'Snow grains', 0.29],
  80: ['rain', 'Light showers', 0.32],
  81: ['rain', 'Showers', 0.57],
  82: ['rain', 'Heavy showers', 1],
  85: ['snow', 'Snow showers', 0.4],
  86: ['snow', 'Snow showers', 0.96],
  95: ['thunderstorm', 'Thunderstorm', 0.75],
  96: ['hail', 'Storm & hail', 0.63],
  97: ['thunderstorm', 'Thunderstorm', 1],
  99: ['hail', 'Storm & hail', 1],
}

const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)
function bounded(value: unknown, max: number, fallback: number) {
  return finite(value) ? Math.min(max, Math.max(0, value)) : fallback
}

export function parseWeather(data: unknown): Weather | null {
  if (!data || typeof data !== 'object' || !('current' in data)) return null
  const current = data.current as Record<string, unknown> | null
  if (!current || !finite(current.weather_code) || !finite(current.temperature_2m)) return null
  const condition = conditions[current.weather_code]
  if (!condition) return null
  const [kind, label, intensity = 0] = condition
  const defaultCover =
    kind === 'clear' ? 0 : kind === 'mainly-clear' ? 20 : kind === 'partly-cloudy' ? 52 : 100
  return {
    kind,
    label,
    intensity,
    temperature: Math.round(current.temperature_2m),
    cover: bounded(current.cloud_cover, 100, defaultCover) / 100,
    visibility: bounded(current.visibility, 100000, kind === 'fog' ? 800 : 20000),
    windSpeed: bounded(current.wind_speed_10m, 60, 0),
    windDirection: bounded(current.wind_direction_10m, 360, 0),
  }
}

async function request(place: Place, fetcher: typeof fetch) {
  const url = new URL('https://api.open-meteo.com/v1/forecast')
  url.searchParams.set('latitude', String(place.latitude))
  url.searchParams.set('longitude', String(place.longitude))
  url.searchParams.set(
    'current',
    'temperature_2m,weather_code,cloud_cover,visibility,wind_speed_10m,wind_direction_10m',
  )
  url.searchParams.set('wind_speed_unit', 'ms')
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 8000)
  try {
    const response = await fetcher(url, {
      signal: controller.signal,
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      cache: 'no-store',
    })
    return response.ok ? parseWeather(await response.json()) : null
  } catch {
    // Weather is optional. A failed request must never interrupt a flight.
    return null
  } finally {
    clearTimeout(timer)
  }
}

// Only read the selected location. Each request owns its cache entry so late
// responses from a previous selection cannot change this destination's sky.
// undefined means loading, null means unavailable.
export function weatherFeed(fetcher: typeof fetch = fetch) {
  type Entry = { data: Weather | null | undefined; next: number }
  const cache = new Map<string, Entry>()
  return (place: Place, now: number) => {
    const cached = cache.get(place.id)
    if (cached && now < cached.next) return cached.data
    const entry: Entry = { data: cached?.data, next: Infinity }
    cache.set(place.id, entry)
    void request(place, fetcher).then((data) => {
      entry.data = data
      entry.next = now + (data ? 15 : 2) * 60000
    })
    return entry.data
  }
}
