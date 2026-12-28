import * as T from 'three/webgpu'

export function random(seed: number) {
  let state = seed
  return () => (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296
}
export function paint(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  draw(canvas.getContext('2d')!)
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  return texture
}
export async function fetchMap(path: string) {
  const response = await fetch(import.meta.env.BASE_URL + 'nyc/' + path)
  if (!response.ok) throw Error('Map ' + path + ' (' + response.status + ')')
  return response
}
