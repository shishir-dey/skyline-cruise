// Local wall-clock cues. Keeping the same night at both ends makes midnight seamless.
export const keyframes = [
  { hour: 0, phase: 'night', night: 1 },
  { hour: 5, phase: 'night', night: 1 },
  { hour: 5.75, phase: 'predawn', night: 0.56 },
  { hour: 6.5, phase: 'sunrise', night: 0 },
  { hour: 8.5, phase: 'day', night: 0 },
  { hour: 16, phase: 'day', night: 0 },
  { hour: 18, phase: 'sunset', night: 0 },
  { hour: 19, phase: 'dusk', night: 0.56 },
  { hour: 20, phase: 'night', night: 1 },
  { hour: 24, phase: 'night', night: 1 },
] as const

export type Phase = (typeof keyframes)[number]['phase']

export function daylight(date: Date) {
  const hour = date.getHours() + date.getMinutes() / 60 + date.getSeconds() / 3600
  const index = keyframes.findIndex((frame) => hour < frame.hour) - 1
  const a = keyframes[index],
    b = keyframes[index + 1]
  const t = (hour - a.hour) / (b.hour - a.hour)
  const blend = t * t * (3 - 2 * t)
  return { index, blend, night: a.night + (b.night - a.night) * blend }
}
