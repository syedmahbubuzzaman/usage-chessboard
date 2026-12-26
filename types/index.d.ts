/** Tokens written and replies finished, with the tokens of each local hour. */
export type ModelUse = { written: number; replies: number; hours: number[] }

export type Day = {
  prompts: number
  scheduled: number
  replies: number
  written: number
  models: Record<string, ModelUse>
}

export type Days = Record<string, Day>

export type Limit = { name: string; percent: number }

export type Usage = {
  /** The local date, `YYYY-MM-DD`; empty until the totals are read. */
  today: string
  days: Days
  limits: Limit[]
  /** Why the last read failed; empty when it worked. */
  problem: string
}

declare module 'claude-code' {
  interface PluginState {
    'usage-chessboard': {
      usage: Shaped<Usage>
      /** The month on show, `YYYY-MM`; empty for the current one. */
      month: string
      /** The day kept open by a click, `YYYY-MM-DD`; empty for none. */
      kept: string
    }
  }
}
