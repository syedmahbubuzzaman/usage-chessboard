import type { On } from 'claude-code'
import { describe, expect, mock, test } from 'claude-code/testing'
import type { TestBody } from 'claude-code/testing'

import { boardSize, boardSvg, slabSvg, tubeSvg } from '../hooks/glass'
import { barShapes, hourColumns, tileColumns } from '../hooks/graph'
import { COLOR, GLASS, MODEL_COLOR } from '../hooks/theme'
import { dayName, keepFullest, levelOf, limitNote, modelName, shiftMonth, short, weeksOf } from '../hooks/usage'
import type { Day } from '../types'

const hours = (at: number, value: number) => Array.from({ length: 24 }, (_, hour) => (hour === at ? value : 0))

const BUSY: Day = {
  prompts: 6, scheduled: 0, replies: 40, sessions: 2, written: 250_000, sent: 400_000, reread: 9_000_000,
  models: {
    'claude-opus-5-6': { written: 200_000, replies: 30, hours: hours(9, 200_000) },
    'claude-haiku-5-5': { written: 50_000, replies: 10, hours: hours(21, 50_000) },
  },
}
const TASK: Day = {
  prompts: 0, scheduled: 1, replies: 3, sessions: 1, written: 1200, sent: 30_000, reread: 300_000,
  models: { 'claude-opus-5-5': { written: 1200, replies: 3, hours: hours(8, 1200) } },
}

const PANE = {
  plugin: 'usage-chessboard',
  component: 'Pane',
  requestId: 'usage-chessboard',
  props: { title: 'Usage', isFocused: false, bodyColumns: 80, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} },
} as const

type Engine = Parameters<TestBody>[0]

const start = async ($: Engine, on: On, answer: { exitCode: number; stdout: string; stderr: string }, saved = {}, weekly = 8) => {
  const clock = mock.clock(on)
  mock.store(on, saved)
  on('command.register', () => ({ value: { command: 'usage-chessboard' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('process.run', () => ({ value: { ...answer, isStdoutTruncated: false, isStderrTruncated: false } }))
  on('session.usage', () => ({
    value: { startedAt: 0, context: { tokens: 0, window: 200_000 }, rateLimits: [{ kind: 'five_hour', percentUsed: 27 }, { kind: 'seven_day', percentUsed: weekly }] },
  }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await clock.settle()
}

const reading = (days: Record<string, Day>, today = '2026-12-26') => ({ exitCode: 0, stdout: JSON.stringify({ today, days }), stderr: '' })

describe('the board', () => {
  test('draws the month with a summary on each used day, on every surface', async ($, on) => {
    await start($, on, reading({ '2026-12-23': BUSY, '2026-12-10': TASK }))
    for (const surface of ['desktop', 'terminal', 'vscode', 'mobile'] as const) {
      const ui = await $.ui.mount({ ...PANE, surface })
      expect(await ui.find({ type: 'Text', text: /^December$/ })).toBeDefined()
      expect(await ui.find({ type: 'Text', text: /^250k$/ })).toBeDefined()
      expect(await ui.find({ type: 'Text', text: /^6 prompts$/ })).toBeDefined()
      expect(await ui.find({ type: 'Text', text: /^scheduled$/ })).toBeDefined()
      expect(await ui.find({ type: 'Text', text: /^27%$/ })).toBeDefined()
      expect(await ui.find({ type: 'Text', text: /^8%$/ })).toBeDefined()
      await ui.unmount()
    }
  })

  test('holds a day card with its models and a graph', async ($, on) => {
    await start($, on, reading({ '2026-12-23': BUSY }))
    const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
    expect(await ui.find({ type: 'Text', text: /^Wednesday, December 23$/ })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /^Opus 5\.6$/ })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /^Haiku 5\.5$/ })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /^80%$/ })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /^20%$/ })).toBeDefined()
    expect(await ui.find({ type: 'Svg' })).toBeDefined()
    await ui.unmount()
  })

  test('uses shorter words in a narrow panel', async ($, on) => {
    await start($, on, reading({ '2026-12-23': BUSY, '2026-12-10': TASK }))
    const ui = await $.ui.mount({ ...PANE, props: { ...PANE.props, bodyColumns: 58 }, surface: 'desktop' })
    expect(await ui.find({ type: 'Text', text: /^6 asks$/ })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /^auto$/ })).toBeDefined()
    await ui.unmount()
  })

  test('steps back to an earlier month and forward again', async ($, on) => {
    await start($, on, reading({ '2026-11-28': BUSY, '2026-12-10': TASK }))
    const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
    expect(await ui.find({ key: 'later' })).toBeUndefined()
    await ui.press({ key: 'earlier' })
    expect(await ui.find({ type: 'Text', text: /^November$/ })).toBeDefined()
    expect(await ui.find({ key: 'earlier' })).toBeUndefined()
    await ui.press({ key: 'later' })
    expect(await ui.find({ key: 'later' })).toBeUndefined()
    await ui.unmount()
  })

  test('keeps a day open on a click, lets it go on the next, and on a change of month', async ($, on) => {
    await start($, on, reading({ '2026-11-28': BUSY, '2026-12-23': BUSY, '2026-12-10': TASK }))
    const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
    const thisMonth = { type: 'Text', text: /^This month$/ } as const
    expect(await ui.find(thisMonth)).toBeDefined()
    await ui.press({ key: 'day-2026-12-23' })
    expect(await ui.find(thisMonth)).toBeUndefined()
    await ui.press({ key: 'open-2026-12-23' })
    expect(await ui.find(thisMonth)).toBeDefined()
    await ui.press({ key: 'day-2026-12-10' })
    await ui.press({ key: 'earlier' })
    expect(await ui.find({ type: 'Text', text: /^Whole month$/ })).toBeDefined()
    await ui.unmount()
  })

  test('says so when a plan limit is nearly used', async ($, on) => {
    await start($, on, reading({ '2026-12-23': BUSY }), {}, 96)
    const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
    expect(await ui.find({ type: 'Text', text: /^96%, almost out$/ })).toBeDefined()
    await ui.unmount()
  })

  test('says a month is empty', async ($, on) => {
    await start($, on, reading({ '2026-11-28': BUSY }))
    const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
    expect(await ui.find({ type: 'Text', text: /^No Claude Code usage$/ })).toBeDefined()
    await ui.unmount()
  })

  test('keeps days whose records were deleted', async ($, on) => {
    await start($, on, reading({ '2026-12-10': TASK }), { days: { '2026-12-02': BUSY } })
    const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
    expect(await ui.find({ type: 'Text', text: /^250k$/ })).toBeDefined()
    await ui.unmount()
  })

  test('says why when the records cannot be read', async ($, on) => {
    await start($, on, { exitCode: 127, stdout: '', stderr: 'env: python3: No such file or directory\n' })
    const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
    expect(await ui.find({ type: 'Text', text: /^Couldn't read your usage records$/ })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /env: python3/ })).toBeDefined()
    expect(await ui.find({ key: 'retry' })).toBeDefined()
    await ui.unmount()
  })
})

describe('the helpers', () => {
  test('lay the month out Sunday first', () => {
    const weeks = weeksOf('2026-12')
    expect(weeks.length).toBe(5)
    expect(weeks[0]).toEqual([null, null, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05'])
    expect(weeks[4]?.[4]).toBe('2026-12-31')
    expect(weeksOf('2027-02').flat().filter(Boolean).length).toBe(28)
    expect(shiftMonth('2026-12', 1)).toBe('2027-01')
    expect(shiftMonth('2027-01', -1)).toBe('2026-12')
  })

  test('shorten numbers and name models', () => {
    expect([0, 999, 1_460, 9960, 250_400, 999_600, 12_500_000].map(short)).toEqual(['0', '999', '1.5k', '10k', '250k', '1.0M', '12.5M'])
    expect(modelName('claude-opus-5-6')).toBe('Opus 5.6')
    expect(modelName('claude-haiku-4-5-20251001')).toBe('Haiku 4.5')
    expect(modelName('claude-sonnet-5')).toBe('Sonnet 5')
    expect(modelName('something-else')).toBe('something-else')
  })

  test('keep the fuller reading of a day', () => {
    expect(keepFullest({ a: BUSY }, { a: TASK, b: TASK })).toEqual({ a: BUSY, b: TASK })
    expect(keepFullest({ a: TASK }, { a: BUSY })).toEqual({ a: BUSY })
  })

  test('name a day in full', () => {
    expect(dayName('2026-12-23')).toBe('Wednesday, December 23')
  })

  test('brighten a day by its share of the busiest', () => {
    expect([1, 2_000, 2_100, 15_000, 15_100, 50_000, 50_100, 100_000].map(n => levelOf(n, 100_000))).toEqual([0, 0, 1, 1, 2, 2, 3, 3])
  })

  test('warn about a limit at 80 and 95 percent', () => {
    expect([79, 80, 94, 95, 100].map(limitNote)).toEqual(['', 'running low', 'running low', 'almost out', 'almost out'])
  })

  test('add neighbouring hours together for a tile', () => {
    const columns = tileColumns(BUSY)
    expect(columns.length).toBe(12)
    expect(columns[4]).toEqual([{ value: 200_000, color: COLOR.light }])
    expect(columns[10]).toEqual([{ value: 50_000, color: COLOR.light }])
  })

  test('draw one bar per model in an hour', () => {
    const svg = barShapes(hourColumns(BUSY), { x: 0, y: 0, width: 160, height: 90 })
    expect(svg.split(`fill="${MODEL_COLOR.opus}"`).length).toBe(2)
    expect(svg.split(`fill="${MODEL_COLOR.haiku}"`).length).toBe(2)
  })
})

describe('the glass', () => {
  const size = { tile: { width: 80, height: 88 }, margin: { x: 20, top: 14, bottom: 26 } }

  test('makes a busier day thicker and brighter', () => {
    const [quiet, some, busy, busiest] = GLASS.lit
    expect([quiet, some, busy, busiest].every((glass, index, all) => index === 0 || (glass.depth > all[index - 1]!.depth && glass.glow > all[index - 1]!.glow))).toBe(true)
  })

  test('draws every square, with a halo only behind used days', () => {
    const svg = boardSvg([[null, 0, 3, null, null, null, null]], size)
    expect(boardSize(1, size)).toEqual({ width: 600, height: 128 })
    expect(svg.split('fill="url(#lit3)"').length).toBe(2)
    expect(svg.split('fill="url(#clear)"').length + svg.split('fill="url(#smoked)"').length).toBe(7)
    expect(svg.split(`opacity="${GLASS.lit[3].glow}"`).length).toBe(2)
  })

  test('stays within what the app draws, and keeps to well-formed shapes', () => {
    const month = Array.from({ length: 6 }, () => Array.from({ length: 7 }, () => 3 as const))
    for (const svg of [boardSvg(month, size), slabSvg(hourColumns(BUSY), [{ at: 0, text: '12am' }], { width: 560, height: 218 }), tubeSvg(0, COLOR.light, 200), tubeSvg(140, COLOR.error, 200)]) {
      expect(svg.length < 131_072).toBe(true)
      expect(/NaN|undefined|Infinity|width="-|height="-/.test(svg)).toBe(false)
    }
  })
})
