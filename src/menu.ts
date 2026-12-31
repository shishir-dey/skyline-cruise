import { places, type Place } from './destinations/catalogue'
import { aircraft, type Aircraft } from './flight'

export function setupMenu(
  select: (place: Place) => Promise<void>,
  selectAircraft: (type: Aircraft) => void,
  start: () => void,
  exit: () => void,
) {
  const fly = document.querySelector<HTMLButtonElement>('#fly')!
  const back = document.querySelector<HTMLButtonElement>('#menu')!
  const intro = document.querySelector<HTMLElement>('#intro')!
  const open = document.querySelector<HTMLButtonElement>('#location')!
  const prev = document.querySelector<HTMLButtonElement>('#prev')!
  const next = document.querySelector<HTMLButtonElement>('#next')!
  const dialog = document.querySelector<HTMLDialogElement>('#destinations')!
  const deck = document.querySelector<HTMLElement>('#postcards')!
  const label = open.querySelector('span')!
  const message = document.querySelector<HTMLElement>('#load-error')!
  const canvas = document.querySelector<HTMLCanvasElement>('#world')!
  const planes = Array.from(document.querySelectorAll<HTMLButtonElement>('#aircraft-picker button'))
  let type: Aircraft = 'toy'
  let current = 0,
    loading = false,
    playing = false

  function choice(index: number) {
    const place = places[index]
    const card = document.createElement('button')
    card.type = 'button'
    const preview = document.createElement('img')
    preview.loading = 'lazy'
    preview.alt = ''
    preview.src = import.meta.env.BASE_URL + 'destinations/' + place.id + '.jpg'
    const name = document.createElement('strong')
    name.textContent = place.title
    const detail = document.createElement('small')
    detail.textContent = place.detail
    card.append(preview, name, detail)
    card.onclick = () => {
      dialog.close()
      void choose(index)
    }
    deck.append(card)
    return card
  }
  const cards = places.map((_, i) => choice(i))
  planes.forEach((button, i) => {
    const id = button.dataset.plane as Aircraft
    const spec = aircraft[id]
    button.title = `${spec.name} · ${Math.round(spec.topSpeed * 2.237)} mph boost · ${spec.ceiling} m ceiling`
    button.setAttribute('aria-keyshortcuts', String(i + 1))
    button.onclick = () => {
      if (playing || loading || type === id) return
      selectAircraft(id)
      type = id
      refresh()
    }
  })
  function refresh() {
    const place = places[current]
    label.textContent = place.title
    open.setAttribute('aria-label', 'Choose destination, ' + place.title + ', ' + place.detail)
    open.title = place.detail + ' — Choose destination'
    canvas.setAttribute('aria-label', aircraft[type].name + ' flying over ' + place.title)
    document.querySelector<HTMLAnchorElement>('#credit')!.hidden = !!place.build
    cards.forEach((card, i) => card.setAttribute('aria-pressed', String(i === current)))
    for (const button of planes) button.setAttribute('aria-pressed', String(button.dataset.plane === type))
    for (const button of [prev, next, open, fly, ...planes]) button.disabled = loading || playing
    back.hidden = !playing
    intro.inert = playing
    fly.querySelector('span')!.textContent = loading ? 'Loading' : 'Fly'
    document.body.classList.toggle('playing', playing)
    document.body.classList.toggle('loading', loading)
  }
  async function choose(index: number) {
    if (loading || playing || current === index) return
    message.textContent = ''
    loading = true
    refresh()
    try {
      // Let the loading feedback paint before the new geometry is packed.
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      await select(places[index])
      current = index
      canvas.animate([{ opacity: 0.62 }, { opacity: 1 }], { duration: 300 })
    } catch (error) {
      console.error(error)
      message.textContent = 'Couldn’t load ' + places[index].title + '. Try again.'
    } finally {
      loading = false
      refresh()
    }
  }

  open.onclick = () => {
    dialog.showModal()
    cards[current].scrollIntoView({ block: 'nearest' })
  }
  dialog.querySelector<HTMLButtonElement>('#close-chooser')!.onclick = () => dialog.close()
  dialog.onclick = (e) => {
    if (e.target !== dialog) return
    const rect = dialog.getBoundingClientRect()
    if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom)
      dialog.close()
  }
  prev.onclick = () => void choose((current + places.length - 1) % places.length)
  next.onclick = () => void choose((current + 1) % places.length)
  fly.onclick = () => {
    if (loading || playing) return
    playing = true
    message.textContent = ''
    start()
    refresh()
  }
  back.onclick = () => {
    if (!playing) return
    playing = false
    exit()
    refresh()
  }
  addEventListener('keydown', (e) => {
    if (e.altKey || e.metaKey || e.ctrlKey || e.repeat || dialog.open || loading) return
    if (playing) {
      if (e.code === 'KeyM' || (e.key === 'Escape' && !document.fullscreenElement)) back.click()
    } else if (['1', '2', '3'].includes(e.key)) {
      planes[Number(e.key) - 1].click()
      fly.focus({ preventScroll: true })
    } else if (e.code === 'ArrowLeft') prev.click()
    else if (e.code === 'ArrowRight') next.click()
    else if (e.code === 'Enter' && document.activeElement === document.body) fly.click()
  })
  refresh()
  document.body.classList.add('ready')
}
