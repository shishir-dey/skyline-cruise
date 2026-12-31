import * as T from 'three/webgpu'

export const paperScale = 0.75

// Each half of the page can flex around the same fold from nose to keel.
// Keeping the hinge at the mesh origin lets collisions follow the fold too.
const nose = new T.Vector3(0, 0.29, -4.15)
const keel = new T.Vector3(0, -1.1, 3.04).sub(nose)
const hinge = keel.clone().normalize()

function fold(side: number) {
  const root = new T.Vector3(side * 0.58, -0.04, 2.41).sub(nose)
  const edge = new T.Vector3(side * 3.64, 0.45, 3.49).sub(nose)
  const tip = new T.Vector3(side * 4.02, 0.78, 3.68).sub(nose)
  const wing = (t: number) => root.clone().lerp(edge, t)
  const positions: number[] = []
  const colors: number[] = []
  const origin = new T.Vector3()
  const vertex = (point: T.Vector3, color: T.Color) => {
    positions.push(point.x, point.y, point.z)
    colors.push(color.r, color.g, color.b)
  }

  // Two rays from the nose bound each panel. Tint the creases and give
  // the trailing edge enough thickness to catch light in the chase view.
  function panel(a: T.Vector3, b: T.Vector3, left: string, right = left) {
    const ca = new T.Color(left)
    const cb = new T.Color(right)
    const lowerA = a.clone().setY(a.y - 0.036)
    const lowerB = b.clone().setY(b.y - 0.036)
    vertex(origin, ca.clone().lerp(cb, 0.5))
    vertex(a, ca)
    vertex(b, cb)
    const rim = ca.clone().lerp(cb, 0.5).multiplyScalar(0.54)
    vertex(a, rim)
    vertex(b, rim)
    vertex(lowerA, rim)
    vertex(lowerA, rim)
    vertex(b, rim)
    vertex(lowerB, rim)
    vertex(origin, rim)
    vertex(lowerB, cb)
    vertex(lowerA, ca)
  }

  // Deep V under the dart, a narrow double fold at the wing root, then
  // two ink stripes wrapping the upward-turned tips.
  panel(keel, root, '#204976', '#91b8ee')
  panel(root, wing(0.018), '#fafcff')
  panel(wing(0.018), wing(0.065), '#8eb5de', '#d6eaff')
  panel(wing(0.065), wing(0.27), '#d6eaff', '#f3faff')
  panel(wing(0.27), wing(0.28), '#bccff0')
  panel(wing(0.28), wing(0.78), '#fcfeff', '#f4fbff')
  panel(wing(0.78), wing(0.815), '#29d5db')
  panel(wing(0.815), wing(0.865), '#f4fbff')
  panel(wing(0.865), wing(0.965), '#2264cf')
  panel(wing(0.965), edge, '#f7ffff')
  panel(edge, tip, '#8ce7fc', '#d3f8ff')

  const sheet = new T.BufferGeometry()
  sheet.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  sheet.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  sheet.computeVertexNormals()
  return sheet
}

export function makePaperPlane() {
  const model = new T.Group()
  model.name = 'Paper plane'
  const paper = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, side: T.DoubleSide })
  const wings = [-1, 1].map((side) => {
    const wing = new T.Mesh(fold(side), paper)
    // Collision tests use each wing's local transform, including its pivot.
    wing.position.copy(nose).multiplyScalar(paperScale)
    wing.scale.setScalar(paperScale)
    model.add(wing)
    return wing
  })
  return {
    model,
    update(_dt: number, time: number, boost: number) {
      const flutter = Math.sin(time * 14) * 0.007 + Math.sin(time * 22.7) * 0.004
      const flex = 0.018 * Math.sin(time * 3.6) + flutter * (1 + boost) + boost * 0.036
      wings[0].quaternion.setFromAxisAngle(hinge, -flex)
      wings[1].quaternion.setFromAxisAngle(hinge, flex)
    },
  }
}
