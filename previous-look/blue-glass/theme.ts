/**
 * The panel's design system: a chessboard of glass blocks in a dark room. Usage is
 * a blue lamp behind the glass, so a busier day is a thicker block that glows more.
 * Blue means usage and nothing else; the models wear warm colors and green.
 */
export const COLOR = {
  background: '#0a0f18',
  surface: '#1d2735',
  border: '#2c3a4d',
  text: '#f2f7fc',
  supporting: '#bccadb',
  muted: '#9fb0c4',
  /** Lit marks: the bars inside a block, a limit's tube. */
  light: '#dff1ff',
  /** The selected day, where glass cannot be drawn. */
  accent: '#2f8fdc',
  success: '#5fc795',
  warning: '#f5a04a',
  error: '#ff7a78',
} as const

/** The two empty squares of the chessboard, where glass cannot be drawn (a terminal). */
export const SQUARES = ['#0f1520', '#1d2735'] as const

const DARK_TEXT = '#07131f'

/**
 * Usage from quiet to busy, each with the text that reads on it: the flat squares
 * of a terminal. `GLASS.lit` is the same scale in glass.
 */
export const LEVELS = [
  { squares: ['#17344f', '#1c3e5e'], text: COLOR.text },
  { squares: ['#1d5484', '#225f94'], text: COLOR.text },
  { squares: ['#62b4ea', '#78c1f1'], text: DARK_TEXT },
  { squares: ['#cfeaff', '#e6f5ff'], text: DARK_TEXT },
] as const

type Pane = { top: string; bottom: string; side: string; glow: number; depth: number }

/**
 * The glass. `top` and `bottom` are the face, see-through as #rrggbbaa; `side` is
 * the block's thickness, `depth` how many pixels of it show, `glow` its halo.
 */
export const GLASS = {
  /** Unlit squares: clear and smoked, the two colors of the chessboard. */
  clear: { top: '#c9dcf01a', bottom: '#8fa9c514', side: '#a9c3dd38', glow: 0, depth: 3 },
  smoked: { top: '#0f172280', bottom: '#060a1280', side: '#4f6a8833', glow: 0, depth: 3 },
  lit: [
    { top: '#1a456e80', bottom: '#1d528399', side: '#2f7ab8b3', glow: 0.14, depth: 4 },
    { top: '#1b5a92b3', bottom: '#1f69a8b8', side: '#3d98dcd9', glow: 0.3, depth: 5 },
    { top: '#93d2fbe0', bottom: '#57b2f0d9', side: '#2c7fc0e6', glow: 0.55, depth: 7 },
    { top: '#f4fbfff5', bottom: '#bfe6fff5', side: '#57b4f2', glow: 0.95, depth: 9 },
  ],
  /** The block under the pointer, dark so its graph can shine. */
  open: { top: '#121b28f7', bottom: '#0a0f18f7', side: '#3d98dc', glow: 0, depth: 6 },
  slab: { top: '#182231', bottom: '#0f1622', side: '#3c526b', glow: 0, depth: 5 },
  lamp: '#3aa8ff',
  rim: '#e6f5ff',
  edge: '#ffffff',
  shadow: '#000000',
  /** The cool light of the room, which draws the edges of unlit glass. */
  room: '#6f93bd',
  /** The date on an unlit block, light enough to read on the clearest of them. */
  date: '#e6eef7',
} as const satisfies Record<string, string | Pane | readonly Pane[]>

export type Glass = Pane

/** Checked together on the slab for contrast and colour blindness, and none of them blue. */
export const MODEL_COLOR = {
  sonnet: '#a07ce0',
  opus: '#e0603f',
  haiku: '#2fa37c',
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
