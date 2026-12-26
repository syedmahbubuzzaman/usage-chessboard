import type { EngineInterface, RenderInput } from 'claude-code'

import type { Day, Limit, Usage } from '../types'
import { barsSvg, barsText, dayColumn, hourColumns, tileColumns } from './graph'
import type { Column, Label } from './graph'
import { ACROSS, CELL, COLOR, DOWN, LEVELS, MODEL_COLOR, SQUARES } from './theme'
import { WEEKDAYS, byShare, count, dayName, familyOf, levelOf, limitNote, modelName, monthName, monthOf, shiftMonth, short, total, weeksOf } from './usage'

const HOURS: readonly Label[] = [{ at: 0, text: '12am' }, { at: 6, text: '6am' }, { at: 12, text: '12pm' }, { at: 18, text: '6pm' }]
const NO_USAGE = 'No Claude Code usage'

type Readout = {
  title: string
  day: Day
  facts: readonly string[]
  columns: readonly Column[]
  labels: readonly Label[]
}

export type Showing = {
  usage: Usage
  /** The month picked, `YYYY-MM`; empty for the current one. */
  month: string
  /** The day kept open, `YYYY-MM-DD`; empty for none. */
  kept: string
}

export type Actions = {
  retry: () => Promise<void>
  showMonth: (month: string) => Promise<void>
  toggleDay: (date: string) => Promise<void>
}

/** What the day was, in words that fit the tile. */
const tileNote = (day: Day, isNarrow = false) => {
  if (day.prompts > 0) return count(day.prompts, isNarrow ? 'ask' : 'prompt')
  if (day.scheduled > 0) return isNarrow ? 'auto' : 'scheduled'

  return isNarrow ? 'other' : count(day.replies, 'reply', 'replies')
}

const factsOf = (day: Day) => [
  day.prompts === 0 && day.scheduled > 0 ? count(day.scheduled, 'scheduled run') : count(day.prompts, 'prompt'),
  count(day.replies, 'reply', 'replies'),
]

const dayReadout = (date: string, day: Day | undefined): Readout => ({
  title: dayName(date),
  day: day ?? total([]),
  facts: day ? factsOf(day) : [NO_USAGE],
  columns: hourColumns(day),
  labels: HOURS,
})

export function drawPanel($: EngineInterface, e: RenderInput<'Pane'>, showing: Showing, actions: Actions) {
  const { Box, Text, Button } = $.ui.resolve(e)
  const { usage: { today, days, limits, problem }, month, kept } = showing
  const isTerminal = e.surface === 'terminal'

  if (e.props.placement === 'widget') {
    const now = days[today]

    return <Text>{now ? `Today: ${short(now.written)} tokens · ${tileNote(now)}` : 'Today: no usage yet'}</Text>
  }

  const edge = e.props.bodyColumns < 66 ? ACROSS.medium : ACROSS.large
  /** A terminal places whole cells; elsewhere a tenth of one keeps the margins even. */
  const grain = isTerminal ? 1 : 10
  const across = Math.max(7, Math.min(18, Math.floor(((e.props.bodyColumns - edge * 2) / 7) * grain) / grain))
  const down = Math.max(4, Math.round(across * (isTerminal ? 0.45 : 0.38) * grain) / grain)
  const boardWidth = across * 7
  const isNarrow = across < 10
  /** A hairline bar: a third of a row, or a whole one where rows do not divide. */
  const thin = isTerminal ? 1 : 0.3

  const graph = (columns: readonly Column[], alt: string, size: Parameters<typeof barsSvg>[1]) => {
    if (e.surface === 'terminal') return <Text color={COLOR.ivory}>{barsText(columns)}</Text>
    const { Svg } = $.ui.resolve(e)

    return <Svg source={barsSvg(columns, size)} alt={alt} />
  }

  const keycap = (key: string) => (
    <Box backgroundColor={COLOR.surface} paddingX={0.7}><Text color={COLOR.supporting} size="caption" mono>{key}</Text></Box>
  )

  const frame = (children: unknown[]) => (
    <Box flexDirection="column" paddingX={edge} paddingY={DOWN.medium} backgroundColor={COLOR.background}>
      <Box flexDirection="column" width={boardWidth}>{children as never}</Box>
    </Box>
  )

  if (!today) {
    return frame([
      <Text color={problem ? COLOR.error : COLOR.text} weight="medium">{problem ? "Couldn't read your usage records" : 'Reading your usage'}</Text>,
      <Text color={COLOR.supporting} size="footnote">{problem || 'This takes a moment the first time.'}</Text>,
      problem !== '' && (
        <Box marginTop={DOWN.medium}>
          <Button key="retry" plain label="Try again" onPress={actions.retry}>
            <Box backgroundColor={COLOR.surface} paddingX={ACROSS.medium} paddingY={isTerminal ? 0 : DOWN.small}><Text color={COLOR.text} size="footnote">Try again</Text></Box>
          </Button>
        </Box>
      ),
      <Box flexDirection="column" marginTop={DOWN.large}>
        {Array.from({ length: 5 }, (_, row) => (
          <Box flexDirection="row">
            {WEEKDAYS.map((_, column) => <Box width={across} height={down} backgroundColor={SQUARES[(row + column) % 2]} />)}
          </Box>
        ))}
      </Box>,
    ])
  }

  const shown = month || monthOf(today)
  const weeks = weeksOf(shown)
  const dates = weeks.flat().filter(date => date !== null)
  const past = dates.filter(date => date <= today)
  const used = dates.flatMap(date => days[date] ?? [])
  const sum = total(used)
  const busiest = Math.max(1, ...used.map(day => day.written))
  const hasEarlier = Object.keys(days).some(date => monthOf(date) < shown)
  const hasLater = shown < monthOf(today)

  const step = (key: 'earlier' | 'later', hotkey: string, by: number) => {
    const target = shiftMonth(shown, by)
    const { name } = monthName(target)

    return (
      <Button key={key} plain hotkey={hotkey} label={name} onPress={() => actions.showMonth(target)}>
        <Box flexDirection="row" gap={ACROSS.small} alignItems="center">
          {by < 0 && keycap(hotkey)}
          <Text color={COLOR.supporting} size="footnote">{name}</Text>
          {by > 0 && keycap(hotkey)}
        </Box>
      </Button>
    )
  }

  const readout = ({ title, day, facts, columns, labels }: Readout) => {
    const models = byShare(day)
    const room = isNarrow ? 3 : 4
    const share = (written: number) => Math.round((written / Math.max(1, day.written)) * 100)

    return (
      <Box flexDirection="column" width={boardWidth}>
        <Box flexDirection="row" justifyContent="space-between" alignItems="flex-end">
          <Box flexDirection="column">
            <Text color={COLOR.supporting} size="footnote">{title}</Text>
            <Box flexDirection="row" gap={ACROSS.small} alignItems="flex-end">
              <Text color={COLOR.text} size="title" weight="semibold" tabular>{short(day.written)}</Text>
              <Text color={COLOR.supporting} size="footnote">tokens written</Text>
            </Box>
          </Box>
          <Box flexDirection="column" alignItems="flex-end">
            {facts.map(fact => <Text color={COLOR.supporting} size="footnote" tabular>{fact}</Text>)}
          </Box>
        </Box>
        <Box flexDirection="row" gap={isTerminal ? 0 : 0.25} marginTop={DOWN.medium} height={thin}>
          {models.length === 0 && <Box flexGrow={1} height={thin} backgroundColor={COLOR.surface} />}
          {models.map(([id, use]) => (
            <Box width={0} minWidth={0.5} flexGrow={Math.max(1, share(use.written))} height={thin} backgroundColor={MODEL_COLOR[familyOf(id)]} />
          ))}
        </Box>
        <Box flexDirection="row" columnGap={ACROSS.medium} marginTop={DOWN.small} height={1}>
          {models.slice(0, room).map(([id, use]) => (
            <Box flexDirection="row" gap={0.8} alignItems="center" flexShrink={0}>
              <Box width={1} height={isTerminal ? 1 : 0.4} backgroundColor={MODEL_COLOR[familyOf(id)]} />
              <Text color={COLOR.text} size="caption">{modelName(id)}</Text>
              <Text color={COLOR.supporting} size="caption" tabular>{`${share(use.written)}%`}</Text>
            </Box>
          ))}
          {models.length > room && <Text color={COLOR.supporting} size="caption">{`+${models.length - room}`}</Text>}
        </Box>
        <Box marginTop={DOWN.medium}>
          {graph(columns, `Tokens written, ${title}`, { width: Math.round(boardWidth * CELL.width), height: 76, labels })}
        </Box>
      </Box>
    )
  }

  const { name, year } = monthName(shown)
  const wholeMonth: Readout = {
    title: hasLater ? 'Whole month' : 'This month',
    day: sum,
    facts: used.length > 0 ? [count(sum.prompts, 'prompt'), count(used.length, 'active day')] : [NO_USAGE],
    columns: dates.map(date => dayColumn(days[date])),
    labels: [1, 8, 15, 22, 29].filter(day => day <= dates.length).map(day => ({ at: day - 1, text: String(day) })),
  }

  const tile = (date: string | null, row: number, column: number) => {
    const shade = (row + column) % 2 as 0 | 1
    const square = SQUARES[shade]
    const number = date ? String(Number(date.slice(8))) : ''
    if (!date || date > today) {
      return (
        <Box width={across} height={down} paddingX={ACROSS.small} paddingY={DOWN.small} backgroundColor={square}>
          {date && <Text color={COLOR.muted} size="caption" tabular>{number}</Text>}
        </Box>
      )
    }

    const day = days[date]
    const level = day && LEVELS[levelOf(day.written, busiest)]
    const scope = `day-${date}`
    const isKept = date === kept
    const spoken = `${dayName(date)}, ${day ? `${short(day.written)} tokens written, ${tileNote(day)}` : NO_USAGE}`
    /** VS Code and phones draw a Button's label alone, so there the tile stays a drawing. */
    const pressable = (key: string, face: JSX.Element) =>
      e.surface === 'desktop' || isTerminal
        ? <Button key={`${key}-${date}`} plain label={spoken} onPress={() => actions.toggleDay(date)}>{face}</Button>
        : face

    const heading = (color: string) => (
      <Box flexDirection="row" gap={0.8} alignItems="center">
        <Text color={color} size="caption" tabular>{number}</Text>
        {date === today && (isTerminal
          ? <Text color={COLOR.brass}>■</Text>
          : <Box backgroundColor={COLOR.background} paddingX={0.25} paddingY={0.1}><Box width={0.8} height={0.3} backgroundColor={COLOR.brass} /></Box>)}
      </Box>
    )

    return (
      <Box position="relative" width={across} height={down} backgroundColor={level?.squares[shade] ?? square} hover={{ scope }}>
        {pressable('day', (
          <Box width={across} height={down} paddingX={ACROSS.small} paddingY={DOWN.small} flexDirection="column" justifyContent="space-between">
            {heading(level?.text ?? COLOR.muted)}
            {day && level && (
              <Box flexDirection="column">
                <Text color={level.text} weight="medium" wrap="truncate-end" tabular>{short(day.written)}</Text>
                <Text color={level.text} size="caption" wrap="truncate-end">{tileNote(day, isNarrow)}</Text>
              </Box>
            )}
          </Box>
        ))}
        <Box position="absolute" top={0} left={0} width={across} height={down} display={isKept ? 'flex' : 'none'} hover={isKept ? { scope } : { scope, display: 'flex' }} borderStyle="single" borderColor={COLOR.brass} backgroundColor={day ? COLOR.background : square}>
          {pressable('open', (
            <Box width={across - (isTerminal ? 2 : 0.3)} height={down - (isTerminal ? 2 : 0.1)} paddingX={isTerminal ? 0 : ACROSS.small - 0.15} paddingTop={isTerminal ? 0 : DOWN.small - 0.05} flexDirection="column" gap={isTerminal ? 0 : DOWN.small}>
              {heading(day ? COLOR.text : COLOR.muted)}
              {day && graph(tileColumns(day), `Tokens written through ${dayName(date)}`, {
                width: Math.round((across - 2.3) * CELL.width),
                height: Math.round((down - DOWN.small * 3 - 0.95) * CELL.height),
              })}
            </Box>
          ))}
        </Box>
      </Box>
    )
  }

  const meter = ({ name: label, percent }: Limit) => {
    const note = limitNote(percent)
    const color = percent >= 95 ? COLOR.error : percent >= 80 ? COLOR.warning : COLOR.ivory
    const wide = (boardWidth - ACROSS.large) / 2

    return (
      <Box flexDirection="column" width={wide} gap={isTerminal ? 0 : DOWN.small / 2}>
        <Box flexDirection="row" justifyContent="space-between">
          <Text color={COLOR.supporting} size="caption">{label}</Text>
          <Text color={note ? color : COLOR.text} size="caption" tabular>{note ? `${percent}%, ${note}` : `${percent}%`}</Text>
        </Box>
        <Box width="100%" height={isTerminal ? 1 : 0.2} backgroundColor={COLOR.surface}>
          <Box width={`${Math.max(0, Math.min(100, percent))}%`} height={isTerminal ? 1 : 0.2} backgroundColor={color} />
        </Box>
      </Box>
    )
  }

  return frame([
    <Box flexDirection="row" justifyContent="space-between" alignItems="center">
      <Box flexDirection="row" gap={ACROSS.small}>
        <Text color={COLOR.text} weight="medium">{name}</Text>
        <Text color={COLOR.supporting}>{year}</Text>
      </Box>
      <Box flexDirection="row" gap={ACROSS.medium}>
        {hasEarlier && step('earlier', '[', -1)}
        {hasLater && step('later', ']', 1)}
      </Box>
    </Box>,
    problem !== '' && <Text color={COLOR.warning} size="caption">{`Showing the last good reading. ${problem}`}</Text>,
    <Box position="relative" marginTop={DOWN.large} height={isTerminal ? 8 : 9.6}>
      {readout(past.includes(kept) ? dayReadout(kept, days[kept]) : wholeMonth)}
      {past.map(date => (
        <Box position="absolute" top={0} left={0} right={0} bottom={0} display="none" hover={{ scope: `day-${date}`, display: 'flex' }} backgroundColor={COLOR.background}>
          {readout(dayReadout(date, days[date]))}
        </Box>
      ))}
    </Box>,
    <Box flexDirection="row" marginTop={DOWN.medium}>
      {WEEKDAYS.map(weekday => <Box width={across} paddingX={ACROSS.small}><Text color={COLOR.muted} size="caption">{weekday.slice(0, 3)}</Text></Box>)}
    </Box>,
    <Box flexDirection="column" marginTop={DOWN.small}>
      {weeks.map((week, row) => <Box flexDirection="row">{week.map((date, column) => tile(date, row, column))}</Box>)}
    </Box>,
    limits.length > 0 && <Box flexDirection="row" gap={ACROSS.large} marginTop={DOWN.large}>{limits.map(meter)}</Box>,
  ])
}
