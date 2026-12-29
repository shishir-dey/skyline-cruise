import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import * as T from 'three/webgpu'
import { places } from '../src/destinations/catalogue.ts'
import { Builder } from '../src/destinations/kit.ts'
import { CollisionWorld } from '../src/collision.ts'
import { Flight } from '../src/flight.ts'
import { makePlane } from '../src/plane.ts'

const plane = makePlane(new T.Texture(), new T.Object3D())
test('all destinations have unique ids and local thumbnails', () => {
  assert.equal(new Set(places.map((place) => place.id)).size, 11)
  for (const place of places)
    assert.ok(existsSync(new URL('../public/destinations/' + place.id + '.jpg', import.meta.url)))
})

for (const place of places.filter((p) => p.build)) {
  test(place.title + ' has flyable scenery, a clear approach, and working boundaries', () => {
    const builder = new Builder(place.seed)
    place.build(builder)
    const { land, solid, walls, lights } = builder.finish()
    const world = new CollisionWorld(plane.model)
    for (const g of [land, solid, walls, lights]) {
      const p = g.attributes.position
      assert.ok(p.array.every(Number.isFinite))
      assert.ok(g.index.array.every((i) => i < p.count))
      assert.ok(g.attributes.color.array.every(Number.isFinite))
      if (g !== lights) world.add(g)
    }
    assert.ok(solid.index.count > 1000)
    const flight = new Flight(true)
    const boost = { boost: true, turn: 0, climb: 0 }
    let returns = 0,
      stuck = 0
    const dt = 1 / 120
    for (let tick = 0; tick < 120 * 195; tick++) {
      const { returning, x, z } = flight
      plane.update(dt, tick * dt, flight.boost)
      flight.step(dt, boost, world.contact)
      if (tick < 120 * 11) {
        assert.equal(flight.recovery, 0)
        assert.equal(flight.y, 150)
      }
      assert.ok(Math.hypot(flight.x - x, flight.z - z) > 45 * dt)
      assert.ok(flight.y > 0 && flight.y <= 690)
      if (returning && !flight.returning) returns++
      stuck = flight.returning ? stuck + dt : 0
      assert.ok(stuck < 12)
    }
    assert.ok(returns >= 2)
    if (place.arch) {
      const [x, y, z] = place.arch
      for (let i = 0; i < 64; i++) {
        const angle = (i * Math.PI) / 32
        assert.equal(
          world.contact({
            x: x + 34 * Math.cos(angle),
            y: y + 34 * Math.sin(angle),
            z,
            yaw: 0,
            roll: 0,
            pitch: 0,
          }),
          null,
        )
      }
      for (let t = -160; t <= 160; t++) {
        assert.equal(world.contact({ x, y, z: z + t, yaw: 0, roll: 0, pitch: 0 }), null)
      }
      assert.ok(world.terrain(x, z, 1) > y + 20)
    }
  })
}
