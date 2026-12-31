import type { Aircraft, Controls } from './flight'

export function fullscreen() {
  const button = document.querySelector<HTMLButtonElement>('#fullscreen')!
  const message = document.querySelector<HTMLElement>('#fullscreen-error')!
  const desktop = matchMedia('(any-pointer: fine)')
  let timeout: number

  function sync() {
    const active = !!document.fullscreenElement
    const label = active ? 'Exit fullscreen' : 'Enter fullscreen'
    button.hidden = !active && (!desktop.matches || !document.fullscreenEnabled)
    button.setAttribute('aria-label', label)
    button.title = label + ' (F)'
    message.textContent = ''
  }

  async function toggle() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      sync()
      message.textContent = 'Fullscreen is unavailable in this window.'
      clearTimeout(timeout)
      timeout = window.setTimeout(() => (message.textContent = ''), 3500)
    }
  }

  sync()
  desktop.addEventListener('change', sync)
  document.addEventListener('fullscreenchange', sync)
  button.addEventListener('click', toggle)
  addEventListener('keydown', (e) => {
    if (
      document.querySelector('dialog[open]') ||
      button.hidden ||
      e.repeat ||
      e.ctrlKey ||
      e.metaKey ||
      e.altKey
    )
      return
    if (e.key === 'Escape' && document.fullscreenElement) {
      void toggle()
      return
    }
    if (e.key.toLowerCase() !== 'f') return
    e.preventDefault()
    void toggle()
  })
}

export function controls() {
  const keys = new Set<string>()
  const pad = document.querySelector<HTMLElement>('#stick')!
  const stick = pad.firstElementChild as HTMLElement
  const boost = document.querySelector<HTMLButtonElement>('#boost')!
  const swap = document.querySelector<HTMLButtonElement>('#swap-controls')!
  const preference = 'skyline-cruise:joystick-side'
  let x = 0,
    y = 0,
    boostPointer = -1,
    pointer = -1
  const down = (a: string, b: string) => Number(keys.has(a) || keys.has(b))
  addEventListener('keydown', (e) => keys.add(e.code))
  addEventListener('keyup', (e) => keys.delete(e.code))
  function reset() {
    stick.style.transform = ''
    x = y = 0
    pointer = -1
  }
  function clear() {
    reset()
    keys.clear()
    boostPointer = -1
  }
  try {
    swap.setAttribute('aria-pressed', String(localStorage.getItem(preference) === 'right'))
  } catch {
    // Storage may be blocked. The current flight can still switch sides.
  }
  function switchSides() {
    reset()
    boostPointer = -1
    const right = swap.getAttribute('aria-pressed') !== 'true'
    swap.setAttribute('aria-pressed', String(right))
    try {
      localStorage.setItem(preference, right ? 'right' : 'left')
    } catch {
      // Keep the choice for this session.
    }
  }
  swap.onclick = switchSides
  // A second finger can tap swap while the first is still steering. Browsers
  // only synthesize a click for the primary touch.
  swap.onpointerup = (e) => {
    if (e.pointerType === 'touch' && !e.isPrimary) switchSides()
  }
  addEventListener('blur', clear)
  document.addEventListener('visibilitychange', clear)
  function move(e: PointerEvent) {
    if (pointer !== e.pointerId) return
    const r = pad.getBoundingClientRect()
    const max = r.width * 0.33
    const dx = (e.clientX - r.left - r.width / 2) / max
    const dy = (e.clientY - r.top - r.height / 2) / max
    const size = Math.max(Math.hypot(dx, dy), 1)
    x = dx / size
    y = -dy / size
    stick.style.transform = 'translate(' + x * max + 'px,' + -y * max + 'px)'
  }
  pad.onpointerdown = (e) => {
    if (pointer >= 0) return
    pad.setPointerCapture((pointer = e.pointerId))
    move(e)
  }
  pad.onpointermove = move
  pad.onlostpointercapture = (e) => {
    if (pointer === e.pointerId) reset()
  }
  boost.onpointerdown = (e) => {
    if (boostPointer >= 0) return
    boost.setPointerCapture((boostPointer = e.pointerId))
  }
  boost.onlostpointercapture = (e) => {
    if (boostPointer === e.pointerId) boostPointer = -1
  }
  const read = (): Controls => ({
    turn: x || down('ArrowRight', 'KeyD') - down('ArrowLeft', 'KeyA'),
    climb: y || down('ArrowUp', 'KeyW') - down('ArrowDown', 'KeyS'),
    boost: boostPointer >= 0 || !!down('ShiftLeft', 'ShiftRight'),
  })
  return { read, clear }
}

// Only engine, air and pickup effects. Nothing plays before the pilot presses Fly.
export function sound() {
  const button = document.querySelector('#sound')!
  let enabled = true
  let ctx: AudioContext, motor: OscillatorNode, volume: GainNode, breeze: BiquadFilterNode
  let type: Aircraft
  function mute() {
    if (!ctx || ctx.state === 'closed') return
    volume.gain.setTargetAtTime(enabled && !document.hidden ? 0.06 : 0, ctx.currentTime, 0.08)
  }
  button.addEventListener('click', () => {
    enabled = !enabled
    button.setAttribute('aria-label', enabled ? 'Mute sound' : 'Enable sound')
    button.setAttribute('aria-pressed', String(!enabled))
    mute()
  })
  document.addEventListener('visibilitychange', mute)
  return {
    start(aircraft: Aircraft) {
      if (!window.AudioContext) return
      type = aircraft
      ctx = new AudioContext()
      volume = ctx.createGain()
      volume.gain.value = 0
      volume.connect(ctx.destination)
      if (type !== 'paper') {
        motor = ctx.createOscillator()
        if (type === 'jet') {
          const turbine = ctx.createGain()
          turbine.gain.value = 0.13
          motor.frequency.value = 146
          motor.connect(turbine).connect(volume)
        } else {
          const filter = ctx.createBiquadFilter()
          filter.frequency.value = 175
          motor.type = 'sawtooth'
          motor.connect(filter).connect(volume)
        }
        motor.start()
      }
      const wind = ctx.createBufferSource()
      wind.buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
      const samples = wind.buffer.getChannelData(0)
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
      breeze = ctx.createBiquadFilter()
      breeze.frequency.value = 920
      wind.connect(breeze).connect(volume)
      wind.loop = true
      wind.start()
      mute()
    },
    stop() {
      if (ctx && ctx.state !== 'closed') void ctx.close()
    },
    update(boost: number, pitch: number, time: number) {
      if (!ctx) return
      if (type === 'toy') motor.frequency.value = 64 + boost * 31 - pitch * 8 + Math.sin(time * 12) * 1.1
      else if (type === 'jet') {
        motor.frequency.value = 146 + boost * 108 - pitch * 12
        breeze.frequency.value = 1200 + boost * 1800
      } else breeze.frequency.value = 590 + boost * 520 + Math.sin(time * 4) * 80
    },
    ping() {
      if (!ctx) return
      const ping = ctx.createOscillator(),
        gain = ctx.createGain()
      ping.frequency.value = 1050
      ping.frequency.exponentialRampToValueAtTime(1500, ctx.currentTime + 0.08)
      gain.gain.value = 0.85
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5)
      ping.connect(gain).connect(volume)
      ping.start()
      ping.stop(ctx.currentTime + 0.52)
    },
  }
}
