import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Days, Limit, Usage } from '../types'
import { COLOR } from './theme'
import { keepFullest } from './usage'
import { drawPanel } from './view'

const PANE = { id: 'usage-chessboard', title: 'Usage', backgroundColor: COLOR.background } as const
const REFRESH_MS = 10 * 60 * 1000
const LIMIT_NAMES: Record<string, string> = { five_hour: '5-hour limit', seven_day: 'Weekly limit' }

const NOTHING_YET: Usage = { today: '', days: {}, limits: [], problem: '' }
const usage = atom({ plugin: 'usage-chessboard', key: 'usage' } as const, NOTHING_YET, { shape: 'usage-2' })
const month = atom({ plugin: 'usage-chessboard', key: 'month' } as const, '')
const kept = atom({ plugin: 'usage-chessboard', key: 'kept' } as const, '')

const readLimits = async ($: EngineInterface): Promise<Limit[]> => {
  const { rateLimits } = await $.session.usage()

  return rateLimits.flatMap(({ kind, percentUsed }) => {
    const name = LIMIT_NAMES[kind]

    return name ? [{ name, percent: Math.round(percentUsed) }] : []
  })
}

const refresh = async ($: EngineInterface) => {
  try {
    const ran = await $.process.run(['/usr/bin/env', 'python3', '-I', `${$.plugin.root}/scripts/daily_usage.py`], { timeoutMs: 60_000 })
    if (ran.exitCode !== 0) throw new Error(ran.stderr.trim().split('\n').pop() || `the reader stopped with code ${ran.exitCode}`)
    const fresh = JSON.parse(ran.stdout) as { today: string; days: Days }
    const days = keepFullest(((await $.store.get('days')) ?? {}) as Days, fresh.days)
    await $.store.set('days', days)
    const limits = await readLimits($).catch(() => [])
    await update($, usage, () => ({ today: fresh.today, days, limits, problem: '' }))
  } catch (error) {
    const problem = error instanceof Error ? error.message : String(error)
    await update($, usage, held => ({ ...held, problem }))
  }
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({ name: 'usage-chessboard', description: 'Show your month of Claude usage as a chessboard' })
    void $.ui.open(PANE)
    void refresh($)
    $.clock.every(REFRESH_MS, () => refresh($))

    return next(e)
  })

  on('turn.complete', async ($, e, next) => {
    void refresh($)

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
