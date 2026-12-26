import { atom, read, update } from 'claude-code'
import type { EngineInterface, PromptOrigin, Register } from 'claude-code'

import type { Days, Limit, Usage } from '../types'
import { COLOR } from './theme'
import { addEvent, keepFullest, localTime } from './usage'
import type { Event } from './usage'
import { drawPanel } from './view'

const PANE = { id: 'usage-chessboard', title: 'Usage', backgroundColor: COLOR.background } as const
const REFRESH_MS = 10 * 60 * 1000
const WRITE_TRIES = 20
const LIMIT_NAMES: Record<string, string> = { five_hour: '5-hour limit', seven_day: 'Weekly limit' }
/** Prompts the person sent, by where they came in from. Notifications and other sessions' messages are not theirs. */
const OWN_PROMPTS: readonly PromptOrigin['kind'][] = ['composer', 'bridge', 'sdk', 'unclassified']

const NOTHING_YET: Usage = { today: '', days: {}, limits: [], problem: '' }
const usage = atom({ plugin: 'usage-chessboard', key: 'usage' } as const, NOTHING_YET, { shape: 'usage-3' })
const month = atom({ plugin: 'usage-chessboard', key: 'month' } as const, '')
const kept = atom({ plugin: 'usage-chessboard', key: 'kept' } as const, '')

const reasonOf = (error: unknown) => (error instanceof Error ? error.message : String(error))

const readLimits = async ($: EngineInterface): Promise<Limit[]> => {
  const { rateLimits } = await $.session.usage()

  return rateLimits.flatMap(({ kind, percentUsed }) => {
    const name = LIMIT_NAMES[kind]

    return name ? [{ name, percent: Math.round(percentUsed) }] : []
  })
}

/** Changes the saved totals. Sessions share them, so a write that another session beat starts again from its result. */
const changeTotals = async ($: EngineInterface, change: (days: Days) => Days) => {
  for (let tries = 0; tries < WRITE_TRIES; tries++) {
    const { value, version } = await $.store.get('counted', { isVersioned: true })
    const { isSet } = await $.store.set('counted', change((value ?? {}) as Days), { ifVersion: version })
    if (isSet) return
  }
  throw new Error('Other sessions kept the totals busy, so a reply was not counted.')
}

/** Version 0.1 kept its totals under `days`. Whatever it knew of a day that is not counted here is carried over. */
const carryOver = async ($: EngineInterface) => {
  const old = (await $.store.get('days')) as Days | undefined
  if (old) await changeTotals($, days => keepFullest(days, old))
}

const refresh = async ($: EngineInterface) => {
  try {
    const { date } = localTime(await $.clock.now())
    const days = ((await $.store.get('counted')) ?? {}) as Days
    const limits = await readLimits($).catch(() => [])
    await update($, usage, () => ({ today: date, days, limits, problem: '' }))
  } catch (error) {
    await update($, usage, held => ({ ...held, problem: reasonOf(error) }))
  }
}

/** Counting never gets in the way of the reply or the prompt it counts. */
const count = async ($: EngineInterface, event: Event) => {
  try {
    const at = await $.clock.now()
    await changeTotals($, days => addEvent(days, at, event))
    void refresh($)
  } catch (error) {
    await update($, usage, held => ({ ...held, problem: reasonOf(error) }))
  }
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({ name: 'usage-chessboard', description: 'Show your month of Claude usage as a chessboard' })
    void $.ui.open(PANE)
    void carryOver($).catch(() => undefined).then(() => refresh($))
    $.clock.every(REFRESH_MS, () => refresh($))

    return next(e)
  })

  on('prompt.submit', async ($, e, next) => {
    const entered = await next(e)
    if (entered.drop === undefined) {
      if (OWN_PROMPTS.includes(e.origin.kind)) await count($, { kind: 'prompts' })
      if (e.origin.kind === 'scheduled-trigger') await count($, { kind: 'scheduled' })
    }

    return entered
  }).catch((_, e, next) => next(e))

  on('turn.complete', async ($, e, next) => {
    if (e.usage && e.usage.output_tokens > 0) await count($, { kind: 'reply', model: e.usage.model, written: e.usage.output_tokens })

    return next(e)
  })

  on('command.run', { command: 'usage-chessboard' }, async $ => {
    await $.ui.open(PANE)
    void refresh($)

    return { text: 'Usage chessboard opened.' }
  })

  on('ui.render', { component: 'Pane', requestId: 'usage-chessboard' }, async ($, e) =>
    drawPanel($, e, { usage: await read($, usage), month: await read($, month), kept: await read($, kept) }, {
      retry: () => refresh($),
      showMonth: async target => {
        await update($, kept, () => '')
        await update($, month, () => target)
      },
      toggleDay: async date => {
        await update($, kept, held => (held === date ? '' : date))
      },
    }))
}
