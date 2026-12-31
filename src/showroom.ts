import * as T from 'three/webgpu'
import { makePlane } from './plane'
import { makePaperPlane, paperScale } from './paper'
import { makeJet } from './jet'
import { order, slot } from './carousel'
import type { Aircraft } from './flight'

// Move the models closer to the camera for the selected slot. Keep the same
// physical dimensions and materials for the transition into flight.
export const framing = {
  toy: {
    width: 10,
    pitch: 0.238,
    bank: -0.405,
    angle: 1.256,
    portraitAngle: 1.02,
    distance: 27,
    rise: 0.266,
  },
  paper: { width: 9.6, pitch: 0.28, bank: -0.62, angle: 0.93, portraitAngle: 0.93, distance: 24, rise: 0.36 },
  jet: { width: 12.65, pitch: 0.2, bank: -0.46, angle: 1.86, portraitAngle: 1.61, distance: 29, rise: 0.33 },
}

function preview(type: Aircraft) {
  const build = { toy: makePlane, paper: makePaperPlane, jet: makeJet }
  const plane = build[type]()
  const parts: { mesh: T.Mesh; original: T.Material; faded: T.Material }[] = []
  plane.model.traverse((mesh) => {
    if (!(mesh instanceof T.Mesh)) return
    const original = mesh.material
    const faded = original.clone()
    faded.transparent = true
    faded.forceSinglePass = true
    parts.push({ mesh, original, faded })
  })
  function opacity(alpha: number) {
    for (const { mesh, original, faded } of parts) {
      faded.opacity = original.opacity * alpha
      mesh.material = alpha === 1 ? original : faded
    }
  }
  return { ...plane, opacity, type }
}

export function showroom(scene: T.Scene) {
  const fleet = order.map(preview)
  for (const { model } of fleet) scene.add(model)
  const orbit = new T.Euler(0, 0, 0, 'YXZ')
  function display(
    position: number,
    time: number,
    dt: number,
    aspect: number,
    vf: number,
    heading: number,
    aim: number,
    origin: T.Vector3,
  ) {
    const portrait = aspect <= 1
    const span = portrait ? Math.min(0.564, 0.28 / aspect) : Math.min(0.337, 0.59 / aspect)
    orbit.set(aim, -heading, 0)
    for (const [index, plane] of fleet.entries()) {
      const distance = slot(index, position)
      const side = T.MathUtils.smoothstep(Math.abs(distance), 0, 1)
      const fade = 1 - T.MathUtils.smoothstep(Math.abs(distance), 1, 1.43)
      const { model, type } = plane
      model.visible = fade > 0
      if (!model.visible) continue
      const view = framing[type]
      const foldOffset = type === 'paper' ? paperScale : 0
      const size = span * (1 - (portrait ? 0.53 : 0.59) * side)
      const range = view.width / (size * vf * aspect)
      const x = (portrait ? 0 : 0.206) + (portrait ? 0.318 : 0.177) * distance + 0.126 * size * foldOffset
      const y = (portrait ? -0.122 : 0.025) + (portrait ? 0.128 : 0.187) * side + 0.02 * foldOffset
      const wave = time + index * 0.8
      model.position
        .set(x * range * vf * aspect, y * range * vf, -range)
        .applyEuler(orbit)
        .add(origin)
      model.position.y += 0.118 * Math.sin(wave * 1.4)
      model.rotation.set(
        view.pitch + 0.021 * Math.sin(wave * 1.4) - side * 0.14,
        -heading - (portrait ? view.portraitAngle : view.angle),
        view.bank + 0.046 * Math.cos(wave * 1.27),
        'YXZ',
      )
      plane.opacity(1)
      plane.update(dt, time, 0)
      if (side > 0) plane.opacity((1 - side * (portrait ? 0.5 : 0.61)) * fade)
    }
  }
  function takeOff(type: Aircraft) {
    for (const plane of fleet) {
      plane.model.visible = plane.type === type
      plane.opacity(1)
    }
  }
  return { get: (type: Aircraft) => fleet[order.indexOf(type)], display, takeOff }
}
