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

    return value > 0 ? [{ value, color: COLOR.light }] : []
  })
}

/** Bars on a shared baseline, as SVG shapes inside the given area. */
export const barShapes = (columns: readonly Column[], area: { x: number; y: number; width: number; height: number }) => {
  const step = (area.width + 2) / columns.length
  const width = Math.max(1, step - 2)
  const peak = Math.max(1, ...columns.map(height))

  return columns.flatMap((column, index) => {
    let top = area.y + area.height

    return column.map(({ value, color }) => {
      const tall = Math.max(2, (value / peak) * area.height)
      top -= tall

      return `<rect x="${(area.x + index * step).toFixed(1)}" y="${Math.max(area.y, top).toFixed(1)}" width="${width.toFixed(1)}" height="${Math.max(1, tall - 1).toFixed(1)}" rx="1.5" fill="${color}"/>`
    })
  }).join('')
}

/** The same shape in characters, for the terminal, which draws no vector. */
export const barsText = (columns: readonly Column[]) => {
  const peak = Math.max(1, ...columns.map(height))

  return columns.map(column => ' ▁▂▃▄▅▆▇█'[Math.ceil((height(column) / peak) * 8)]).join('')
}
