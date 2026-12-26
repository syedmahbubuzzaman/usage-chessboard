import { COLOR, MODEL_COLOR } from './theme'
import { FAMILIES, familyOf } from './usage'
import type { Family } from './usage'
import type { Day } from '../types'

type Segment = { value: number; color: string }
/** One bar, its segments from the baseline up. */
export type Column = readonly Segment[]
export type Label = { at: number; text: string }

const byFamily = (day: Day | undefined, amount: (use: Day['models'][string]) => number): Column => {
  const sums = new Map<Family, number>()
  for (const [id, use] of Object.entries(day?.models ?? {})) {
    const family = familyOf(id)
    sums.set(family, (sums.get(family) ?? 0) + amount(use))
  }

  return FAMILIES.flatMap(family => {
    const value = sums.get(family) ?? 0

    return value > 0 ? [{ value, color: MODEL_COLOR[family] }] : []
  })
}

const height = (column: Column) => column.reduce((sum, { value }) => sum + value, 0)

/** The day's 24 hours, each split by model. */
export const hourColumns = (day: Day | undefined): Column[] =>
  Array.from({ length: 24 }, (_, hour) => byFamily(day, use => use.hours[hour] ?? 0))

/** A whole day as one bar, split by model. */
export const dayColumn = (day: Day | undefined): Column => byFamily(day, use => use.written)

/** The day in twelve plain bars of two hours, thick enough to read on a tile. */
export const tileColumns = (day: Day): Column[] => {
  const hours = hourColumns(day).map(height)

  return Array.from({ length: 12 }, (_, index) => {
    const value = (hours[index * 2] ?? 0) + (hours[index * 2 + 1] ?? 0)

    return value > 0 ? [{ value, color: COLOR.ivory }] : []
  })
}

/**
 * Bars on a shared baseline. Sizes are in pixels as drawn; the markup asks for
 * twice that, so the app always shrinks it to the full width of its place.
 */
export const barsSvg = (columns: readonly Column[], size: { width: number; height: number; labels?: readonly Label[] }) => {
  const foot = size.labels ? 18 : 1
  const room = size.height - foot
  const step = (size.width + 2) / columns.length
  const width = Math.max(1, step - 2)
  const peak = Math.max(1, ...columns.map(height))
  const bars = columns.flatMap((column, index) => {
    let top = room

    return column.map(({ value, color }) => {
      const tall = Math.max(2, (value / peak) * room)
      top -= tall

      return `<rect x="${(index * step).toFixed(1)}" y="${Math.max(0, top).toFixed(1)}" width="${width.toFixed(1)}" height="${Math.max(1, tall - 1).toFixed(1)}" fill="${color}"/>`
    })
  })
  const labels = (size.labels ?? []).map(({ at, text }) =>
    `<text x="${(at * step).toFixed(1)}" y="${size.height - 3}" font-family="system-ui, sans-serif" font-size="11" fill="${COLOR.muted}">${text}</text>`)

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size.width * 2}" height="${size.height * 2}" viewBox="0 0 ${size.width} ${size.height}"><rect x="0" y="${room}" width="${size.width}" height="1" fill="${COLOR.border}"/>${bars.join('')}${labels.join('')}</svg>`
}

/** The same shape in characters, for the terminal, which draws no vector. */
export const barsText = (columns: readonly Column[]) => {
  const peak = Math.max(1, ...columns.map(height))

  return columns.map(column => ' ▁▂▃▄▅▆▇█'[Math.ceil((height(column) / peak) * 8)]).join('')
}
