import type { Day, Days } from '../types'

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

const pad = (n: number) => String(n).padStart(2, '0')
const parts = (date: string) => date.split('-').map(Number) as [number, number, number]

/** The local date and hour of a moment in milliseconds. */
export const localTime = (at: number) => {
  const time = new Date(at)

  return { date: `${time.getFullYear()}-${pad(time.getMonth() + 1)}-${pad(time.getDate())}`, hour: time.getHours() }
}

export const monthOf = (date: string) => date.slice(0, 7)

export const shiftMonth = (month: string, by: number) => {
  const [year, number] = parts(month)
  const at = new Date(Date.UTC(year, number - 1 + by, 1))

  return `${at.getUTCFullYear()}-${pad(at.getUTCMonth() + 1)}`
}

export const monthName = (month: string) => {
  const [year, number] = parts(month)

  return { name: MONTHS[number - 1] ?? '', year: String(year) }
}

export const dayName = (date: string) => {
  const [year, month, day] = parts(date)
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay()

  return `${WEEKDAYS[weekday]}, ${MONTHS[month - 1]} ${day}`
}

/** The month's weeks, Sunday first; null for a square outside the month. */
export const weeksOf = (month: string): (string | null)[][] => {
  const [year, number] = parts(month)
  const lead = new Date(Date.UTC(year, number - 1, 1)).getUTCDay()
  const length = new Date(Date.UTC(year, number, 0)).getUTCDate()
  const rows = Math.ceil((lead + length) / 7)

  return Array.from({ length: rows }, (_, row) =>
    Array.from({ length: 7 }, (_, column) => {
      const day = row * 7 + column - lead + 1

      return day >= 1 && day <= length ? `${month}-${pad(day)}` : null
    }),
  )
}

export const short = (n: number) => {
  if (n < 1000) return String(n)
  if (n < 999_500) return `${n < 9950 ? (n / 1000).toFixed(1) : Math.round(n / 1000)}k`

  return `${(n / 1e6).toFixed(n < 99.5e6 ? 1 : 0)}M`
}

export const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

/** `claude-opus-5-6` as `Opus 5.6`; an id of another shape as it is. */
export const modelName = (id: string) => {
  const found = /^claude-([a-z]+)-(\d+)(?:-(\d{1,2}))?(?:-\d{8})?$/.exec(id)
  if (!found) return id
  const [, family = '', major, minor] = found

  return `${family[0]?.toUpperCase()}${family.slice(1)} ${major}${minor ? `.${minor}` : ''}`
}

export type Family = 'sonnet' | 'opus' | 'haiku' | 'fable' | 'other'
export const FAMILIES: readonly Family[] = ['sonnet', 'opus', 'haiku', 'fable', 'other']
export const familyOf = (id: string): Family => FAMILIES.find(family => id.includes(family)) ?? 'other'

export const byShare = (day: Day) =>
  Object.entries(day.models).sort(([, a], [, b]) => b.written - a.written)

/** 0 to 3, by the day's share of the busiest day on show. */
export const levelOf = (written: number, busiest: number): 0 | 1 | 2 | 3 => {
  const share = written / Math.max(1, busiest)

  return share > 0.5 ? 3 : share > 0.15 ? 2 : share > 0.02 ? 1 : 0
}

export const limitNote = (percent: number) => (percent >= 95 ? 'almost out' : percent >= 80 ? 'running low' : '')

const emptyDay = (): Day => ({ prompts: 0, scheduled: 0, replies: 0, written: 0, models: {} })

export const total = (days: readonly Day[]): Day => {
  const sum = emptyDay()
  for (const day of days) {
    for (const key of ['prompts', 'scheduled', 'replies', 'written'] as const) sum[key] += day[key]
    for (const [id, use] of Object.entries(day.models)) {
      const held = (sum.models[id] ??= { written: 0, replies: 0, hours: [] })
      held.written += use.written
      held.replies += use.replies
    }
  }

  return sum
}

/** One thing to count: a prompt, a scheduled run, or a finished reply. */
export type Event = { kind: 'prompts' | 'scheduled' } | { kind: 'reply'; model: string; written: number }

/** The totals with one event added to the local day and hour it happened in. */
export const addEvent = (days: Days, at: number, event: Event): Days => {
  const { date, hour } = localTime(at)
  const day = days[date] ?? emptyDay()
  if (event.kind !== 'reply') return { ...days, [date]: { ...day, [event.kind]: day[event.kind] + 1 } }

  const { model, written } = event
  const use = day.models[model] ?? { written: 0, replies: 0, hours: Array.from({ length: 24 }, () => 0) }
  const hours = use.hours.map((tokens, index) => (index === hour ? tokens + written : tokens))

  return {
    ...days,
    [date]: {
      ...day,
      replies: day.replies + 1,
      written: day.written + written,
      models: { ...day.models, [model]: { written: use.written + written, replies: use.replies + 1, hours } },
    },
  }
}

/** Two sets of totals as one, each day from the set that has more of it. */
export const keepFullest = (held: Days, other: Days): Days => {
  const kept = { ...held }
  for (const [date, day] of Object.entries(other)) {
    if (day.written > (kept[date]?.written ?? -1)) kept[date] = day
  }

  return kept
}
