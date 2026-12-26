/**
 * The panel's design system: a chessboard of glass blocks in a dark room. Usage is
 * a mint lamp behind the glass, so a busier day is a thicker block that glows more.
 * Mint means usage and nothing else, so no model wears green.
 */
export const COLOR = {
  background: '#0b1715',
  surface: '#1f332f',
  border: '#2e4b44',
  text: '#f3fbf9',
  supporting: '#bed9d2',
  muted: '#a2c1b9',
  /** Lit marks: the bars inside a block, a limit's tube. */
  light: '#e1fdf3',
  /** The selected day, where glass cannot be drawn. */
  accent: '#3ccf9b',
  success: '#5fc795',
  warning: '#f5a04a',
  error: '#ff7a78',
} as const

/** The two empty squares of the chessboard, where glass cannot be drawn (a terminal). */
export const SQUARES = ['#101f1d', '#1f332f'] as const

const DARK_TEXT = '#091d17'

/**
 * Usage from quiet to busy, each with the text that reads on it: the flat squares
 * of a terminal. `GLASS.lit` is the same scale in glass.
 */
export const LEVELS = [
  { squares: ['#184537', '#1d5141'], text: COLOR.text },
  { squares: ['#1b6a50', '#20785b'], text: COLOR.text },
  { squares: ['#6ce0b1', '#81e8be'], text: DARK_TEXT },
  { squares: ['#d3fbed', '#e8fdf5'], text: DARK_TEXT },
] as const

type Pane = { top: string; bottom: string; side: string; glow: number; depth: number }

/**
 * The glass. `top` and `bottom` are the face, see-through as #rrggbbaa; `side` is
 * the block's thickness, `depth` how many pixels of it show, `glow` its halo.
 */
export const GLASS = {
  /** Unlit squares: clear and smoked, the two colors of the chessboard. */
  clear: { top: '#ccede41a', bottom: '#93c1b414', side: '#add9cc38', glow: 0, depth: 3 },
  smoked: { top: '#10211d80', bottom: '#07111080', side: '#53847633', glow: 0, depth: 3 },
  lit: [
    { top: '#0d443099', bottom: '#0f5239a6', side: '#39ae85b3', glow: 0.14, depth: 4 },
    { top: '#0a5a3dcc', bottom: '#0c6847cc', side: '#49d09ed9', glow: 0.3, depth: 5 },
    { top: '#9bf3cfe0', bottom: '#62e5b1d9', side: '#37b588e6', glow: 0.55, depth: 7 },
    { top: '#f5fefaf5', bottom: '#c4fae4f5', side: '#63e6b2', glow: 0.95, depth: 9 },
  ],
  /** The block under the pointer, dark so its graph can shine. */
  open: { top: '#142622f7', bottom: '#0b1715f7', side: '#49d09e', glow: 0, depth: 6 },
  slab: { top: '#1a2f2b', bottom: '#10211e', side: '#40675d', glow: 0, depth: 5 },
  lamp: '#49f0b4',
  rim: '#e8fdf5',
  edge: '#ffffff',
  shadow: '#000000',
  /** The cool light of the room, which draws the edges of unlit glass. */
  room: '#75b7a6',
  /** The date on an unlit block, light enough to read on the clearest of them. */
  date: '#e7f6f2',
} as const satisfies Record<string, string | Pane | readonly Pane[]>

export type Glass = Pane

/** Checked together on the slab for contrast and colour blindness, and none of them green. */
export const MODEL_COLOR = {
  sonnet: '#a07ce0',
  opus: '#e0603f',
  haiku: '#3987e5',
  fable: '#c98a12',
  other: '#7d8ea3',
} as const

/** Glass that is a plain box: a button, a keycap. */
export const FROST = { fill: '#ffffff14', edge: '#ffffff2e' } as const

/** Steps of 8, 16 and 24 pixels, in the panel's columns (across) and rows (down). */
export const ACROSS = { small: 1, medium: 2, large: 3 } as const
export const DOWN = { small: 0.4, medium: 0.8, large: 1.2 } as const

/** Roughly how many pixels a column and a row are, to size a drawing. */
export const CELL = { width: 7.6, height: 20 } as const
