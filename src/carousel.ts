import { aircraft, type Aircraft } from './flight.ts'

export const order: Aircraft[] = ['toy', 'paper', 'jet']

// The far slot wraps around while it is out of sight behind the other two.
export function slot(index: number, position: number) {
  const delta = index - position
  return delta - order.length * Math.round(delta / order.length)
}

export function swipeStep(dx: number, dy: number, width: number) {
  if (Math.abs(dx) < Math.min(48, width * 0.1) || Math.abs(dx) <= Math.abs(dy)) return 0
  return dx < 0 ? 1 : -1
}

export function aircraftCarousel(select: (type: Aircraft) => void) {
  const picker = document.querySelector<HTMLElement>('#aircraft-picker')!
  const name = document.querySelector<HTMLElement>('#aircraft-name')!
  const prev = document.querySelector<HTMLButtonElement>('#aircraft-prev')!
  const next = document.querySelector<HTMLButtonElement>('#aircraft-next')!
  const dots = picker.querySelectorAll('.aircraft-dots i')
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  let index = 0
  let offset = 0
  let drag: { id: number; x: number; y: number; start: number; width: number } | undefined

  function refresh() {
    const spec = aircraft[order[index]]
    name.textContent = spec.name
    name.title = `${Math.round(spec.topSpeed * 2.237)} mph boost · ${spec.ceiling} m ceiling`
    dots.forEach((dot, i) => dot.classList.toggle('active', i === index))
  }
  function move(step: number) {
    if (prev.disabled || !step) return
    drag = undefined
    index = (index + step + order.length) % order.length
    offset -= step
    select(order[index])
    refresh()
  }
  prev.onclick = () => move(-1)
  next.onclick = () => move(1)
  picker.onpointerdown = (e) => {
    if (prev.disabled || !e.isPrimary || e.button !== 0 || (e.target as Element).closest('button')) return
    picker.setPointerCapture(e.pointerId)
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, start: offset, width: picker.clientWidth }
  }
  picker.onpointermove = (e) => {
    if (drag?.id !== e.pointerId) return
    const dx = drag.x - e.clientX
    if (Math.abs(dx) < Math.abs(e.clientY - drag.y)) return
    offset = Math.max(-1, Math.min(1, drag.start + dx / (drag.width * 0.36)))
  }
  picker.onpointerup = (e) => {
    if (drag?.id !== e.pointerId) return
    const step = swipeStep(e.clientX - drag.x, e.clientY - drag.y, drag.width)
    drag = undefined
    move(step)
  }
  picker.onlostpointercapture = (e) => {
    if (drag?.id === e.pointerId) drag = undefined
  }
  refresh()
  return {
    get type() {
      return order[index]
    },
    enable(enabled: boolean) {
      prev.disabled = next.disabled = !enabled
      if (!enabled) {
        drag = undefined
        offset = 0
      }
    },
    key(e: KeyboardEvent) {
      const focused = picker.contains(document.activeElement)
      if (e.code === 'KeyA' || (focused && e.code === 'ArrowLeft')) move(-1)
      else if (e.code === 'KeyD' || (focused && e.code === 'ArrowRight')) move(1)
      else if (['1', '2', '3'].includes(e.key)) move(slot(Number(e.key) - 1, index))
      else return false
      return true
    },
    position(dt: number) {
      if (reducedMotion.matches) return index
      if (!drag) {
        offset *= Math.exp(-13 * dt)
        if (Math.abs(offset) < 0.003) offset = 0
      }
      return index + offset
    },
  }
}
