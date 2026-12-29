import test from 'node:test'
import assert from 'node:assert/strict'
import { setImmediate } from 'node:timers/promises'
import { places } from '../src/destinations/catalogue.ts'
import { parseWeather, weatherFeed } from '../src/weather.ts'

const cuba = places.find((p) => p.id === 'cuba')
const udupi = places.find((p) => p.id === 'udupi')
const minute = 60_000
const reading = (code, extra = {}) => ({ current: { weather_code: code, temperature_2m: 22.6, ...extra } })

test('weather codes select the right sky and precipitation', () => {
  const groups = {
    clear: [0],
    'mainly-clear': [1],
    'partly-cloudy': [2],
    overcast: [3],
    fog: [45, 48],
    drizzle: [51, 53, 55, 56, 57],
    rain: [61, 63, 65, 66, 67, 80, 81, 82],
    snow: [71, 73, 75, 77, 85, 86],
    thunderstorm: [95, 97],
    hail: [96, 99],
  }
  for (const [kind, codes] of Object.entries(groups)) {
    for (const code of codes) {
      const weather = parseWeather(reading(code))
      assert.equal(weather.kind, kind)
      if (code < 51) assert.equal(weather.intensity, 0)
      else assert.ok(weather.intensity > 0 && weather.intensity <= 1)
    }
  }
  assert.ok(parseWeather(reading(61)).intensity < parseWeather(reading(65)).intensity)
})

test('invalid readings are unavailable and optional measurements stay safe for rendering', () => {
  const invalid = [
    null,
    {},
    { current: null },
    reading(404),
    reading('0'),
    reading(1, { temperature_2m: null }),
  ]
  for (const data of invalid) assert.equal(parseWeather(data), null)
  const fog = parseWeather(reading(45, { wind_speed_10m: -1, wind_direction_10m: NaN }))
  assert.equal(fog.windSpeed, 0)
  assert.equal(fog.windDirection, 0)
  assert.ok(fog.visibility <= 1000)
  const sky = parseWeather(reading(2, { cloud_cover: 62, wind_speed_10m: 2.4, wind_direction_10m: 180 }))
  assert.equal(sky.temperature, 23)
  assert.equal(sky.cover, 0.62)
  assert.equal(sky.windSpeed, 2.4)
  assert.equal(sky.windDirection, 180)
})

test('switching places isolates late replies and reuses each reading for 15 minutes', async () => {
  const requests = []
  const feed = weatherFeed((url) => {
    const { promise, resolve } = Promise.withResolvers()
    requests.push({ query: url.searchParams, resolve })
    return promise
  })
  assert.equal(feed(cuba, 0), undefined)
  assert.equal(feed(cuba, 1), undefined)
  assert.equal(feed(udupi, 2), undefined)
  assert.equal(requests.length, 2)
  for (const [i, place] of [cuba, udupi].entries()) {
    const { query } = requests[i]
    assert.equal(query.get('latitude'), String(place.latitude))
    assert.equal(query.get('longitude'), String(place.longitude))
    assert.equal(query.get('wind_speed_unit'), 'ms')
    assert.ok(query.get('current').split(',').includes('weather_code'))
  }
  requests[1].resolve(Response.json(reading(63)))
  await setImmediate()
  assert.equal(feed(udupi, 3).kind, 'rain')
  requests[0].resolve(Response.json(reading(0)))
  await setImmediate()
  assert.equal(feed(udupi, 4).kind, 'rain')
  assert.equal(feed(cuba, 15 * minute - 1).kind, 'clear')
  assert.equal(requests.length, 2)
  assert.equal(feed(cuba, 15 * minute).kind, 'clear')
  assert.equal(requests.length, 3)
  requests[2].resolve(Response.json(reading(3)))
  await setImmediate()
  assert.equal(feed(cuba, 15 * minute + 1).kind, 'overcast')
})

test('failed weather requests back off and recover without restarting the flight', async () => {
  let attempts = 0
  const feed = weatherFeed(async () => {
    attempts++
    return attempts === 1 ? new Response(null, { status: 503 }) : Response.json(reading(1))
  })
  feed(cuba, 0)
  await setImmediate()
  assert.equal(feed(cuba, 2 * minute - 1), null)
  assert.equal(attempts, 1)
  feed(cuba, 2 * minute)
  await setImmediate()
  assert.equal(feed(cuba, 2 * minute + 1).kind, 'mainly-clear')
})

test('a stalled request is aborted and stops showing loading', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const feed = weatherFeed(
    (url, { signal }) =>
      new Promise((resolve, reject) => signal.addEventListener('abort', () => reject(signal.reason))),
  )
  assert.equal(feed(udupi, 0), undefined)
  t.mock.timers.tick(8000)
  await setImmediate()
  assert.equal(feed(udupi, 8000), null)
})
