import type { Water } from './destinations/kit'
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
  uniform,
  uv,
  vec2,
  vec3,
  vec4,
} from 'three/tsl'
import { paint, random } from './utils'
import { keyframes, type Phase, type Daylight } from './daylight'
import type { Weather } from './weather'

const sunAngle = -0.145
const sunX = Math.sin(sunAngle),
  sunZ = -Math.cos(sunAngle)

const stops = [0, 0.5, 0.76, 0.844, 0.91, 0.985, 1]

const palettes = {
  night: {
    sky: ['#04091d', '#070f31', '#122555', '#203975', '#3c538a', '#556097', '#6671a5'],
    fog: '#3e5182',
    cloudTop: '#6d87be',
    cloudBase: '#243870',
    halo: '#66bfff',
    shallow: '#214877',
    deep: '#071b3c',
    glint: '#83beff',
    elevation: 0.224,
  },
  predawn: {
    sky: ['#172658', '#344898', '#785abb', '#db82ad', '#ffb693', '#f9d5c0', '#ffdcd8'],
    fog: '#dba2b9',
    cloudTop: '#ffb6c4',
    cloudBase: '#8055a2',
    halo: '#ffbcb7',
    shallow: '#768bcf',
    deep: '#234281',
    glint: '#ffc1c5',
    elevation: 0.08,
  },
  sunrise: {
    sky: ['#3963c5', '#7da0ed', '#b3caff', '#ffb9c3', '#ffad81', '#ffe5ad', '#fff1ce'],
    fog: '#ffd9bd',
    cloudTop: '#fff1db',
    cloudBase: '#fc8a9f',
    halo: '#ffab82',
    shallow: '#7ed3e7',
    deep: '#196aa3',
    glint: '#ff9973',
    elevation: 0.165,
  },
  day: {
    sky: ['#096bdc', '#198ce3', '#47bef7', '#71d4ff', '#a3e5ff', '#d3f2ff', '#daefff'],
    fog: '#bdeaff',
    cloudTop: '#ffffff',
    cloudBase: '#b6dafa',
    halo: '#e3faff',
    shallow: '#51dded',
    deep: '#0078b9',
    glint: '#dbf8ff',
    elevation: 0.294,
  },
  sunset: {
    sky: ['#247fd3', '#4bb9f0', '#79d6fa', '#ffdfad', '#ffb578', '#ffe5ba', '#fff0da'],
    fog: '#ffdfc0',
    cloudTop: '#ffffee',
    cloudBase: '#ffa082',
    halo: '#ffe299',
    shallow: '#5acedb',
    deep: '#0074a5',
    glint: '#ffc176',
    elevation: 0.212,
  },
  dusk: {
    sky: ['#171a4a', '#3b3f8e', '#5855af', '#a658a6', '#fe7a7b', '#ffb275', '#ffd89a'],
    fog: '#d28999',
    cloudTop: '#f698aa',
    cloudBase: '#51417d',
    halo: '#ff9b69',
    shallow: '#6777bc',
    deep: '#142e69',
    glint: '#ff995a',
    elevation: 0.073,
  },
} satisfies Record<
  Phase,
  {
    sky: string[]
    fog: string
    cloudTop: string
    cloudBase: string
    halo: string
    shallow: string
    deep: string
    glint: string
    elevation: number
  }
>

type Palette = (typeof palettes)[Phase]
function currentSky({ index, blend, evening }: Daylight) {
  const a = keyframes[index],
    b = keyframes[index + 1]
  const dawnA = palettes[a.morning],
    dawnB = palettes[b.morning]
  const duskA = palettes[a.evening],
    duskB = palettes[b.evening]
  const target = new T.Color(),
    dusk = new T.Color()
  // Use the same interpolation as the gradient shader for fog, sea and clouds.
  function tint(read: (p: Palette) => string, out = new T.Color()) {
    out.set(read(dawnA)).lerp(target.set(read(dawnB)), blend)
    dusk.set(read(duskA)).lerp(target.set(read(duskB)), blend)
    return out.lerp(dusk, evening)
  }
  const lerp = T.MathUtils.lerp
  const elevation = lerp(
    lerp(dawnA.elevation, dawnB.elevation, blend),
    lerp(duskA.elevation, duskB.elevation, blend),
    evening,
  )
  return { tint, elevation }
}

// Match the loading screen to the horizon while the renderer starts.
export function loadingSky(sample: Daylight) {
  const { tint } = currentSky(sample)
  const top = tint((p) => p.sky[2]).getStyle(),
    haze = tint((p) => p.fog).getStyle()
  const water = tint((p) => p.shallow).getStyle(),
    deep = tint((p) => p.deep).getStyle()
  return `linear-gradient(${top}, ${haze} 52%, ${water} 65%, ${deep})`
}

// The sky and water read the same clock. Only a few uniforms change during
// flight. The panorama and gradient textures are generated just once.
function lighting() {
  return {
    column: uniform(0),
    evening: uniform(0),
    night: uniform(0),
    calm: uniform(0),
    waves: uniform(1),
    clouds: uniform(1),
    overcast: uniform(0),
    horizon: uniform(new T.Color()),
    elevation: uniform(0),
    cloudTop: uniform(new T.Color()),
    cloudBase: uniform(new T.Color()),
    halo: uniform(new T.Color()),
    shallow: uniform(new T.Color()),
    deep: uniform(new T.Color()),
    glint: uniform(new T.Color()),
  }
}
type Lighting = ReturnType<typeof lighting>

function panorama() {
  const rand = random(701),
    stars = random(914)
  const map = paint(4096, 1024, (c) => {
    // Pack cloud coverage, cloud highlight and starlight in R, G and B.
    c.fillStyle = '#000'
    c.fillRect(0, 0, 4096, 1024)
    for (let i = 0; i < 2600; i++) {
      const x = stars() * 4096,
        y = 365 + stars() * 500
      const r = 0.4 + stars() ** 3 * 1.25
      c.globalAlpha = 0.24 + stars() * 0.76
      c.fillStyle = '#0000ff'
      c.beginPath()
      c.arc(x, y, r, 0, Math.PI * 2)
      if (r > 1.56) {
        c.moveTo(x + 4, y)
        for (let j = 1; j < 9; j++) {
          const angle = (j * Math.PI) / 4,
            radius = j % 2 ? 1 : 4
          c.lineTo(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius)
        }
      }
      c.fill()
    }
    c.globalAlpha = 1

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
      fill.addColorStop(0, '#ffff00')
      fill.addColorStop(0.49, '#ffd000')
      fill.addColorStop(0.87, '#ff7400')
      fill.addColorStop(1, '#ff4600')
      c.fillStyle = fill
      c.fill(path)
      c.clip(path)
      c.translate(6, 5)
      c.fillStyle = '#ff000059'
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
      c.fillStyle = 'rgba(255,240,0,' + (0.13 + rand() * 0.24) + ')'
      c.beginPath()
      c.ellipse(sx, sy, rand() * 54 + 7, 0.4 + rand() * 2.3, -0.035, 0, Math.PI * 2)
      c.fill()
    }
  })
  map.colorSpace = T.NoColorSpace
  map.wrapS = T.RepeatWrapping
  return map
}

function skyMaterial(light: Lighting) {
  // Morning colors on the left, evening colors on the right.
  const columns = [...keyframes.map((k) => k.morning), ...keyframes.map((k) => k.evening)]
  const atlas = paint(columns.length, 1024, (c) => {
    columns.forEach((phase, i) => {
      const gradient = c.createLinearGradient(0, 0, 0, 960)
      stops.forEach((s, j) => gradient.addColorStop(s, palettes[phase].sky[j]))
      c.fillStyle = gradient
      c.fillRect(i, 0, 1, 1024)
    })
  })
  atlas.generateMipmaps = false
  atlas.minFilter = T.LinearFilter
  const gradient = mix(
    texture(atlas, vec2(light.column, uv().y)).rgb,
    texture(atlas, vec2(light.column.add(0.5), uv().y)).rgb,
    light.evening,
  )
  const skyMap = panorama()
  const mask = texture(skyMap)
  const delta = uv()
    .mul(vec2(4096, 1024))
    .sub(vec2(2048 + sunAngle * 652, light.elevation.mul(652).add(94)))
  const distance = delta.length()
  const halo = float(1)
    .sub(distance.div(329))
    .max(0)
    .pow(2)
    .mul(float(1).sub(light.night.mul(0.78)))
  const glow = mix(gradient, light.halo, halo)
  const disk = float(1).sub(smoothstep(34, 36, distance))
  const shade = float(1).sub(smoothstep(31, 33, delta.sub(vec2(14, 10)).length()))
  const lit = disk.mul(float(1).sub(shade.mul(light.night)))
  const body = mix(color('#ffffe8'), color('#effaff'), light.night)
  const backdrop = mix(glow, body, lit).add(mask.b.mul(light.night).mul(float(1).sub(disk)))
  // An upper bank of moving clouds uses the same painted mask. The diffuse
  // sky behind it obscures the sun, moon and stars under heavy cloud.
  const upper = texture(skyMap, vec2(uv().x.add(0.34).add(time.mul(0.0006)), uv().y.mul(0.62)))
  const ceiling = mix(light.horizon, light.cloudBase, smoothstep(0.09, 0.46, uv().y))
  const aboveHaze = smoothstep(0.095, 0.21, uv().y)
  const diffuse = mix(ceiling, light.cloudTop, upper.g.mul(0.6).mul(aboveHaze))
  const sky = mix(backdrop, diffuse, light.overcast)
  const clouds = light.cloudBase.mul(mask.r.sub(mask.g)).add(light.cloudTop.mul(mask.g))
  const coverage = light.clouds.mul(mix(float(1), aboveHaze, light.overcast))
  const material = new T.MeshBasicNodeMaterial({ fog: false, depthWrite: false, side: T.BackSide })
  material.colorNode = sky.mul(float(1).sub(mask.r.mul(coverage))).add(clouds.mul(coverage))
  return material
}

function ocean(skyline: T.Texture, light: Lighting) {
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
  const wavesFactor = float(1).sub(light.calm).mul(light.waves)
  const normal = normalize(
    vec3(n.g.sub(0.5).mul(0.16).mul(wavesFactor), 1, ripple.mul(0.33).mul(wavesFactor)),
  )
  const reflected = view.sub(normal.mul(dot(view, normal).mul(2)))
  const haze = smoothstep(0.04, 0.6, reflected.y)
  const teal = mix(light.shallow, light.deep, haze)
  const water = teal.mul(ripple.mul(0.52).mul(wavesFactor).add(0.96))
  const sunDist = dot(reflected, normalize(vec3(sunX, light.elevation, sunZ))).max(0)
  const shine = sunDist.pow(25).mul(0.36).add(sunDist.pow(320).mul(0.74))
  const sparkle = smoothstep(0.37, 0.45, ripple).mul(0.73).add(sunDist.pow(1600).mul(1.2))
  // Sample the reflected skyline with small wave displacements. The mask
  // is drawn below sea level, so perspective also holds while banking.
  const wobble = vec2(ripple.mul(0.024), small.r.sub(0.5).mul(0.058)).mul(wavesFactor)
  const reflectedCity = texture(skyline, screenUV.add(wobble))
  const surface = mix(
    water,
    reflectedCity.rgb.mul(vec3(0.32, 0.64, 0.78)).mul(float(1).sub(light.night.mul(0.9))),
    reflectedCity.a.mul(0.46).mul(float(1).sub(haze.mul(0.7))),
  )
  const specular = light.glint
    .mul(shine)
    .add(mix(vec3(1, 0.94, 0.7), vec3(0.4, 0.76, 1), light.night).mul(sparkle))
    .mul(float(1).sub(light.overcast.mul(0.96)))
  const mirror = mix(surface, reflectedCity.rgb, light.calm.pow(2).mul(0.82).mul(reflectedCity.a))
  material.colorNode = mirror.add(specular.mul(float(1).sub(light.night.mul(0.68))).mul(wavesFactor))
  const mesh = new T.Mesh(new T.PlaneGeometry(53000, 53000), material)
  mesh.rotation.x = -Math.PI / 2
  return mesh
}

export function atmosphere(scene: T.Scene, reflectedCity: T.Texture) {
  const background = new T.Color()
  const fog = new T.FogExp2(0, 0.000233)
  scene.background = background
  scene.fog = fog
  const state = lighting()
  const cylinder = new T.CylinderGeometry(11500, 11500, (11500 * 1024) / 652, 160, 1, true)
  const uv = cylinder.getAttribute('uv')
  for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i))
  const sky = new T.Mesh(cylinder, skyMaterial(state))
  sky.renderOrder = -10
  sky.frustumCulled = false
  // The smooth salt flats mirror the actual sky and distant mountain silhouettes.
  const reflectionSky = sky.clone()
  reflectionSky.scale.y = -1
  const light = new T.DirectionalLight('#fff2d4', 2.1)
  light.position.set(0.65, 0.97, -0.26)
  const fill = new T.HemisphereLight()
  scene.add(sky, ocean(reflectedCity, state), light, fill)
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
  const target = new T.Color()
  let sea: Water | undefined
  function update(sample: Daylight, weather: Weather | null) {
    const { index, blend, night, evening } = sample
    const { tint, elevation } = currentSky(sample)
    state.column.value = (index + blend + 0.5) / (keyframes.length * 2)
    state.evening.value = evening
    state.night.value = night
    state.elevation.value = elevation
    for (const key of ['cloudTop', 'cloudBase', 'halo', 'shallow', 'deep', 'glint'] as const)
      tint((p) => p[key], state[key].value)
    if (sea) {
      const strength = (1 - night) * 0.82
      state.shallow.value.lerp(target.setHex(sea.shallow), strength)
      state.deep.value.lerp(target.setHex(sea.deep), strength)
    }
    tint((p) => p.sky[0], background)
    tint((p) => p.fog, fog.color)
    const storm = weather?.kind === 'thunderstorm' || weather?.kind === 'hail'
    const mist = weather?.kind === 'fog'
    const wet = weather?.intensity ?? 0
    const cover = weather?.cover ?? 0
    const shade =
      storm || mist || weather?.kind === 'overcast'
        ? 1
        : Math.max(wet ? 0.64 + wet * 0.36 : 0, T.MathUtils.smoothstep(cover, 0.48, 1))
    state.overcast.value = shade
    state.clouds.value = mist ? 0.18 : weather ? Math.min(1, Math.max(cover * 2, shade)) : 1
    state.waves.value = weather ? 0.75 + Math.min(0.72, weather.windSpeed * 0.06) : 1

    // Keep nearby obstacles and rings readable even in very low visibility.
    const haze = 1 - T.MathUtils.smoothstep(weather?.visibility ?? 20000, 300, 8000)
    fog.density = 0.000233 + 0.00008 * shade + 0.00019 * wet + Math.max(mist ? 0.00072 : 0, haze * 0.00055)
    const dim = (storm ? 0.58 : 0.12 + wet * 0.21) * (1 - night * 0.55)
    fog.color.lerp(state.cloudTop.value, 0.35 * shade).multiplyScalar(1 - dim * shade)
    if (storm) fog.color.lerp(target.set('#475d91'), 0.37 * (1 - night))
    state.horizon.value.copy(fog.color)
    state.cloudTop.value.lerp(fog.color, shade * 0.67)
    state.cloudBase.value.lerp(target.set('#243658'), shade * (0.47 + dim * 0.7))
    state.shallow.value.lerp(fog.color, shade * 0.32).multiplyScalar(1 - dim * shade)
    state.deep.value.lerp(state.cloudBase.value, shade * 0.26)
    scene.environmentIntensity = (0.52 - night * 0.17) * (1 - 0.17 * shade)
    light.color.set('#fff2d4').lerp(target.set('#c9e4ff'), night)
    light.intensity = (2.1 - night * 0.62) * (1 - 0.46 * shade)
    fill.color.set('#fff7f2').lerp(target.set('#abc6ff'), night)
    fill.groundColor.set('#efb390').lerp(target.set('#c985b9'), night)
    fill.intensity = 1.44 - night * 0.38
  }
  function setWater(water: Water | undefined, reflection: T.Scene) {
    reflectionSky.removeFromParent()
    sea = water
    if (water && water.calm > 0.7) reflection.add(reflectionSky)
    state.calm.value = water?.calm ?? 0
  }
  function sync(camera: T.Camera) {
    sky.position.copy(camera.position)
    sky.position.y += (11500 * (930 - 512)) / 652
    if (reflectionSky.parent) reflectionSky.position.copy(sky.position).y *= -1
    return state.night.value + (1 - state.night.value) * state.overcast.value * 0.23
  }
  return { sync, update, setWater }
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
