import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import * as T from 'three/webgpu'
import { buildingGeometry } from '../src/buildings.ts'
import { CollisionWorld } from '../src/collision.ts'
import { Flight } from '../src/flight.ts'
import { makePlane } from '../src/plane.ts'
import { addLandmarks } from '../src/landmarks.ts'

// Use the game's real aircraft meshes without needing a browser to paint their skins.
const { model } = makePlane(new T.Texture(), new T.Object3D())
const world = new CollisionWorld(model)
const skyline = readFileSync(new URL('../public/nyc/skyline.bin', import.meta.url))
const data = new Int16Array(skyline.buffer, skyline.byteOffset, skyline.byteLength / 2)
world.add(buildingGeometry(data).geometry)
const east = Math.PI / 2
const fly = (x, y, z, yaw = 0, roll = 0, pitch = 0) => world.contact({ x, y, z, yaw, roll, pitch })

test('an angled Manhattan wall leaves the empty corners of its bounding box flyable', () => {
  for (let z = 5717; z >= 5570; z -= 0.5) assert.equal(fly(592, 105, z), null)
  assert.ok(fly(592, 105, 5565) >= 197)
})

test('a 14 m corridor clears both wings until the plane drifts into an actual wall', () => {
  for (let x = 220; x <= 297; x += 0.5) assert.equal(fly(x, 100, 4665, east), null)
  assert.ok(fly(240, 100, 4666.7, east) >= 125)
})

test('banking in either direction fits through a gap too narrow for level wings', () => {
  for (const roll of [-0.96, 0.96]) assert.equal(fly(-298, 100, 704, east, roll), null)
  assert.ok(fly(-298, 100, 704, east) >= 139)
})

test('gear clears the roof with centimeters to spare and touches just below that', () => {
  assert.equal(fly(565, 199.3, 5559), null)
  assert.equal(fly(565, 199.2, 5559), 197)
})

test('a banked wing can skim the water until its tip touches', () => {
  for (const roll of [-0.96, 0.96]) {
    assert.equal(fly(1130, 4.91, 6440, 0, roll), null)
    assert.equal(fly(1130, 4.89, 6440, 0, roll), 0)
  }
})

test('rooftop equipment is solid and is included in ring clearance', () => {
  assert.equal(world.terrain(550, 5568, 36), 206)
  assert.equal(fly(550, 208.3, 5568), null)
  assert.equal(fly(550, 208.2, 5568), 206)
})

test('fly below the Brooklyn Bridge deck and hit the deck itself', () => {
  const scene = new T.Scene()
  const landmarks = addLandmarks(scene)
  for (const { geometry } of landmarks) world.add(geometry)
  assert.equal(fly(1457, 21, 4570), null)
  assert.ok(fly(1457, 39, 4570) > 40)
  for (const { geometry } of landmarks) world.remove(geometry)
  assert.equal(fly(1457, 39, 4570), null)
})

test('a boosted pass between buildings does not bounce or trigger recovery', () => {
  const flight = Object.assign(new Flight(), { x: 220, y: 100, z: 4665, yaw: east, boost: 1 })
  for (let i = 0; i < 88; i++) flight.step(1 / 120, { boost: true, turn: 0, climb: 0 }, world.contact)
  assert.ok(flight.x > 297)
  assert.equal(flight.recovery, 0)
  assert.equal(flight.y, 100)
})

test('drifting into a wall at boost speed triggers a recovery above the roof', () => {
  const flight = Object.assign(new Flight(), { x: 220, y: 100, z: 4666.7, yaw: east, boost: 1 })
  for (let i = 0; i < 88 && !flight.recovery; i++)
    flight.step(1 / 120, { boost: true, turn: 0, climb: 0 }, world.contact)
  assert.ok(flight.recovery > 0)
  assert.ok(flight.y > 125)
  assert.equal(world.contact(flight), null)
})
