import * as T from 'three/webgpu'
import { city, facades } from '../city'
import { addBoats } from '../boats'
import { CollisionWorld } from '../collision'
import { Flight, type Aircraft } from '../flight'
import { rings } from '../rings'
import type { Place } from './catalogue'
import { paint } from '../utils'
import { Builder, spanX, spanZ, type Water } from './kit'

// Each location owns its scenery, reflections, and course. The plane, sky,
// renderer, input handlers and audio preference live across all flights.
function release(root: T.Object3D) {
  const resources = new Set<T.BufferGeometry | T.Material | T.Texture>()
  root.traverse((child) => {
    if (!(child instanceof T.Mesh)) return
    if (child instanceof T.InstancedMesh) child.dispose()
    resources.add(child.geometry)
    const material = child.material
    resources.add(material)
    if (material.map) resources.add(material.map)
  })
  for (const resource of resources) resource.dispose()
  root.clear()
}

// Bake a soft patch under structures and trees once at load time. The
// mask follows hills in the terrain mesh and has no collision geometry.
function groundShade(shadows: number[]) {
  if (!shadows.length) return null
  return paint(1536, 1536, (c) => {
    c.fillStyle = 'white'
    c.fillRect(0, 0, 1536, 1536)
    c.translate(768, 768)
    c.scale(1536 / spanX, 1536 / spanZ)
    for (let pass = 0; pass < 3; pass++) {
      const r = 1 - pass * 0.19
      c.fillStyle = 'rgba(35,55,95,.08)'
      c.beginPath()
      for (let i = 0; i < shadows.length; i += 4) {
        const x = shadows[i],
          z = shadows[i + 1],
          w = shadows[i + 2] * r,
          d = shadows[i + 3] * r
        c.moveTo(x + w, z)
        c.ellipse(x, z, w, d, 0, 0, Math.PI * 2)
      }
      c.fill()
    }
  })
}

function landscape(place: Place, scene: T.Scene, reflection: T.Scene, world: CollisionWorld) {
  const b = new Builder(place.seed!)
  place.build!(b)
  const { land, solid, walls, lights, water, shadows } = b.finish()
  const matte = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })
  const lit = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })
  const glass = walls.index?.count ? facades() : undefined
  const white = new T.Color(),
    blue = new T.Color(0x536da2)
  function add(geometry: T.BufferGeometry, material: T.Material) {
    if (!geometry.index?.count) return
    const mesh = new T.Mesh(geometry, material)
    scene.add(mesh)
    if (material !== lit) world.add(geometry)
    if (water) {
      const mirror = mesh.clone()
      mirror.scale.y = -1
      reflection.add(mirror)
    }
  }
  const ground = matte.clone()
  ground.map = groundShade(shadows)
  add(land, ground)
  add(solid, matte)
  add(lights, lit)
  if (glass) add(walls, glass.building)
  function illuminate(night: number) {
    matte.color.lerpColors(white, blue, night)
    ground.color.copy(matte.color)
    if (glass) glass.night.value = night
  }
  return {
    water,
    illuminate,
    update: (_x: number, _z: number) => {},
    retire: () => glass?.dispose(),
  }
}

export async function createStage(place: Place, type: Aircraft, plane: T.Group, ping: () => void) {
  const scene = new T.Scene()
  const reflection = new T.Scene()
  const game = new Flight(!!place.build, type)
  const world = new CollisionWorld(plane)
  const scenery = place.build
    ? landscape(place, scene, reflection, world)
    : await city(scene, reflection, game, world)
  if (!place.build) addBoats(scene)
  const water: Water | undefined = 'water' in scenery ? scenery.water : undefined
  const hoops = new T.Group()
  scene.add(hoops)
  const gates = rings(hoops, game, world.terrain, ping, place)
  const startPosition = new T.Vector3(game.x, game.y, game.z)
  function reset(next = game.aircraft) {
    Object.assign(game, new Flight(!!place.build, next))
    gates.reset()
    hoops.visible = false
  }
  function setPlane(next: Aircraft, model: T.Group) {
    world.setPlane(model)
    reset(next)
  }
  function dispose() {
    scenery.retire()
    scene.removeFromParent()
    release(scene)
    // Reflected landmarks share their buffers and materials with the main view.
    if (!place.build) release(reflection)
    else reflection.clear()
  }
  hoops.visible = false
  return {
    place,
    scene,
    game,
    reflection,
    water,
    gates,
    hoops,
    startPosition,
    setPlane,
    reset,
    dispose,
    illuminate: scenery.illuminate,
    contact: world.contact,
    update: scenery.update,
  }
}
