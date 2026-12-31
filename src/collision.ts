import * as T from 'three/webgpu'
import { ExtendedTriangle, MeshBVH } from 'three-mesh-bvh'
import type { Pose } from './flight.ts'

// All scenery here is static and in world coordinates. The plane stays in
// model space, so its trees only need building once, even while banking.
export class CollisionWorld {
  private surfaces = new Map<T.BufferGeometry, MeshBVH>()
  private parts: { mesh: T.Mesh; tree: MeshBVH; inverse: T.Matrix4 }[] = []
  private rotation = new T.Euler(0, 0, 0, 'YXZ')
  private pose = new T.Matrix4()
  private bounds = new T.Box3()
  private partBox = new T.Box3()
  private localFace = new ExtendedTriangle()
  private ceiling = new T.Box3()

  constructor(plane: T.Group) {
    this.setPlane(plane)
  }

  setPlane(plane: T.Group) {
    // Only the direct meshes are physical. Prop wash and jet exhaust are
    // nested effects. Swapping aircraft leaves loaded scenery intact.
    this.parts = plane.children
      .filter((part): part is T.Mesh => part instanceof T.Mesh)
      .map((mesh) => ({
        mesh,
        tree: new MeshBVH(mesh.geometry, { indirect: true }),
        inverse: new T.Matrix4(),
      }))
  }

  add(geometry: T.BufferGeometry) {
    if (geometry.getAttribute('position').count === 0) return
    this.surfaces.set(geometry, new MeshBVH(geometry, { indirect: true }))
  }

  remove(geometry: T.BufferGeometry) {
    this.surfaces.delete(geometry)
  }

  // This altitude query is only for placing rings and finding a clear
  // recovery altitude after impact. It never decides whether a hit occurred.
  private heightIn(tree: MeshBVH, box: T.Box3) {
    box.max.y = tree.geometry.boundingBox!.max.y
    if (!tree.geometry.boundingBox!.intersectsBox(box)) return 0
    let top = 0
    tree.shapecast({
      intersectsBounds: (b) => b.max.y > top && b.intersectsBox(box),
      intersectsTriangle: (face) => {
        if (box.intersectsTriangle(face)) top = Math.max(top, face.a.y, face.b.y, face.c.y)
      },
    })
    return top
  }

  terrain = (x: number, z: number, radius: number) => {
    this.ceiling.min.set(x - radius, 0, z - radius)
    this.ceiling.max.set(x + radius, 0, z + radius)
    let top = 0
    for (const tree of this.surfaces.values()) top = Math.max(top, this.heightIn(tree, this.ceiling))
    return top
  }

  private airframeTest = {
    intersectsBounds: (box: T.Box3) => box.intersectsTriangle(this.localFace),
    intersectsTriangle: (triangle: ExtendedTriangle) => triangle.intersectsTriangle(this.localFace),
  }

  private surfaceTest = {
    intersectsBounds: (box: T.Box3) => box.intersectsBox(this.bounds),
    intersectsTriangle: (face: ExtendedTriangle) => {
      if (!this.bounds.intersectsTriangle(face)) return false
      for (const part of this.parts) {
        // Reject empty corners of both boxes. Require actual triangle contact
        // between the rotated aircraft and this particular wall or roof.
        const local = this.localFace.copy(face)
        local.a.applyMatrix4(part.inverse)
        local.b.applyMatrix4(part.inverse)
        local.c.applyMatrix4(part.inverse)
        local.needsUpdate = true
        if (part.tree.shapecast(this.airframeTest)) return true
      }
      return false
    },
  }

  contact = ({ x, y, z, pitch, yaw, roll }: Pose): number | null => {
    this.pose.makeRotationFromEuler(this.rotation.set(pitch, -yaw, roll)).setPosition(x, y, z)
    this.bounds.makeEmpty()
    for (const { mesh, inverse } of this.parts) {
      mesh.updateMatrix()
      inverse.multiplyMatrices(this.pose, mesh.matrix)
      this.partBox.copy(mesh.geometry.boundingBox!).applyMatrix4(inverse)
      this.bounds.union(this.partBox)
      if (this.partBox.min.y <= 0) {
        // The lowest corner of the rotated box can dip underwater while
        // every vertex stays dry. Test the mesh before inverting its pose.
        const m = inverse.elements
        const p = mesh.geometry.getAttribute('position')
        for (let i = 0; i < p.count; i++) {
          if (p.getX(i) * m[1] + p.getY(i) * m[5] + p.getZ(i) * m[9] + m[13] <= 0) return 0
        }
      }
      inverse.invert()
    }
    for (const [geometry, tree] of this.surfaces) {
      if (!geometry.boundingBox!.intersectsBox(this.bounds) || !tree.shapecast(this.surfaceTest)) continue
      this.ceiling.copy(this.bounds)
      return this.heightIn(tree, this.ceiling)
    }
    return null
  }
}
