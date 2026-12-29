import test from 'node:test'
import assert from 'node:assert/strict'
import { Flight } from '../src/flight.ts'

const idle = { turn: 0, climb: 0, boost: false }
const sea = ({ y }) => (y <= 2.3 ? 0 : null)

function fly(flight, seconds, controls = idle, contact = sea) {
  const input = { ...idle, ...controls }
  for (let i = 0; i < seconds * 60; i++) flight.step(1 / 60, input, contact)
}

test('the plane cruises continuously and accelerates and decelerates smoothly', () => {
  const f = new Flight()
  const { x, y, z, speed } = f
  fly(f, 1)
  assert.ok(speed > 0 && Math.abs(Math.hypot(f.x - x, f.z - z) - speed) < 1e-6)
  assert.equal(f.y, y)
  fly(f, 0.1, { boost: true })
  const accelerating = f.speed
  fly(f, 2, { boost: true })
  const fast = f.speed
  assert.ok(speed < accelerating && accelerating < fast && fast > speed * 1.5)
  fly(f, 0.1)
  assert.ok(speed < f.speed && f.speed < fast)
  fly(f, 2)
  assert.ok(Math.abs(f.speed - speed) < 0.1)
})

test('steering banks in either direction, camera follows, release levels the wings', () => {
  for (const turn of [-1, 1]) {
    const f = new Flight()
    const yaw = f.yaw
    fly(f, 0.5, { turn })
    assert.ok((f.yaw - yaw) * turn > 0.2)
    assert.ok(f.roll * turn < -0.4)
    assert.ok((f.cameraYaw - yaw) * turn > 0 && (f.yaw - f.cameraYaw) * turn > 0)
    fly(f, 2)
    assert.ok(Math.abs(f.roll) < 0.01 && Math.abs(f.yaw - f.cameraYaw) < 0.01)
  }
})

test('a sustained climb levels off at altitude and a dive gives a soft bounce', () => {
  const f = new Flight()
  const start = f.y
  fly(f, 1, { climb: 1 })
  assert.ok(f.y > start && f.pitch > 0)
  fly(f, 30, { climb: 1 })
  assert.ok(f.y > 650 && f.y <= 690 && Math.abs(f.pitch) < 0.01)
  fly(f, 2, { climb: -1 })
  assert.ok(f.y < 650 && f.pitch < 0)
  f.y = 2.31
  fly(f, 1 / 60, { climb: -1 })
  assert.ok(f.y >= 3 && f.pitch > 0 && f.recovery === 0)
  fly(f, 0.25)
  assert.ok(f.y > 4)
})

test('hitting a tall building clears the roof, keeps moving and recovers within a second', () => {
  const f = new Flight()
  const { x, z } = f
  const tower = ({ y }) => (y <= 412.3 ? 410 : null)
  fly(f, 1 / 60, { climb: -1 }, tower)
  assert.ok(f.y > 410 && f.recovery > 0)
  fly(f, 0.4, { climb: -1 }, tower)
  assert.ok(f.y > 410 && f.pitch > 0)
  fly(f, 0.55, idle, tower)
  assert.equal(f.recovery, 0)
  assert.ok(Math.hypot(f.x - x, f.z - z) > 40)
})

function outside(f) {
  return Math.abs(f.x) > 3600 || f.z < -15450 || f.z > 8750
}

test('crossing one edge just before a corner still brings the plane back inside both edges', () => {
  for (const east of [-1, 1])
    for (const north of [-1, 1]) {
      for (const turn of [-1, 0, 1]) {
        const yaw = Math.atan2(east, north)
        const f = Object.assign(new Flight(), {
          x: east * 3590,
          z: north > 0 ? -15420 : 8720,
          yaw,
          cameraYaw: yaw,
        })
        const input = { turn, climb: 0, boost: true }
        fly(f, 0.35, input)
        assert.ok(outside(f))
        for (let i = 0; i < 60 * 15 && outside(f); i++) f.step(1 / 60, input, sea)
        assert.ok(!outside(f), `stuck at ${f.x}, ${f.z} with turn ${turn}`)
      }
    }
})

test('hands-off flight crosses and recovers from many edges without snapping the heading', () => {
  const f = new Flight()
  let returns = 0
  for (let i = 0; i < 30 * 60 * 30; i++) {
    const { yaw, returning } = f
    f.step(1 / 30, idle, sea)
    assert.ok(Math.abs(f.yaw - yaw) < 0.05)
    if (returning && !f.returning) returns++
  }
  assert.ok(returns >= 5)
})

test('all held control combinations stay airborne and moving across repeated obstacles', () => {
  const terrain = (x, z) => ((Math.floor(x / 55) + Math.floor(z / 65)) % 3 === 0 ? 240 : 0)
  const contact = ({ x, y, z }) => (y <= terrain(x, z) + 2.3 ? terrain(x, z) : null)
  for (const turn of [-1, 0, 1])
    for (const climb of [-1, 0, 1])
      for (const boost of [false, true]) {
        const input = { turn, climb, boost }
        const f = new Flight()
        let away = 0
        for (let i = 0; i < 30 * 60 * 10; i++) {
          const dt = i % 45 === 0 ? 0.08 : 1 / 30
          const { x, z } = f
          f.step(dt, input, contact)
          const travel = Math.hypot(f.x - x, f.z - z)
          assert.ok(travel > 35 * dt && travel < 125 * dt)
          assert.ok(f.y > terrain(f.x, f.z) + 2.3 && f.y <= 690)
          away = outside(f) ? away + dt : 0
          assert.ok(away < 30, `failed to return with ${JSON.stringify(input)}`)
        }
      }
})
