import type { EngineInterface, RenderInput } from 'claude-code'

import type { Day, Limit, Usage } from '../types'
import { boardSize, boardSvg, openTileSvg, roomSvg, slabSvg, tubeSvg } from './glass'
import type { BoardSize, Light } from './glass'
import { barsText, dayColumn, hourColumns, tileColumns } from './graph'
import type { Column, Label } from './graph'
import { ACROSS, CELL, COLOR, DOWN, FROST, GLASS, LEVELS, MODEL_COLOR, SQUARES } from './theme'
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

  /** Pixels as drawn, for the glass. */
  const boardPixels: BoardSize = {
    tile: { width: across * CELL.width, height: Math.max(88, across * CELL.width * 0.95) },
    margin: { x: edge * CELL.width, top: 14, bottom: 26 },
  }
  const slabPixels = { width: boardWidth * CELL.width, height: 218 }
  const panelWidth = boardWidth + edge * 2

  /** A drawing that fills the width of its place; the terminal has none. */
  const picture = (source: string, alt: string) => {
    if (e.surface === 'terminal') return null
    const { Svg } = $.ui.resolve(e)

    return <Svg source={source} alt={alt} />
  }

  const keycap = (key: string) => (
    <Box backgroundColor={isTerminal ? COLOR.surface : FROST.fill} paddingX={0.7}><Text color={COLOR.supporting} size="caption" mono>{key}</Text></Box>
  )

  const padded = (content: unknown) => <Box flexDirection="column" paddingX={edge}><Box flexDirection="column" width={boardWidth}>{content as never}</Box></Box>

  const frame = (children: unknown[]) => (
    <Box position="relative" flexDirection="column" backgroundColor={COLOR.background} overflow="hidden">
      {!isTerminal && (
        <Box position="absolute" top={0} left={0} width={panelWidth} flexDirection="column">
          {picture(roomSvg({ width: panelWidth * CELL.width, height: 860 }), 'Soft light behind the glass')}
        </Box>
      )}
      <Box position="relative" flexDirection="column" paddingY={DOWN.medium}>{children as never}</Box>
    </Box>
  )

  /**
   * The board's glass, with whatever `cell` draws over each square. The drawing sets
   * the height and the squares share it out in proportion, so the two line up
   * whatever a column or a row comes to in pixels.
   */
  const glassBoard = (lights: readonly (readonly Light[])[], alt: string, cell: (row: number, column: number) => JSX.Element | null) => {
    const { margin, tile: place } = boardPixels
    const part = (size: number) => <Box width={0} height={0} flexGrow={Math.round(size * 10)} />

    return (
      <Box position="relative" width={panelWidth} flexDirection="column">
        {picture(boardSvg(lights, boardPixels), alt)}
        <Box position="absolute" top={0} left={0} right={0} bottom={0} flexDirection="column">
          {part(margin.top)}
          {lights.map((week, row) => (
            <Box flexDirection="row" height={0} flexGrow={Math.round(place.height * 10)}>
              {part(margin.x)}
              {week.map((_, column) => <Box position="relative" width={0} flexGrow={Math.round(place.width * 10)}>{cell(row, column)}</Box>)}
              {part(margin.x)}
            </Box>
          ))}
          {part(margin.bottom)}
        </Box>
      </Box>
    )
  }

  const darkBoard = Array.from({ length: 5 }, () => WEEKDAYS.map(() => null))

  if (!today) {
    return frame([
      padded([
        <Text color={problem ? COLOR.error : COLOR.text} weight="medium">{problem ? "Couldn't open your usage totals" : 'Opening your usage'}</Text>,
        <Text color={COLOR.supporting} size="footnote">{problem || 'One moment.'}</Text>,
        problem !== '' && (
          <Box marginTop={DOWN.medium}>
            <Button key="retry" plain label="Try again" onPress={actions.retry}>
              <Box backgroundColor={isTerminal ? COLOR.surface : FROST.fill} {...(isTerminal ? {} : { borderStyle: 'round', borderColor: FROST.edge })} paddingX={ACROSS.medium} paddingY={isTerminal ? 0 : DOWN.small}><Text color={COLOR.text} size="footnote">Try again</Text></Box>
            </Button>
          </Box>
        ),
      ]),
      <Box marginTop={DOWN.medium} flexDirection="column">
        {isTerminal
          ? padded(darkBoard.map((week, row) => (
            <Box flexDirection="row">{week.map((_, column) => <Box width={across} height={down} backgroundColor={SQUARES[(row + column) % 2]} />)}</Box>
          )))
          : glassBoard(darkBoard, 'An empty board', () => null)}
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

    const words = (
      <Box flexDirection="column">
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
      </Box>
    )
    if (isTerminal) return <Box flexDirection="column" width={boardWidth}>{words}<Text color={COLOR.light}>{barsText(columns)}</Text></Box>

    return (
      <Box position="relative" width={boardWidth} flexDirection="column">
        {picture(slabSvg(columns, labels, slabPixels), `Tokens written, ${title}`)}
        <Box position="absolute" top={0} left={0} right={0} flexDirection="column" paddingX={ACROSS.large - 0.4} paddingTop={0.65}>{words}</Box>
      </Box>
    )
  }

  const { name, year } = monthName(shown)
  const wholeMonth: Readout = {
    title: hasLater ? 'Whole month' : 'This month',
    day: sum,
    facts: used.length > 0 ? [count(sum.prompts, 'prompt'), count(used.length, 'active day')] : [Object.keys(days).length > 0 ? NO_USAGE : 'Counting starts now'],
    columns: dates.map(date => dayColumn(days[date])),
    labels: [1, 8, 15, 22, 29].filter(day => day <= dates.length).map(day => ({ at: day - 1, text: String(day) })),
  }

  const lightOf = (date: string | null): Light => {
    const day = date && date <= today ? days[date] : undefined

    return day ? levelOf(day.written, busiest) : null
  }

  /** What a square says: its date, and what a used day came to. */
  const face = (date: string, color: string, size: { width: number; height: number }) => {
    const day = days[date]

    return (
      <Box width={size.width} height={size.height} flexDirection="column" justifyContent="space-between">
        <Box flexDirection="row" gap={0.8} alignItems="center">
          <Text color={color} size="caption" tabular>{String(Number(date.slice(8)))}</Text>
          {date === today && <Text color={color} size="caption" weight="semibold">{isNarrow ? '•' : 'today'}</Text>}
        </Box>
        {day && date <= today && (
          <Box flexDirection="column">
            <Text color={color} weight="semibold" wrap="truncate-end" tabular>{short(day.written)}</Text>
            <Text color={color} size="caption" wrap="truncate-end">{tileNote(day, isNarrow)}</Text>
          </Box>
        )}
      </Box>
    )
  }

  const spoken = (date: string) => {
    const day = days[date]

    return `${dayName(date)}, ${day ? `${short(day.written)} tokens written, ${tileNote(day)}` : NO_USAGE}`
  }

  /** VS Code and phones draw a Button's label alone, so there the square stays a drawing. */
  const pressable = (key: string, date: string, content: JSX.Element | null) =>
    e.surface === 'desktop' || isTerminal
      ? <Button key={`${key}-${date}`} plain label={spoken(date)} onPress={() => actions.toggleDay(date)}>{content as never}</Button>
      : content

  /** Over the glass: the words at rest and, under the pointer or kept open, a lit block lifted off the board. */
  const glassCell = (date: string | null) => {
    if (!date) return null
    const light = lightOf(date)
    const color = light === null ? GLASS.date : LEVELS[light].text
    const words = face(date, color, { width: across - 2, height: (boardPixels.tile.height - 27) / CELL.height })
    if (date > today) return <Box paddingLeft={1.3} paddingTop={0.42}>{words}</Box>
    const scope = `day-${date}`
    const isKept = date === kept

    return (
      <Box position="absolute" top={0} left={0} right={0} bottom={0} flexDirection="column" hover={{ scope }}>
        <Box paddingLeft={1.3} paddingTop={0.42}>{pressable('day', date, words)}</Box>
        <Box position="absolute" top={-0.15} left={0} right={0} flexDirection="column" display={isKept ? 'flex' : 'none'} hover={isKept ? { scope } : { scope, display: 'flex' }}>
          {pressable('open', date, picture(
            openTileSvg(String(Number(date.slice(8))), days[date] ? tileColumns(days[date]) : [], boardPixels.tile),
            `Tokens written through ${dayName(date)}`,
          ))}
        </Box>
      </Box>
    )
  }

  /** The same square flat, for the terminal. */
  const flatCell = (date: string | null, row: number, column: number) => {
    const shade = (row + column) % 2 as 0 | 1
    const light = lightOf(date)
    const square = light === null ? SQUARES[shade] : LEVELS[light].squares[shade]
    if (!date) return <Box width={across} height={down} backgroundColor={square} />
    const words = face(date, light === null ? COLOR.muted : LEVELS[light].text, { width: across - 2, height: down })
    const isKept = date === kept

    return (
      <Box width={across} height={down} paddingX={1} backgroundColor={isKept ? COLOR.accent : square} hover={{ scope: `day-${date}` }}>
        {date > today ? words : pressable('day', date, words)}
      </Box>
    )
  }

  const meter = ({ name: label, percent }: Limit) => {
    const note = limitNote(percent)
    const color = percent >= 95 ? COLOR.error : percent >= 80 ? COLOR.warning : COLOR.light
    const wide = (boardWidth - ACROSS.large) / 2

    return (
      <Box flexDirection="column" width={wide}>
        <Box flexDirection="row" justifyContent="space-between" paddingX={0.5}>
          <Text color={COLOR.supporting} size="caption">{label}</Text>
          <Text color={note ? color : COLOR.text} size="caption" tabular>{note ? `${percent}%, ${note}` : `${percent}%`}</Text>
        </Box>
        {isTerminal
          ? <Box width="100%" height={1} backgroundColor={COLOR.surface}><Box width={`${Math.max(0, Math.min(100, percent))}%`} height={1} backgroundColor={color} /></Box>
          : picture(tubeSvg(percent, color, wide * CELL.width), `${label}, ${percent}% used`)}
      </Box>
    )
  }

  return frame([
    padded([
      <Box flexDirection="row" justifyContent="space-between" alignItems="center" paddingX={isTerminal ? 0 : 0.5}>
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
      <Box position="relative" flexDirection="column" marginTop={DOWN.medium} {...(isTerminal ? { height: 8 } : {})}>
        {readout(past.includes(kept) ? dayReadout(kept, days[kept]) : wholeMonth)}
        {past.map(date => (
          <Box position="absolute" top={0} left={0} right={0} bottom={0} flexDirection="column" display="none" hover={{ scope: `day-${date}`, display: 'flex' }} {...(isTerminal ? { backgroundColor: COLOR.background } : {})}>
            {readout(dayReadout(date, days[date]))}
          </Box>
        ))}
      </Box>,
      <Box flexDirection="row" marginTop={DOWN.small}>
        {WEEKDAYS.map(weekday => <Box width={across} paddingX={isTerminal ? 1 : 1.3}><Text color={COLOR.supporting} size="caption">{weekday.slice(0, 3)}</Text></Box>)}
      </Box>,
    ]),
    isTerminal
      ? padded(weeks.map((week, row) => <Box flexDirection="row">{week.map((date, column) => flatCell(date, row, column))}</Box>))
      : glassBoard(weeks.map(week => week.map(lightOf)), `${name}, brighter where Claude wrote more`, (row, column) => glassCell(weeks[row]?.[column] ?? null)),
    limits.length > 0 && padded(<Box flexDirection="row" gap={ACROSS.large} {...(isTerminal ? { marginTop: 1 } : {})}>{limits.map(meter)}</Box>),
  ])
}
