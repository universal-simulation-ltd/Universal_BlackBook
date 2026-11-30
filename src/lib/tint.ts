// A card's pastel (James, 2026-11-30: "Add a way to choose a pastel colour
// for the cards so some are easier to pick out. We could set it by tag colour
// by default and if 2 or 3 tags, mix those colours together and set as a
// pastel version").
//
// A card's `tint` is absent (follow its tags), 'none' (plain, whatever its
// tags), or a colour of its own: a swatch key or a `#rrggbb`. From its tags,
// one tag gives that tag's colour and two or three are mixed (the first three
// it carries); a card with no tags is plain. The colour is only ever drawn as
// a wash over the card's own background (index.css ▸ .bb-tint), so the text
// on it is the card's usual ink in Light and in Dark alike.

import { isTagColour, swatch, SWATCHES } from './palette'
import type { Tag } from './types'

export const NO_TINT = 'none'

/** The colours a card can be given, beyond its tags': the tag swatches, then three more pastels. */
export const TINTS: readonly string[] = [...SWATCHES.map((s) => s.key), '#facc15', '#f472b6', '#2dd4bf']

/** A stored tint worth keeping: 'none', a swatch key or a `#rrggbb`. */
export function isTint(v: unknown): v is string {
  return v === NO_TINT || isTagColour(v)
}

/** A stored tint, or undefined to follow the tags. */
export function toTint(v: unknown): string | undefined {
  return isTint(v) ? (v as string).toLowerCase() : undefined
}

function rgbOf(colour: string): [number, number, number] {
  const hex = swatch(colour).dot
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

/** The colours mixed: the average of each channel. */
export function mixRgb(colours: readonly string[]): [number, number, number] | null {
  if (!colours.length) return null
  const rgbs = colours.map(rgbOf)
  return [0, 1, 2].map((i) => Math.round(rgbs.reduce((sum, c) => sum + c[i], 0) / rgbs.length)) as [number, number, number]
}

/**
 * The colour a card is washed with, as "r, g, b", or null for a plain card.
 * `tags` are the card's own, in order (lists already left out).
 */
export function cardTint(tint: string | undefined, tags: readonly Pick<Tag, 'colour'>[]): string | null {
  if (tint === NO_TINT) return null
  const rgb = tint && isTagColour(tint) ? rgbOf(tint) : mixRgb(tags.slice(0, 3).map((t) => t.colour))
  return rgb ? rgb.join(', ') : null
}
