import test from 'node:test'
import assert from 'node:assert/strict'
import { daylight, localTime } from '../src/daylight.ts'
import { places } from '../src/destinations/catalogue.ts'

const place = (id) => places.find((p) => p.id === id)
const june = Date.parse('2026-06-21T13:30:00Z')
const december = Date.parse('2026-12-21T13:30:00Z')

test('each destination has the expected civil time at the same instant in June and December', () => {
  const times = {
    'new-york': ['9:30 AM', '8:30 AM'],
    cuba: ['9:30 AM', '9:30 AM'],
    bolivia: ['9:30 AM', '9:30 AM'],
    normandy: ['3:30 PM', '2:30 PM'],
    morocco: ['2:30 PM', '1:30 PM'],
    istanbul: ['4:30 PM', '4:30 PM'],
    namibia: ['3:30 PM', '3:30 PM'],
    udupi: ['7:00 PM', '7:00 PM'],
    chongqing: ['9:30 PM', '9:30 PM'],
    kamchatka: ['1:30 AM', '1:30 AM'],
    antarctica: ['10:30 AM', '10:30 AM'],
  }
  for (const p of places) assert.deepEqual([localTime(p, june), localTime(p, december)], times[p.id], p.title)
})

test('Havana and Casablanca use their revised clock rules even on older devices', () => {
  const cuba = place('cuba')
  assert.equal(localTime(cuba, Date.parse('2025-12-21T13:30Z')), '8:30 AM')
  assert.equal(localTime(cuba, Date.parse('2026-11-01T05:00Z')), '1:00 AM')
  assert.equal(localTime(cuba, Date.parse('2027-01-15T04:00Z')), '12:00 AM')
  const morocco = place('morocco')
  assert.equal(localTime(morocco, Date.parse('2026-09-20T00:59Z')), '1:59 AM')
  assert.equal(localTime(morocco, Date.parse('2026-09-20T01:00Z')), '1:00 AM')
})

test('Havana is in morning daylight while Udupi is at sunset, then twilight', () => {
  const cuba = daylight(place('cuba'), june)
  const udupi = daylight(place('udupi'), june)
  const dusk = daylight(place('udupi'), june + 20 * 60000)
  assert.ok(cuba.elevation > 30 && cuba.evening === 0 && cuba.night === 0)
  assert.ok(Math.abs(udupi.elevation) < 2 && udupi.evening === 1)
  assert.ok(dusk.night > 0.35 && dusk.night < 0.7)
  assert.equal(daylight(place('chongqing'), june).night, 1)
})

test('seasonal sunlight varies at the same local time', () => {
  const palmer = place('antarctica')
  assert.equal(localTime(palmer, june), localTime(palmer, december))
  assert.ok(daylight(palmer, june).elevation < 0)
  assert.ok(daylight(palmer, december).elevation > 35)
  assert.ok(daylight(place('udupi'), december).night > 0.85)
})

test('civil clock changes do not make sunlight jump', () => {
  const ny = place('new-york')
  for (const [date, before, after] of [
    ['2026-03-08T07:00Z', '1:59 AM', '3:00 AM'],
    ['2026-11-01T06:00Z', '1:59 AM', '1:00 AM'],
    ['2026-07-01T04:00Z', '11:59 PM', '12:00 AM'],
  ]) {
    const t = Date.parse(date)
    assert.equal(localTime(ny, t - 1000), before)
    assert.equal(localTime(ny, t), after)
    assert.ok(Math.abs(daylight(ny, t).elevation - daylight(ny, t - 1000).elevation) < 0.005)
  }
})

test('sky transitions stay smooth through twilight and midnight across the tour', () => {
  for (const p of places) {
    for (const start of [june, december]) {
      let prev = daylight(p, start)
      for (let minute = 1; minute <= 1440; minute++) {
        const sample = daylight(p, start + minute * 60000)
        assert.ok(sample.night >= 0 && sample.night <= 1)
        assert.ok(Math.abs(sample.night - prev.night) < 0.05)
        assert.ok(Math.abs(sample.evening - prev.evening) < 0.02)
        assert.ok(Math.abs(sample.index + sample.blend - prev.index - prev.blend) < 0.08)
        prev = sample
      }
    }
  }
})
