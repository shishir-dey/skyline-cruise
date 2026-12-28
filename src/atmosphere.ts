import * as T from 'three/webgpu'
import {
  cameraPosition,
  color,
  dot,
  float,
  mix,
  normalize,
  pass,
  positionWorld,
  screenUV,
  smoothstep,
  texture,
  time,
  vec2,
  vec3,
  vec4,
} from 'three/tsl'
import { paint, random } from './utils'

const sunAngle = -0.145
const sunX = Math.sin(sunAngle),
  sunZ = -Math.cos(sunAngle)

function panorama() {
  const rand = random(701)
  return paint(4096, 1024, (c) => {
    const sky = c.createLinearGradient(0, 0, 0, 960)
    for (const [pos, col] of [
      [0, '#247fd3'],
      [0.5, '#4bb9f0'],
      [0.76, '#79d6fa'],
      [0.844, '#ffdfad'],
      [0.91, '#ffb578'],
      [0.985, '#ffe5ba'],
      [1, '#fff0da'],
    ] as const)
      sky.addColorStop(pos, col)
    c.fillStyle = sky
    c.fillRect(0, 0, 4096, 1024)
    const x = 2048 + sunAngle * 652,
      y = 930 - 138
    const glow = c.createRadialGradient(x, y, 0, x, y, 329)
    glow.addColorStop(0, '#fffad2')
    glow.addColorStop(0.16, '#ffea9bd9')
    glow.addColorStop(0.42, '#ffd89d7d')
    glow.addColorStop(1, '#ffe7b600')
    c.fillStyle = glow
    c.fillRect(x - 340, y - 340, 680, 680)
    c.save()
    c.fillStyle = '#ffffe8'
    c.shadowColor = '#fffdda'
    c.shadowBlur = 18
    c.beginPath()
    c.arc(x, y, 36, 0, Math.PI * 2)
    c.fill()
    c.restore()

    // Draw scalloped, sunlit cumulus on the cylindrical horizon.
    function cloud(x: number, y: number, scale: number, alpha: number) {
      c.save()
      c.translate(x, y)
      c.scale(scale, scale)
      c.globalAlpha = alpha
      const lumps = []
      for (let i = 0; i < 12; i++) {
        const d = (i - 5.5) / 5.5
        const r = 7 + (1 - Math.abs(d)) * (14 + rand() * 27)
        lumps.push([d * 88, -r * (0.27 + rand() * 0.48), r * (1 + rand() * 0.72), r])
      }
      const path = new Path2D()
      for (const [a, b, w, h] of lumps) {
        path.moveTo(a + w, b)
        path.ellipse(a, b, w, h, 0, 0, Math.PI * 2)
      }
      path.ellipse(0, -5, 111, 9, 0, 0, Math.PI * 2)
      const fill = c.createLinearGradient(0, -60, 0, 10)
      fill.addColorStop(0, '#ffffee')
      fill.addColorStop(0.49, '#fff2cf')
      fill.addColorStop(0.87, '#ffd2b4')
      fill.addColorStop(1, '#fcc6af')
      c.fillStyle = fill
      c.fill(path)
      c.clip(path)
      c.translate(6, 5)
      c.fillStyle = '#ffab9559'
      c.fill(path)
      c.restore()
    }
    for (let i = 0; i < 98; i++) cloud(rand() * 4096, 940 - rand() * 65, 0.15 + rand() * 0.72, 0.56)
    for (let i = 0; i < 26; i++) {
      const sx = rand() * 4096
      if (sx < 1100 || sx > 2200) cloud(sx, 674 + rand() * 189, 0.38 + rand() * 1.4, 0.85)
    }
    cloud(1140, 803, 1.38, 0.88)
    cloud(1314, 836, 0.54, 0.9)
    cloud(1550, 862, 0.53, 0.79)
    cloud(1630, 777, 0.67, 0.91)
    cloud(2048, 807, 0.92, 0.89)
    cloud(2140, 704, 1.54, 0.96)
    for (let i = 0; i < 150; i++) {
      const sx = rand() * 4096,
        sy = 585 + rand() * 316
      c.fillStyle = 'rgba(255,250,215,' + (0.13 + rand() * 0.24) + ')'
      c.beginPath()
      c.ellipse(sx, sy, rand() * 54 + 7, 0.4 + rand() * 2.3, -0.035, 0, Math.PI * 2)
      c.fill()
    }
  })
}

function ocean(skyline: T.Texture) {
  const randomFloat = random(37)
  const waves = paint(512, 512, (c) => {
    const pixels = c.createImageData(512, 512)
    for (let i = 0; i < pixels.data.length; i += 4) {
      pixels.data[i] = randomFloat() * 255
      pixels.data[i + 1] = randomFloat() * 255
      pixels.data[i + 2] = randomFloat() * 255
      pixels.data[i + 3] = 255
    }
    c.putImageData(pixels, 0, 0)
  })
  waves.colorSpace = T.NoColorSpace
  waves.wrapS = waves.wrapT = T.RepeatWrapping
  waves.anisotropy = 4
  const material = new T.MeshBasicNodeMaterial()
  const view = normalize(positionWorld.sub(cameraPosition))
  const st = positionWorld.xz
  const n = texture(waves, st.mul(vec2(0.000095, 0.00041)).add(vec2(time.mul(0.00048), time.mul(0.0012))))
  const small = texture(waves, st.mul(vec2(0.00029, 0.0015)).sub(vec2(time.mul(0.001), time.mul(0.0027))))
  const ripple = n.r.mul(0.56).add(small.g.mul(0.44)).sub(0.5)
  const normal = normalize(vec3(n.g.sub(0.5).mul(0.16), 1, ripple.mul(0.33)))
  const reflected = view.sub(normal.mul(dot(view, normal).mul(2)))
  const haze = smoothstep(0.04, 0.6, reflected.y)
  const teal = mix(color('#5acedb'), color('#0074a5'), haze)
  const water = teal.mul(ripple.mul(0.52).add(0.96))
  const sunDist = dot(reflected, normalize(vec3(sunX, 0.21, sunZ))).max(0)
  const shine = sunDist.pow(25).mul(0.36).add(sunDist.pow(320).mul(0.74))
  const sparkle = smoothstep(0.37, 0.45, ripple).mul(0.73).add(sunDist.pow(1600).mul(1.2))
  // Sample the reflected skyline with small wave displacements. The mask
  // is drawn below sea level, so perspective also holds while banking.
  const wobble = vec2(ripple.mul(0.024), small.r.sub(0.5).mul(0.058))
  const reflectedCity = texture(skyline, screenUV.add(wobble))
  const surface = mix(
    water,
    reflectedCity.rgb.mul(vec3(0.32, 0.64, 0.78)),
    reflectedCity.a.mul(0.46).mul(float(1).sub(haze.mul(0.7))),
  )
  material.colorNode = surface.add(vec3(1, 0.58, 0.19).mul(shine)).add(vec3(1, 0.94, 0.7).mul(sparkle))
  const mesh = new T.Mesh(new T.PlaneGeometry(53000, 53000), material)
  mesh.rotation.x = -Math.PI / 2
  return mesh
}

export function atmosphere(scene: T.Scene, reflectedCity: T.Texture) {
  scene.background = new T.Color('#247fd3')
  scene.fog = new T.FogExp2('#ffdfc0', 0.000233)
  const map = panorama()
  const cylinder = new T.CylinderGeometry(11500, 11500, (11500 * 1024) / 652, 160, 1, true)
  const uv = cylinder.getAttribute('uv')
  for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i))
  const sky = new T.Mesh(
    cylinder,
    new T.MeshBasicMaterial({
      map,
      fog: false,
      depthWrite: false,
      side: T.BackSide,
    }),
  )
  sky.renderOrder = -10
  sky.frustumCulled = false
  const light = new T.DirectionalLight('#fff2d4', 2.1)
  light.position.set(0.65, 0.97, -0.26)
  scene.add(sky, ocean(reflectedCity), light, new T.HemisphereLight('#fff7f2', '#efb390', 1.44))
  // A bright horizon and two softboxes give curved paint and glass moving highlights.
  const env = paint(512, 256, (c) => {
    const gradient = c.createLinearGradient(0, 0, 0, 256)
    gradient.addColorStop(0, '#83b8eb')
    gradient.addColorStop(0.45, '#d9efff')
    gradient.addColorStop(0.5, '#ffdaa3')
    gradient.addColorStop(0.53, '#345581')
    gradient.addColorStop(1, '#6886a5')
    c.fillStyle = gradient
    c.fillRect(0, 0, 512, 256)
    c.fillStyle = 'white'
    c.fillRect(36, 47, 98, 32)
    c.fillRect(273, 70, 122, 18)
  })
  env.mapping = T.EquirectangularReflectionMapping
  scene.environment = env
  scene.environmentIntensity = 0.52
  return (camera: T.Camera) => {
    sky.position.copy(camera.position)
    sky.position.y += (11500 * (930 - 512)) / 652
  }
}

// A single extra pass shares five samples between the lens blur and highlight glow.
export function lens(renderer: T.WebGPURenderer, scene: T.Scene, camera: T.Camera) {
  const pipeline = new T.RenderPipeline(renderer)
  const source = pass(scene, camera, { samples: 4 }).getTextureNode()
  const blur = smoothstep(0.27, 0.52, screenUV.y.sub(0.48).abs()).mul(0.0022)
  const texel = vec2(blur.mul(0.75).add(0.00052), blur.add(0.00072))
  const sample = (x: number, y: number) => source.sample(screenUV.add(texel.mul(vec2(x, y)))).rgb
  const near = sample(1, 1).add(sample(-1, -1)).add(sample(-1, 1)).add(sample(1, -1)).mul(0.25)
  const col = mix(source.rgb, near, smoothstep(0.26, 0.52, screenUV.y.sub(0.48).abs()).mul(0.79))
  const bloom = near.sub(float(0.78)).max(0).mul(0.19)
  pipeline.outputNode = vec4(col.add(bloom), 1)
  return pipeline
}
