/**
 * The panel's design system: a chessboard of glass blocks in a dark room. Usage is
 * a lamp behind the glass, so a busier day is a thicker block that glows more.
 * Glass, light and depth carry the numbers; nothing glows for decoration alone.
 */
export const COLOR = {
  background: '#0b0d10',
  surface: '#26282d',
  border: '#33353b',
  text: '#f3eee3',
  supporting: '#c6c0b3',
  muted: '#aaa598',
  light: '#efe8d8',
  accent: '#e3b04b',
  success: '#6fbf8b',
  warning: '#f08c3a',
  error: '#f0605a',
} as const

/** The two empty squares of the chessboard, where glass cannot be drawn (a terminal). */
export const SQUARES = ['#141517', '#26282d'] as const

/**
 * Usage from quiet to busy, each with the text that reads on it: the flat squares
 * of a terminal. `GLASS.lit` is the same scale in glass.
 */
export const LEVELS = [
  { squares: ['#413e35', '#4f4a40'], text: COLOR.text },
  { squares: ['#605a4d', '#6e6759'], text: COLOR.text },
  { squares: ['#a49b87', '#b7ae9a'], text: COLOR.background },
  { squares: ['#e2dac8', '#f3ecdc'], text: COLOR.background },
] as const

type Pane = { top: string; bottom: string; side: string; glow: number; depth: number }

/**
 * The glass. `top` and `bottom` are the face, see-through as #rrggbbaa; `side` is
 * the block's thickness, `depth` how many pixels of it show, `glow` its halo.
 */
export const GLASS = {
  /** Unlit squares: clear and smoked, the two colors of the chessboard. */
  clear: { top: '#c9dbe61a', bottom: '#8fa6b514', side: '#a9c0cf38', glow: 0, depth: 3 },
  smoked: { top: '#11161b80', bottom: '#07090c80', side: '#5d707d33', glow: 0, depth: 3 },
  lit: [
    { top: '#5e431c80', bottom: '#6b4a1c99', side: '#8a642cb3', glow: 0.14, depth: 4 },
    { top: '#6b4818b3', bottom: '#80541cb8', side: '#b17c30d9', glow: 0.3, depth: 5 },
    { top: '#f0cd90e0', bottom: '#dca650d9', side: '#a8702ae6', glow: 0.55, depth: 7 },
    { top: '#fff6e2f5', bottom: '#ffd890f5', side: '#d6973a', glow: 0.95, depth: 9 },
  ],
  /** The block under the pointer, dark so its graph can shine. */
  open: { top: '#1a2027f7', bottom: '#0d1014f7', side: '#c98f3a', glow: 0, depth: 6 },
  slab: { top: '#1c2329', bottom: '#12161a', side: '#4a5b66', glow: 0, depth: 5 },
  lamp: '#ffb347',
  rim: '#fff3d6',
  edge: '#ffffff',
  shadow: '#000000',
  /** The cool light of the room, which draws the edges of unlit glass. */
  room: '#7fa3b8',
  /** The date on an unlit block, light enough to read on the clearest of them. */
  date: '#e9e4d8',
} as const satisfies Record<string, string | Pane | readonly Pane[]>

export type Glass = Pane

/** Checked together on the background for contrast and colour blindness. */
export const MODEL_COLOR = {
  sonnet: '#4a93c9',
  opus: '#d9663f',
  haiku: '#3f9f7c',
  fable: '#9a7fd6',
  other: '#8a8579',
} as const

/** Glass that is a plain box: a button, a keycap. */
export const FROST = { fill: '#ffffff14', edge: '#ffffff2e' } as const

/** Steps of 8, 16 and 24 pixels, in the panel's columns (across) and rows (down). */
export const ACROSS = { small: 1, medium: 2, large: 3 } as const
export const DOWN = { small: 0.4, medium: 0.8, large: 1.2 } as const

/** Roughly how many pixels a column and a row are, to size a drawing. */
export const CELL = { width: 7.6, height: 20 } as const
