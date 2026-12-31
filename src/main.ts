import './style.css'
import { setupMenu } from './menu'
import { daylight, localTime } from './daylight'
import { places } from './destinations/catalogue'
import { createStage } from './destinations/stage'
import * as T from 'three/webgpu'
import { makePlane } from './plane'
import { makePaperPlane } from './paper'
import { makeJet } from './jet'
import { aircraft } from './flight'
import { atmosphere, lens, loadingSky } from './atmosphere'
import { controls, fullscreen, sound } from './input'
import { weatherFeed, type Weather } from './weather'
import { precipitation } from './precipitation'

const fly = document.querySelector<HTMLButtonElement>('#fly')!
const canvas = document.querySelector<HTMLCanvasElement>('#world')!
const speed = document.querySelector<HTMLElement>('#speed')!
const notice = document.querySelector<HTMLElement>('#notice')!
const localClock = document.querySelector<HTMLTimeElement>('#local-time')!
const locationName = document.querySelector<HTMLElement>('#time-place')!
const mix = T.MathUtils.lerp

// Frame each silhouette without scaling its geometry or collision surfaces.
const framing = {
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

function weatherDisplay() {
  const link = document.querySelector<HTMLAnchorElement>('#weather')!
  const credit = document.querySelector<HTMLElement>('#weather-credit')!
  const body = document.querySelector<SVGUseElement>('#weather-body')!
  const icon = document.querySelector<SVGUseElement>('#weather-condition')!
  const temperature = document.querySelector<HTMLElement>('#temperature')!
  const label = document.querySelector<HTMLElement>('#weather-label')!
  return (weather: Weather | null | undefined, night: boolean) => {
    credit.hidden = !weather
    if (weather) {
      const { kind } = weather
      const showBody = kind === 'clear' || kind === 'mainly-clear' || kind === 'partly-cloudy'
      body.setAttribute('href', showBody ? (night ? '#moon' : '#sun') : '')
      body.setAttribute('transform', kind === 'partly-cloudy' ? 'scale(.72)' : '')
      icon.setAttribute('href', kind === 'clear' ? '' : '#' + kind)
      temperature.textContent = weather.temperature + '°C'
      label.textContent = weather.label
      link.title = weather.label + ', ' + temperature.textContent + ' · Weather by Open-Meteo'
    } else {
      temperature.textContent = ''
      label.textContent = weather === null ? 'Weather unavailable' : 'Weather…'
      link.title = label.textContent
    }
    link.classList.toggle('available', !!weather)
    link.setAttribute('aria-label', link.title)
  }
}

async function start() {
  document.body.style.background = loadingSky(daylight(places[0], Date.now()))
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
  const mirror = new T.RenderTarget(512, 320)
  const sky = atmosphere(scene, mirror.texture)
  const particles = precipitation(scene)
  const readWeather = weatherFeed()
  const showWeather = weatherDisplay()
  let previousWeather: Weather | undefined | null
  let previousNight: boolean | undefined
  const fleet = { toy: makePlane(), paper: makePaperPlane(), jet: makeJet() }
  let plane = fleet.toy
  scene.add(plane.model)
  const { read, clear } = controls()
  const fx = sound()
  let stage = await createStage(places[0], 'toy', plane.model, fx.ping)
  let lastSecond = -1
  function attach() {
    locationName.textContent = stage.place.title
    lastSecond = -1
    scene.add(stage.scene)
    sky.setWater(stage.water, stage.reflection)
    stage.reflection.fog = scene.fog
    stage.reset()
  }
  attach()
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
  let time = 0,
    elapsed = 0,
    playing = false
  const orbit = new T.Euler(0, 0, 0, 'YXZ')
  const destination = new T.Vector3()
  const showroom = new T.Vector3()
  let then = performance.now()
  function frame() {
    const { game, gates, contact, update, illuminate, reflection, startPosition, place } = stage
    const view = framing[game.aircraft]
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
      // Keep collision samples less than a metre apart at jet boost speed.
      const steps = Math.ceil(dt * (game.aircraft === 'jet' ? 210 : 120))
      for (let i = 0; i < steps; i++) {
        plane.update(dt / steps, time, game.boost)
        game.step(dt / steps, input, contact)
      }
      speed.textContent = Math.round(game.speed * 2.237).toString()
      const atLimit = game.aircraft === 'paper' && input.climb > 0 && game.y >= aircraft.paper.ceiling - 1
      notice.textContent = game.returning
        ? 'Turning back'
        : game.recovery > 0
          ? 'Back in the air!'
          : atLimit
            ? `Paper plane ceiling · ${aircraft.paper.ceiling} m`
            : ''
      gates.update(elapsed)
      fx.update(game.boost, game.pitch, time)
    }
    const { x, y, z, yaw, pitch, roll, cameraYaw, cameraPitch, boost } = game
    update(x, z)
    const t = T.MathUtils.smootherstep(elapsed, 0, 1.26)
    const sway = Math.sin(time * 1.4)
    const aspect = camera.aspect
    const heading = place.build ? (place.heading ?? 0) : portrait ? -0.414 : -0.565
    const initialFov = portrait ? 62 : Math.min(58, Math.max(26, 77 / aspect))
    const flightFov = 58 + Math.max(0, 1 - aspect) * 29 + boost * 13
    camera.fov = mix(initialFov, flightFov, t)
    camera.updateProjectionMatrix()
    const vf = 2 * Math.tan(T.MathUtils.degToRad(initialFov / 2))
    const span = portrait ? Math.min(0.78, 0.335 / aspect) : Math.min(0.398, 0.74 / aspect)
    const range = view.width / (span * vf * aspect)
    const aim = portrait ? -0.145 : -0.038
    // The dart's swept wings carry most of its visual weight behind the pivot.
    const paper = game.aircraft === 'paper'
    const offsetX = (portrait ? 0 : 0.206) + (paper ? 0.065 : 0)
    const offsetY = (portrait ? -0.085 : 0.065) + (paper ? 0.023 : 0)
    showroom.set(offsetX * range * vf * aspect, offsetY * range * vf, -range)
    showroom.applyEuler(orbit.set(aim, -heading, 0)).add(startPosition)
    destination.set(x, y, z)
    plane.model.position.copy(showroom).lerp(destination, t)
    plane.model.position.y += 0.118 * sway * (1 - t)
    plane.model.rotation.set(
      mix(view.pitch + 0.021 * sway, pitch, t),
      -mix(heading + (portrait ? view.portraitAngle : view.angle), yaw, t),
      mix(view.bank + 0.046 * Math.cos(time * 1.27), roll, t),
      'YXZ',
    )
    if (!playing) plane.update(dt, time, boost)
    const distance = view.distance * Math.max(1, 0.74 / aspect)
    const cameraTilt = cameraPitch * 0.84
    camera.position
      .set(0, distance * view.rise, distance)
      .applyEuler(orbit.set(cameraTilt, -cameraYaw, 0))
      .add(destination)
    camera.position.lerp(startPosition, 1 - t)
    camera.rotation.set(
      mix(aim, cameraTilt - (view.rise - 0.156), t),
      -mix(heading, cameraYaw, t),
      roll * 0.1 * t,
      'YXZ',
    )
    // On pull-up, keep the camera above the ground and the tail in frame.
    if (t === 1 && camera.position.y < 5) {
      camera.position.y = 5
      const behind = Math.hypot(camera.position.x - x, camera.position.z - z)
      camera.rotation.x = Math.atan2(y - 5, behind) + 0.15
    }
    // Both displays use one real instant, independent of elapsed flight time.
    // Refresh on a place change and on the first frame after a suspended tab.
    const instant = Date.now()
    const second = Math.floor(instant / 1000)
    const weather = readWeather(place, instant)
    if (second !== lastSecond || weather !== previousWeather) {
      const sun = daylight(place, instant)
      const night = sun.elevation < -0.833
      sky.update(sun, weather ?? null)
      if (weather !== previousWeather || night !== previousNight) showWeather(weather, night)
      previousWeather = weather
      previousNight = night
      const label = localTime(place, instant)
      if (localClock.textContent !== label) {
        localClock.textContent = label
        localClock.dateTime = new Date(instant).toISOString()
      }
      lastSecond = second
    }
    particles(camera, dt, weather ?? null)
    illuminate(sky.sync(camera))
    renderer.setRenderTarget(mirror)
    renderer.setClearColor(0, 0)
    renderer.render(reflection, camera)
    renderer.setRenderTarget(null)
    pipeline.render()
  }
  frame()
  await renderer.setAnimationLoop(frame)
  setupMenu(
    async (place) => {
      const next = await createStage(place, stage.game.aircraft, plane.model, fx.ping)
      stage.dispose()
      stage = next
      attach()
      time = elapsed = measuredFrames = measuredTime = 0
      quality = 1
      resize()
      frame()
    },
    (type) => {
      const next = fleet[type]
      stage.setPlane(type, next.model)
      plane.model.removeFromParent()
      plane = next
      scene.add(plane.model)
      frame()
    },
    () => {
      clear()
      elapsed = 0
      then = performance.now()
      playing = true
      stage.hoops.visible = true
      fx.start(stage.game.aircraft)
    },
    () => {
      playing = false
      elapsed = 0
      clear()
      fx.stop()
      stage.reset()
      notice.textContent = ''
    },
  )
}
start().catch((error) => {
  console.error(error)
  fly.style.fontSize = '.135em'
  fly.textContent = 'Reload to retry'
  fly.disabled = false
  fly.onclick = () => location.reload()
})
