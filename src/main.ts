import './style.css'
import { rings } from './rings'
import { addBoats } from './boats'
import { city } from './city'
import * as T from 'three/webgpu'
import { Flight } from './flight'
import { makePlane } from './plane'
import { atmosphere, lens, loadingSky } from './atmosphere'
import { controls, fullscreen, sound } from './input'

const fly = document.querySelector<HTMLButtonElement>('#fly')!
const canvas = document.querySelector<HTMLCanvasElement>('#world')!
const speed = document.querySelector<HTMLElement>('#speed')!
const notice = document.querySelector<HTMLElement>('#notice')!
const mix = T.MathUtils.lerp

async function start() {
  document.body.style.background = loadingSky()
  fullscreen()
  const renderer = new T.WebGPURenderer({
    canvas,
    alpha: false,
    antialias: false,
    powerPreference: 'high-performance',
  })
  await renderer.init()
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(48, 1, 0.85, 26000)
  const reflection = new T.Scene()
  const mirror = new T.RenderTarget(512, 320)
  const sky = atmosphere(scene, mirror.texture)
  const plane = makePlane()
  scene.add(plane.model)
  const game = new Flight()
  const read = controls(),
    fx = sound()
  const { terrain, update, contact, illuminate } = await city(scene, reflection, game, plane.model)
  addBoats(scene)
  const gates = rings(scene, game, terrain, fx.ping)
  const pipeline = lens(renderer, scene, camera)
  let portrait = false
  let quality = 1
  let measuredFrames = 0,
    measuredTime = 0
  function resize() {
    camera.aspect = innerWidth / innerHeight
    portrait = camera.aspect <= 1
    renderer.setPixelRatio(
      Math.min(devicePixelRatio, 2, Math.sqrt(2200000 / (innerWidth * innerHeight))) * quality,
    )
    renderer.setSize(innerWidth, innerHeight, false)
  }
  resize()
  addEventListener('resize', resize)
  const startPosition = new T.Vector3(game.x, game.y, game.z)

  let time = 0,
    elapsed = 0,
    playing = false
  fly.onclick = () => {
    if (playing) return
    playing = true
    document.body.classList.add('playing')
    fly.disabled = true
    fx.start()
  }
  addEventListener('keydown', (e) => {
    if (e.code === 'Enter' && document.activeElement === document.body) fly.click()
  })

  const orbit = new T.Euler(0, 0, 0, 'YXZ')
  const destination = new T.Vector3()
  const showroom = new T.Vector3()
  let then = performance.now()
  function frame() {
    const now = performance.now(),
      dt = Math.min(0.08, (now - then) * 0.001)
    then = now
    time += dt
    // Reconsider the pixel budget only after sustained slow frames. Ignore
    // shader warm-up, tab switches and individual tile uploads.
    if (time > 2 && !document.hidden && quality > 0.66) {
      measuredFrames++
      measuredTime += dt
      if (measuredFrames >= 120) {
        if (measuredTime / measuredFrames > 0.021) {
          quality *= 0.8
          resize()
        }
        measuredFrames = measuredTime = 0
      }
    }
    if (playing) {
      elapsed += dt
      const input = read()
      const steps = Math.ceil(dt * 120)
      for (let i = 0; i < steps; i++) {
        plane.update(dt / steps, time, game.boost)
        game.step(dt / steps, input, contact)
      }
      speed.textContent = Math.round(game.speed * 2.237).toString()
      notice.textContent = game.returning ? 'Turning back' : game.recovery > 0 ? 'Back in the air!' : ''
      gates(elapsed)
      fx.update(game.boost, game.pitch, time)
    }
    const { x, y, z, yaw, pitch, roll, cameraYaw, cameraPitch, boost } = game
    update(x, z)
    const t = T.MathUtils.smootherstep(elapsed, 0, 1.26)
    const sway = Math.sin(time * 1.4)
    const aspect = camera.aspect
    const heading = portrait ? -0.414 : -0.565
    const initialFov = portrait ? 62 : Math.min(58, Math.max(26, 77 / aspect))
    const flightFov = 58 + Math.max(0, 1 - aspect) * 29 + boost * 13
    camera.fov = mix(initialFov, flightFov, t)
    camera.updateProjectionMatrix()
    const vf = 2 * Math.tan(T.MathUtils.degToRad(initialFov / 2))
    const range = 10 / ((portrait ? Math.min(0.78, 0.44 / aspect) : 0.398) * vf * aspect)
    const aim = portrait ? -0.145 : -0.038
    const offsetX = portrait ? 0 : 0.206
    showroom.set(offsetX * range * vf * aspect, (portrait ? -0.124 : 0.005) * range * vf, -range)
    showroom.applyEuler(orbit.set(aim, -heading, 0)).add(startPosition)
    destination.set(x, y, z)
    plane.model.position.copy(showroom).lerp(destination, t)
    plane.model.position.y += 0.118 * sway * (1 - t)
    plane.model.rotation.set(
      mix(0.238 + 0.021 * sway, pitch, t),
      -mix(heading + (portrait ? 1.02 : 1.256), yaw, t),
      mix(-0.405 + 0.046 * Math.cos(time * 1.27), roll, t),
      'YXZ',
    )
    if (!playing) plane.update(dt, time, boost)
    const distance = 27 * Math.max(1, 0.74 / aspect)
    const cameraTilt = cameraPitch * 0.84
    camera.position
      .set(0, distance * 0.266, distance)
      .applyEuler(orbit.set(cameraTilt, -cameraYaw, 0))
      .add(destination)
    camera.position.lerp(startPosition, 1 - t)
    camera.rotation.set(mix(aim, cameraTilt - 0.11, t), -mix(heading, cameraYaw, t), roll * 0.1 * t, 'YXZ')
    // On pull-up, keep the camera above the ground and the tail in frame.
    if (t === 1 && camera.position.y < 5) {
      camera.position.y = 5
      const behind = Math.hypot(camera.position.x - x, camera.position.z - z)
      camera.rotation.x = Math.atan2(y - 5, behind) + 0.15
    }
    illuminate(sky(camera))
    renderer.setRenderTarget(mirror)
    renderer.setClearColor(0, 0)
    renderer.render(reflection, camera)
    renderer.setRenderTarget(null)
    pipeline.render()
  }
  frame()
  await renderer.setAnimationLoop(frame)
  fly.querySelector('span')!.textContent = 'Fly'
  document.body.classList.add('ready')
  fly.disabled = false
}
start().catch((error) => {
  console.error(error)
  fly.style.fontSize = '.135em'
  fly.textContent = 'Reload to retry'
  fly.disabled = false
  fly.onclick = () => location.reload()
})
