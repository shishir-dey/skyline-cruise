import type { Place } from './destinations/catalogue.ts'

const formatters = new Map<string, Intl.DateTimeFormat>()

function format(timeZone: string, instant: number) {
  let formatter = formatters.get(timeZone)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    })
    formatters.set(timeZone, formatter)
  }
  return formatter.format(instant).replace(/\s+/g, ' ')
}

// Some mobile OSes ship older time zone data. Detect the rules actually
// available and fill the two gaps covered by IANA releases 2026c and 2026f.
// https://data.iana.org/time-zones/tzdb/NEWS
const checkDate = Date.UTC(2026, 11, 1, 12)
const legacyHavana = format('America/Havana', checkDate) === '7:00 AM'
const legacyCasablanca = format('Africa/Casablanca', checkDate) === '1:00 PM'

export function localTime({ timeZone }: Pick<Place, 'timeZone'>, instant: number) {
  if (
    legacyHavana &&
    timeZone === 'America/Havana' &&
    instant >= Date.UTC(2026, 10, 1, 5) &&
    instant < Date.UTC(2027, 10, 7, 5)
  )
    return format('Etc/GMT+4', instant) // IANA's name for UTC−04
  if (legacyCasablanca && timeZone === 'Africa/Casablanca' && instant >= Date.UTC(2026, 8, 20, 1))
    return format('UTC', instant)
  return format(timeZone, instant)
}

// Each stop has a morning and evening palette. Degrees are the sun's
// elevation above the horizon, with a little extra twilight for the toy sky.
export const keyframes = [
  { degrees: -14, morning: 'night', evening: 'night', night: 1 },
  { degrees: -6, morning: 'predawn', evening: 'dusk', night: 0.56 },
  { degrees: -0.833, morning: 'sunrise', evening: 'sunset', night: 0 },
  { degrees: 18, morning: 'day', evening: 'day', night: 0 },
] as const
export type Phase = (typeof keyframes)[number]['morning' | 'evening']

function smooth(value: number) {
  const t = Math.min(1, Math.max(0, value))
  return t * t * (3 - 2 * t)
}

export function daylight({ latitude, longitude }: Pick<Place, 'latitude' | 'longitude'>, instant: number) {
  // NOAA's solar position approximation, evaluated in UTC. Daylight follows
  // the sun continuously even when the destination clocks jump by an hour.
  // https://gml.noaa.gov/grad/solcalc/solareqns.PDF
  const { PI, sin, cos, asin } = Math
  const rad = PI / 180
  const year = new Date(instant).getUTCFullYear()
  const jan1 = Date.UTC(year, 0, 1)
  const gamma = (2 * PI * (instant - jan1 - 43200000)) / (Date.UTC(year + 1, 0, 1) - jan1)
  const equation =
    229.18 *
    (0.000075 +
      0.001868 * cos(gamma) -
      0.032077 * sin(gamma) -
      0.014615 * cos(2 * gamma) -
      0.040849 * sin(2 * gamma))
  const declination =
    0.006918 -
    0.399912 * cos(gamma) +
    0.070257 * sin(gamma) -
    0.006758 * cos(2 * gamma) +
    0.000907 * sin(2 * gamma) -
    0.002697 * cos(3 * gamma) +
    0.00148 * sin(3 * gamma)
  const minutes = ((instant - jan1) % 86400000) / 60000
  const hourAngle = ((minutes + equation) / 4 + longitude - 180) * rad
  const lat = latitude * rad
  const elevation = asin(sin(lat) * sin(declination) + cos(lat) * cos(declination) * cos(hourAngle)) / rad

  let index = 0
  while (index < keyframes.length - 2 && elevation >= keyframes[index + 1].degrees) index++
  const a = keyframes[index],
    b = keyframes[index + 1]
  const blend = smooth((elevation - a.degrees) / (b.degrees - a.degrees))
  const night = a.night + (b.night - a.night) * blend
  // At high latitudes twilight can span solar noon or midnight. Crossfade
  // the warm and cool palettes there instead of flipping them abruptly.
  const evening = smooth(0.5 + sin(hourAngle) * 2.5)
  return { index, blend, night, evening, elevation }
}
export type Daylight = ReturnType<typeof daylight>
