import test from 'node:test'
import assert from 'node:assert/strict'
import { daylight, keyframes } from '../src/daylight.ts'

const local = (hour, minute = 0, second = 0) => daylight(new Date(2026, 6, 1, hour, minute, second))

test('uses the local clock for the sky and street lighting', () => {
  for (const [hour, minute, phase, night] of [
    [3, 0, 'night', 1],
    [5, 45, 'predawn', 0.56],
    [6, 30, 'sunrise', 0],
    [12, 0, 'day', 0],
    [18, 0, 'sunset', 0],
    [19, 0, 'dusk', 0.56],
    [23, 0, 'night', 1],
  ]) {
    const sample = local(hour, minute)
    assert.equal(keyframes[sample.index].phase, phase)
    assert.equal(sample.night, night)
  }
})

test('lighting changes continuously during dawn and dusk, with no midnight discontinuity', () => {
  let previous = local(23, 59, 59)
  for (let minute = 0; minute < 1440; minute++) {
    const next = local(0, minute)
    assert.ok(next.blend >= 0 && next.blend <= 1)
    assert.ok(next.night >= 0 && next.night <= 1)
    assert.ok(Math.abs(previous.night - next.night) < 0.02)
    if (minute === 0) assert.equal(keyframes[previous.index + 1].phase, keyframes[next.index].phase)
    else if (minute < 720) assert.ok(next.night <= previous.night)
    else assert.ok(next.night >= previous.night)
    previous = next
  }
})
