import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three/webgpu'
import { CollisionWorld } from '../src/collision.ts'
import { aircraft, Flight } from '../src/flight.ts'
import { makeJet } from '../src/jet.ts'
import { makePaperPlane } from '../src/paper.ts'
import { makePlane } from '../src/plane.ts'

const boost = { boost: true, turn: 0, climb: 0 }
const clear = () => null
const dt = 1 / 120

test('the default toy keeps its speed, the paper plane glides and the jet banks and accelerates faster', () => {
  const paper = new Flight(false, 'paper')
  const toy = new Flight()
  const jet = new Flight(false, 'jet')
  assert.equal(toy.speed, 58)
  assert.ok(paper.speed < toy.speed && toy.speed < jet.speed)
  for (const f of [paper, toy, jet]) {
    for (let i = 0; i < 600; i++) f.step(dt, { ...boost, turn: 1 }, clear)
    assert.ok(Math.abs(f.speed - aircraft[f.aircraft].topSpeed) < 0.01)
  }
  assert.ok(Math.abs(toy.speed - 107) < 0.01)
  assert.ok(paper.speed < toy.speed && toy.speed < jet.speed)
  assert.ok(paper.roll > toy.roll && toy.roll > jet.roll && paper.roll < 0)
})

test('each aircraft levels off at its own ceiling even with boost held', () => {
  for (const type of ['paper', 'toy', 'jet']) {
    const f = new Flight(true, type)
    const climb = { ...boost, climb: 1 }
    for (let i = 0; i < 30 * 120; i++) f.step(dt, climb, clear)
    assert.ok(Math.abs(f.y - aircraft[type].ceiling) < 0.01, type)
    assert.ok(Math.abs(f.pitch) < 0.01)
  }
  assert.ok(aircraft.paper.ceiling < aircraft.toy.ceiling / 2)
  assert.ok(aircraft.toy.ceiling < aircraft.jet.ceiling)
})

test('a paper plane clears a tall tower and glides back to its ceiling', () => {
  const f = new Flight(false, 'paper')
  f.step(dt, boost, () => 410)
  assert.ok(f.y > 410 && f.recovery > 0)
  for (let i = 0; i < 20 * 120; i++) {
    const previous = f.y
    f.step(dt, boost, clear)
    assert.ok(Math.abs(f.y - previous) < 1)
  }
  assert.ok(Math.abs(f.y - aircraft.paper.ceiling) < 0.01)
  assert.equal(f.recovery, 0)
})

test('both new planes repeatedly return from the map edge during sustained boost', () => {
  for (const type of ['paper', 'jet']) {
    const f = new Flight(true, type)
    let returns = 0,
      outside = 0
    for (let i = 0; i < 360 * 60; i++) {
      f.step(1 / 60, boost, clear)
      if (f.returning) outside++
      else if (outside) {
        returns++
        outside = 0
      }
      assert.ok(outside < 12 * 60)
    }
    assert.ok(returns >= 2, type)
  }
})

test('swapping aircraft updates wing clearance and leaves jet exhaust harmless', () => {
  const toy = makePlane(new T.Texture(), new T.Object3D())
  const paper = makePaperPlane()
  const jet = makeJet()
  const span = ({ model }) => new T.Box3().setFromObject(model, true).getSize(new T.Vector3()).x
  assert.ok(Math.abs(span(paper) - span(toy) / 2) < 0.05)
  assert.ok(span(toy) < span(jet) && span(jet) < 1.25 * span(toy))

  const world = new CollisionWorld(toy.model)
  const pose = (x) => ({ x, y: 100, z: 0, yaw: 0, pitch: 0, roll: 0 })
  world.add(new T.PlaneGeometry(30, 30).rotateY(Math.PI / 2).translate(0, 100, 0))
  for (const [plane, gap] of [
    [toy, 5],
    [paper, 3],
    [jet, 6.2],
    [toy, 5],
  ]) {
    world.setPlane(plane.model)
    assert.notEqual(world.contact(pose(gap)), null)
    assert.equal(world.contact(pose(gap + 1.2)), null)
  }
  world.setPlane(paper.model)
  assert.equal(world.contact(pose(3.03)), null)
  world.setPlane(jet.model)
  jet.update(dt, 1, 1)
  world.add(new T.PlaneGeometry(30, 30).translate(10, 100, 7))
  assert.ok(new T.Box3().setFromObject(jet.model, true).max.z > 7)
  assert.equal(world.contact(pose(10)), null)
})
