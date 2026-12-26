import { barShapes } from './graph'
import type { Column, Label } from './graph'
import { COLOR, GLASS } from './theme'
import type { Glass } from './theme'

type Size = { width: number; height: number }
type Rect = Size & { x: number; y: number }

/** How much of a tile's place is left around its face, for the gap and the block's thickness. */
export const TILE = { side: 3.5, top: 3, bottom: 11, radius: 7 } as const

const n = (value: number) => String(Math.round(value * 10) / 10)

/**
 * A drawing at its size in pixels. It asks for twice that, so the app always
 * shrinks it to the full width of its place, and text laid over it stays put.
 */
const drawing = ({ width, height }: Size, defs: string, body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${n(width * 2)}" height="${n(height * 2)}" viewBox="0 0 ${n(width)} ${n(height)}"><defs>${defs}</defs>${body}</svg>`

const blur = (id: string, by: number) =>
  `<filter id="${id}" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="${by}"/></filter>`

const down = (id: string, stops: readonly (readonly [number, string, number?])[]) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">${stops.map(([at, color, opacity = 1]) => `<stop offset="${at}" stop-color="${color}" stop-opacity="${opacity}"/>`).join('')}</linearGradient>`

/** A window's reflection across an empty block, clear of its date. */
const GLEAM = `<linearGradient id="gleam" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="${GLASS.edge}" stop-opacity="0"/><stop offset="1" stop-color="${GLASS.edge}" stop-opacity=".15"/></linearGradient>`

const gleam = ({ x, y, width, height }: Rect) =>
  `<path d="M${n(x + width * 0.3)} ${n(y + height - 1)}L${n(x + width * 0.62)} ${n(y + height - 1)}L${n(x + width - 1)} ${n(y + height * 0.5)}L${n(x + width - 1)} ${n(y + height * 0.2)}Z" fill="url(#gleam)"/>`

/** The edge catches the light at the top left and loses it at the bottom right. */
const EDGE = `<linearGradient id="edge" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${GLASS.edge}" stop-opacity=".75"/><stop offset=".4" stop-color="${GLASS.edge}" stop-opacity=".16"/><stop offset="1" stop-color="${GLASS.edge}" stop-opacity=".3"/></linearGradient>`
const SHEEN = down('sheen', [[0, GLASS.edge, 0.34], [1, GLASS.edge, 0]])

const faceOf = (id: string, glass: Glass) => down(id, [[0, glass.top], [1, glass.bottom]])

const rect = ({ x, y, width, height }: Rect, radius: number, rest: string) =>
  `<rect x="${n(x)}" y="${n(y)}" width="${n(width)}" height="${n(height)}" rx="${radius}" ${rest}/>`

/** One block: its thickness, its face, the light along its edge and across its top. */
const block = (face: Rect, glass: Glass, fill: string, radius: number, sheen: number) => {
  const { x, y, width, height } = face

  return rect({ ...face, y: y + glass.depth }, radius, `fill="${glass.side}"`)
    + rect(face, radius, `fill="url(#${fill})"`)
    + rect({ x: x + 1.5, y: y + 1.5, width: width - 3, height: height * sheen }, radius - 1.5, 'fill="url(#sheen)"')
    + rect({ x: x + 0.5, y: y + 0.5, width: width - 1, height: height - 1 }, radius - 0.5, 'fill="none" stroke="url(#edge)"')
}

const faceIn = ({ x, y, width, height }: Rect): Rect => ({
  x: x + TILE.side, y: y + TILE.top, width: width - TILE.side * 2, height: height - TILE.top - TILE.bottom,
})

/** A square's light: 0 to 3 for a used day, null for unlit glass. */
export type Light = 0 | 1 | 2 | 3 | null
export type BoardSize = { tile: Size; margin: { x: number; top: number; bottom: number } }

export const boardSize = (rows: number, { tile, margin }: BoardSize): Size => ({
  width: tile.width * 7 + margin.x * 2,
  height: tile.height * rows + margin.top + margin.bottom,
})

/** The whole board in one drawing, so a day's glow falls on its neighbours. */
export const boardSvg = (weeks: readonly (readonly Light[])[], size: BoardSize) => {
  const tiles = weeks.flatMap((week, row) => week.map((light, column) => {
    const isClear = (row + column) % 2 === 1
    const face = faceIn({ x: size.margin.x + column * size.tile.width, y: size.margin.top + row * size.tile.height, ...size.tile })
    const glass: Glass = light === null ? (isClear ? GLASS.clear : GLASS.smoked) : GLASS.lit[light]

    return { face, glass, light, fill: light === null ? (isClear ? 'clear' : 'smoked') : `lit${light}` }
  }))
  const shadows = tiles.map(({ face, glass }) => rect({ ...face, y: face.y + glass.depth + 5 }, TILE.radius, '')).join('')
  const halos = tiles.filter(({ glass }) => glass.glow > 0).map(({ face, glass }) =>
    rect({ x: face.x - glass.depth / 2, y: face.y, width: face.width + glass.depth, height: face.height + glass.depth }, 12, `opacity="${glass.glow}"`)).join('')
  const lamps = tiles.filter(({ light }) => light !== null).map(({ face, glass }) =>
    `<ellipse cx="${n(face.x + face.width / 2)}" cy="${n(face.y + face.height + glass.depth - 1)}" rx="${n(face.width * 0.36)}" ry="2.2" opacity="${Math.min(1, glass.glow + 0.25)}"/>`).join('')

  return drawing(
    boardSize(weeks.length, size),
    [blur('wide', 13), blur('soft', 5), blur('tight', 1.6), EDGE, SHEEN, GLEAM, faceOf('clear', GLASS.clear), faceOf('smoked', GLASS.smoked), ...GLASS.lit.map((glass, index) => faceOf(`lit${index}`, glass))].join(''),
    `<g fill="${GLASS.shadow}" opacity=".55" filter="url(#soft)">${shadows}</g><g fill="${GLASS.lamp}" filter="url(#wide)">${halos}</g>${tiles.map(({ face, glass, fill, light }) => block(face, glass, fill, TILE.radius, 0.09) + (light === null ? gleam(face) : '')).join('')}<g fill="${GLASS.rim}" filter="url(#tight)">${lamps}</g>`,
  )
}

/** The block under the pointer: dark glass with a bright rim, the day's graph lit inside. */
export const openTileSvg = (day: string, columns: readonly Column[], tile: Size) => {
  const face = faceIn({ x: 0, y: 0, ...tile })
  const bars = barShapes(columns, { x: face.x + 8, y: face.y + 25, width: face.width - 16, height: face.height - 34 })

  return drawing(
    tile,
    [blur('glow', 3.2), blur('tight', 1.4), EDGE, SHEEN, faceOf('open', GLASS.open)].join(''),
    `${rect(face, TILE.radius, `fill="none" stroke="${GLASS.lamp}" stroke-width="5" filter="url(#glow)"`)}${block(face, GLASS.open, 'open', TILE.radius, 0.09)}${rect({ x: face.x + 0.75, y: face.y + 0.75, width: face.width - 1.5, height: face.height - 1.5 }, TILE.radius, `fill="none" stroke="${GLASS.rim}" stroke-width="1.5"`)}`
      + `<g filter="url(#glow)" opacity=".8">${bars.replaceAll(COLOR.light, GLASS.lamp)}</g>${bars}`
      + `<text x="${n(face.x + 8)}" y="${n(face.y + 17)}" font-family="system-ui, sans-serif" font-size="11.5" fill="${COLOR.text}">${day}</text>`,
  )
}

/** The slab above the board, with its graph lit along the foot. */
export const slabSvg = (columns: readonly Column[], labels: readonly Label[], size: Size) => {
  const face = { x: 4, y: 3, width: size.width - 8, height: size.height - 14 }
  const area = { x: face.x + 16, y: face.y + face.height * 0.52, width: face.width - 32, height: face.height * 0.48 - 30 }
  const bars = barShapes(columns, area)
  const foot = area.y + area.height
  const step = (area.width + 2) / columns.length

  return drawing(
    size,
    [
      blur('glow', 6), blur('soft', 5), EDGE, SHEEN, faceOf('slab', GLASS.slab),
      `<radialGradient id="room" cx="0" cy="0" r="1"><stop offset="0" stop-color="${GLASS.room}" stop-opacity=".22"/><stop offset=".7" stop-color="${GLASS.room}" stop-opacity="0"/></radialGradient>`,
      `<radialGradient id="warm" cx=".8" cy="1.1" r=".7"><stop offset="0" stop-color="${GLASS.lamp}" stop-opacity=".16"/><stop offset="1" stop-color="${GLASS.lamp}" stop-opacity="0"/></radialGradient>`,
    ].join(''),
    `${rect({ ...face, y: face.y + 8 }, 10, `fill="${GLASS.shadow}" opacity=".6" filter="url(#soft)"`)}${rect({ ...face, y: face.y + GLASS.slab.depth }, 10, `fill="${GLASS.slab.side}"`)}`
      + `${rect(face, 10, 'fill="url(#slab)"')}${rect(face, 10, 'fill="url(#room)"')}${rect(face, 10, 'fill="url(#warm)"')}`
      + `${rect({ x: face.x + 0.5, y: face.y + 0.5, width: face.width - 1, height: face.height - 1 }, 9.5, 'fill="none" stroke="url(#edge)"')}`
      + `<g filter="url(#glow)" opacity=".7">${bars}</g>${bars}`
      + `<rect x="${n(area.x)}" y="${n(foot)}" width="${n(area.width)}" height="1" fill="${GLASS.edge}" opacity=".18"/>`
      + labels.map(({ at, text }) => `<text x="${n(area.x + at * step)}" y="${n(foot + 16)}" font-family="system-ui, sans-serif" font-size="11" fill="${COLOR.supporting}">${text}</text>`).join(''),
  )
}

/** A glass tube, lit as far as the limit is used. */
export const tubeSvg = (percent: number, color: string, width: number) => {
  const height = 20
  const tube = { x: 4, y: 6, width: width - 8, height: 8 }
  const lit = { ...tube, x: tube.x + 1.5, y: tube.y + 1.5, width: Math.max(5, (tube.width - 3) * Math.min(100, Math.max(0, percent)) / 100), height: 5 }

  return drawing(
    { width, height },
    blur('glow', 3) + EDGE + SHEEN,
    `${rect(tube, 4, `fill="${GLASS.edge}" opacity=".08"`)}${percent > 0 ? rect(lit, 2.5, `fill="${color}" opacity=".75" filter="url(#glow)"`) + rect(lit, 2.5, `fill="${color}"`) : ''}`
      + `${rect({ ...tube, x: tube.x + 2, y: tube.y + 1, width: tube.width - 4, height: 3 }, 1.5, 'fill="url(#sheen)"')}${rect({ x: tube.x + 0.5, y: tube.y + 0.5, width: tube.width - 1, height: 7 }, 3.5, 'fill="none" stroke="url(#edge)"')}`,
  )
}

/** The room's light, behind everything: cool from the top left, warm from under the board. */
export const roomSvg = (size: Size) =>
  drawing(
    size,
    `<radialGradient id="cool"><stop offset="0" stop-color="${GLASS.room}" stop-opacity=".3"/><stop offset="1" stop-color="${GLASS.room}" stop-opacity="0"/></radialGradient><radialGradient id="warm"><stop offset="0" stop-color="${GLASS.lamp}" stop-opacity=".2"/><stop offset="1" stop-color="${GLASS.lamp}" stop-opacity="0"/></radialGradient>`,
    `<ellipse cx="${n(size.width * 0.1)}" cy="${n(size.height * 0.36)}" rx="${n(size.width * 0.62)}" ry="${n(size.height * 0.4)}" fill="url(#cool)"/><ellipse cx="${n(size.width * 0.8)}" cy="${n(size.height * 0.72)}" rx="${n(size.width * 0.6)}" ry="${n(size.height * 0.34)}" fill="url(#warm)"/>`,
  )
