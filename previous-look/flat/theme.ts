/**
 * The panel's design system. Usage is the only light on the board: squares are
 * near black, and a day turns ivory the more Claude wrote. Brass marks where you
 * are (today, the selected day) and nothing else.
 */
export const COLOR = {
  background: '#0f1012',
  surface: '#26282d',
  border: '#33353b',
  text: '#f3eee3',
  supporting: '#a8a296',
  muted: '#969184',
  ivory: '#efe8d8',
  brass: '#e3b04b',
  success: '#6fbf8b',
  warning: '#f08c3a',
  error: '#f0605a',
} as const

/** The two empty squares of the chessboard. */
export const SQUARES = ['#141517', '#26282d'] as const

/**
 * Usage from quiet to busy, each with the text that reads on it. Every level has
 * a shade for each of the two squares, so neighbours alike in use still alternate.
 */
export const LEVELS = [
  { squares: ['#413e35', '#4f4a40'], text: COLOR.text },
  { squares: ['#605a4d', '#6e6759'], text: COLOR.text },
  { squares: ['#a49b87', '#b7ae9a'], text: COLOR.background },
  { squares: ['#e2dac8', '#f3ecdc'], text: COLOR.background },
] as const

/** Checked together on the background for contrast and colour blindness. */
export const MODEL_COLOR = {
  sonnet: '#4a93c9',
  opus: '#d9663f',
  haiku: '#3f9f7c',
  fable: '#9a7fd6',
  other: '#8a8579',
} as const

/** Steps of 8, 16 and 24 pixels, in the panel's columns (across) and rows (down). */
export const ACROSS = { small: 1, medium: 2, large: 3 } as const
export const DOWN = { small: 0.4, medium: 0.8, large: 1.2 } as const

/** Roughly how many pixels a column and a row are, to size a drawing. */
export const CELL = { width: 7.6, height: 20 } as const
