export type Controls = { turn: number; climb: number; boost: boolean }
export type Terrain = (x: number, z: number, radius: number) => number

export type Pose = { x: number; y: number; z: number; pitch: number; yaw: number; roll: number }
export type Contact = (pose: Pose) => number | null

// Speeds are in metres per second, altitude is in metres, angles in radians.
export const aircraft = {
  toy: {
    name: 'Toy Plane',
    cruise: 58,
    topSpeed: 107,
    ceiling: 690,
    acceleration: 3.5,
    turn: 1.03,
    bank: 0.96,
    pitch: 0.62,
    response: 1,
  },
  paper: {
    name: 'Paper Plane',
    cruise: 32,
    topSpeed: 50,
    ceiling: 260,
    acceleration: 2.4,
    turn: 1.15,
    bank: 0.72,
    pitch: 0.43,
    response: 0.8,
  },
  jet: {
    name: 'Fighter Jet',
    cruise: 92,
    topSpeed: 184,
    ceiling: 900,
    acceleration: 3.9,
    turn: 1.34,
    bank: 1.18,
    pitch: 0.8,
    response: 1.32,
  },
}
export type Aircraft = keyof typeof aircraft

export const ease = (value: number, goal: number, rate: number, dt: number) =>
  value + (goal - value) * (1 - Math.exp(-rate * dt))
const clamp = (v: number, lo = -1, hi = 1) => Math.min(hi, Math.max(lo, v))

export class Flight {
  x = 1130
  z = 6440
  y = 216
  yaw = -0.69
  pitch = 0
  roll = 0
  cameraYaw = this.yaw
  cameraPitch = 0
  boost = 0
  aircraft: Aircraft
  speed: number
  recovery = 0
  returning = false
  private steering = 0
  private lift = 0
  private escape = 0
  private returnTime = 0

  private north = -15450
  private south = 8750

  constructor(tour = false, type: Aircraft = 'toy') {
    this.aircraft = type
    this.speed = aircraft[type].cruise
    if (tour) {
      this.x = 0
      this.y = 150
      this.z = 1950
      this.cameraYaw = this.yaw = 0
      this.north = -4800
      this.south = 4800
    }
  }

  step(dt: number, input: Controls, contact: Contact) {
    const spec = aircraft[this.aircraft]
    this.boost = ease(this.boost, +input.boost, spec.acceleration, dt)
    this.speed = spec.cruise + (spec.topSpeed - spec.cruise) * this.boost
    this.recovery = Math.max(0, this.recovery - dt)
    // Steer toward the interior until clear of the edge, even with the stick held out.
    const dx = this.x - clamp(this.x, -3600, 3600)
    const dz = this.z - clamp(this.z, this.north, this.south)
    const edge = Math.hypot(dx, dz)
    this.returning = edge > 0
    this.returnTime = edge ? this.returnTime + dt : 0
    const home = Math.atan2(
      clamp(this.x, -3100, 3100) - this.x,
      this.z - clamp(this.z, this.north + 500, this.south - 500),
    )
    const diff = home - this.yaw
    const inward = clamp(Math.atan2(Math.sin(diff), Math.cos(diff)) * 1.65)
    const weight = clamp(Math.max(edge / 105, this.returnTime / 2), 0, 1)
    const turn = input.turn * (1 - weight) + weight * inward
    this.steering = ease(this.steering, turn, 6.8 * spec.response, dt)
    this.yaw += this.steering * (spec.turn - this.boost * 0.17) * dt
    this.roll = ease(this.roll, -this.steering * spec.bank, 6.6 * spec.response, dt)
    this.lift = ease(this.lift, 0, 2.3, dt)
    // A recovery can lift the glider over a tower taller than its ceiling.
    // Ease it down once clear, without forcing it through the rooftop.
    const paper = this.aircraft === 'paper'
    const headroom = (spec.ceiling - this.y) / (paper ? 48 : 70)
    const climb = input.climb * spec.pitch
    const above = paper && headroom < 0
    const target = above ? Math.min(climb, Math.max(-0.32, headroom)) : climb
    this.pitch = ease(this.pitch, target, 5.6 * spec.response, dt)
    if (!above) this.pitch = Math.min(this.pitch, Math.max(0, headroom))
    const advance = this.speed * Math.cos(this.pitch) * dt
    this.x += Math.sin(this.yaw) * advance
    this.z -= Math.cos(this.yaw) * advance
    this.y += (Math.sin(this.pitch) * this.speed + this.lift) * dt
    const roof = contact(this)
    if (roof !== null) {
      if (roof - this.y > 9) {
        // Clear the obstacle and keep flying instead of trapping the nose in a wall.
        this.y = roof + 16
        this.recovery = 0.85
        this.escape = 0.5
      } else this.y = Math.max(this.y + 0.35, roof + 3)
      this.lift = 16
      this.pitch = 0.38
    }
    if (this.escape > 0) {
      this.pitch = Math.max(this.pitch, 0.18)
      this.escape -= dt
    }
    this.cameraYaw = ease(this.cameraYaw, this.yaw, 7.2, dt)
    this.cameraPitch = ease(this.cameraPitch, this.pitch, 6, dt)
  }
}
