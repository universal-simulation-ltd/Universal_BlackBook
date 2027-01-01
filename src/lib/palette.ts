// Category swatches.
//
// A category stores a swatch KEY ('amber'), never a hex value. Two reasons,
// and the second is the one that bites:
//
//  1. Every swatch is picked to clear 4.5:1 against the app's one background.
//     A free colour picker cannot promise that, and a category nobody can read
//     is worse than one with a colour they did not choose.
//  2. This app is dark-only TODAY. Storing hexes would bake that decision into
//     every user's saved data, so a light mode later would need a migration
//     over records we have no copy of — they live in the user's browser and
//     nowhere else. A key is re-resolvable; a hex is a one-way door.
//
// Tailwind is not consulted at runtime here: these are literal values because
// the chips are rendered with inline styles from user data, and Tailwind can
// only see class names it finds in the source at build time.

export interface Swatch {
  /** What a tag stores: a word for the first seven, a `#rrggbb` for the rest. */
  key: string
  /** The colour's name in the strings: `colour.<name>`. */
  name: string
  label: string
  /** The solid dot beside the category name. */
  dot: string
  /** Chip background — a low-alpha wash of the dot, so chips never shout. */
  bg: string
  /** Chip border. */
  border: string
  /** Chip text. Lighter than `dot`: the dot is a shape, this has to be read. */
  text: string
}

// In rainbow order (James, 2027-01-01: "Add rainbow colour options to tags"):
// red through violet, then pink, rose and slate.
//
// The six colours added that day (red, yellow, teal, blue, indigo, pink) are
// stored as their `#rrggbb`, not as a new key. Builds already on people's
// phones draw a key they do not know in amber, and reading a backup turns it
// into amber for good; a hex has been understood since the custom colour
// (2026-11-18), so a tag coloured here looks the same on an older phone.
export const SWATCHES: Swatch[] = [
  { key: '#dc2626', name: 'red', label: 'Red', dot: '#dc2626', bg: 'rgba(220,38,38,0.14)', border: 'rgba(220,38,38,0.38)', text: '#fca5a5' },
  { key: 'amber', name: 'amber', label: 'Amber', dot: '#fe8c01', bg: 'rgba(254,140,1,0.14)', border: 'rgba(254,140,1,0.38)', text: '#fdba74' },
  { key: '#facc15', name: 'yellow', label: 'Yellow', dot: '#facc15', bg: 'rgba(250,204,21,0.14)', border: 'rgba(250,204,21,0.38)', text: '#fde047' },
  { key: 'lime', name: 'lime', label: 'Lime', dot: '#a3e635', bg: 'rgba(163,230,53,0.14)', border: 'rgba(163,230,53,0.38)', text: '#bef264' },
  { key: 'emerald', name: 'emerald', label: 'Emerald', dot: '#34d399', bg: 'rgba(52,211,153,0.14)', border: 'rgba(52,211,153,0.38)', text: '#6ee7b7' },
  { key: '#2dd4bf', name: 'teal', label: 'Teal', dot: '#2dd4bf', bg: 'rgba(45,212,191,0.14)', border: 'rgba(45,212,191,0.38)', text: '#5eead4' },
  { key: 'sky', name: 'sky', label: 'Sky', dot: '#38bdf8', bg: 'rgba(56,189,248,0.14)', border: 'rgba(56,189,248,0.38)', text: '#7dd3fc' },
  { key: '#3b82f6', name: 'blue', label: 'Blue', dot: '#3b82f6', bg: 'rgba(59,130,246,0.14)', border: 'rgba(59,130,246,0.38)', text: '#93c5fd' },
  { key: '#6366f1', name: 'indigo', label: 'Indigo', dot: '#6366f1', bg: 'rgba(99,102,241,0.14)', border: 'rgba(99,102,241,0.38)', text: '#a5b4fc' },
  { key: 'violet', name: 'violet', label: 'Violet', dot: '#a78bfa', bg: 'rgba(167,139,250,0.14)', border: 'rgba(167,139,250,0.38)', text: '#c4b5fd' },
  { key: '#f472b6', name: 'pink', label: 'Pink', dot: '#f472b6', bg: 'rgba(244,114,182,0.14)', border: 'rgba(244,114,182,0.38)', text: '#f9a8d4' },
  { key: 'rose', name: 'rose', label: 'Rose', dot: '#f43f5e', bg: 'rgba(244,63,94,0.14)', border: 'rgba(244,63,94,0.38)', text: '#fda4af' },
  { key: 'slate', name: 'slate', label: 'Slate', dot: '#94a3b8', bg: 'rgba(148,163,184,0.14)', border: 'rgba(148,163,184,0.38)', text: '#cbd5e1' },
]

const BY_KEY = new Map(SWATCHES.map((s) => [s.key, s]))
/** Amber: what an unknown colour is drawn in, and the first seed tag's. */
const FALLBACK = BY_KEY.get('amber')!

/**
 * A colour of the person's own, `#rrggbb` (James, 2026-11-18: "have a
 * multicoloured dot that allows you to choose a custom colour"). The one
 * exception to keys-not-hexes above, chosen on purpose by the person: the chip
 * still runs its label through `accessibleColor` (TagChip), so the words stay
 * readable on either theme whatever was picked; only the dot and the arc are
 * the raw colour.
 */
const CUSTOM = /^#[0-9a-f]{6}$/i
export function isCustomColour(colour: unknown): colour is string {
  return typeof colour === 'string' && CUSTOM.test(colour)
}
/** A stored colour worth keeping: a swatch key or a custom `#rrggbb`. */
export function isTagColour(colour: unknown): colour is string {
  return typeof colour === 'string' && (BY_KEY.has(colour) || CUSTOM.test(colour))
}

/** A colour of the person's own choosing: a hex that is not one of the swatches. */
export function isOwnColour(colour: unknown): colour is string {
  return isCustomColour(colour) && !BY_KEY.has(colour.toLowerCase())
}

function customSwatch(hex: string): Swatch {
  const n = parseInt(hex.slice(1), 16)
  const rgb = `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`
  return { key: hex.toLowerCase(), name: '', label: hex, dot: hex, bg: `rgba(${rgb},0.14)`, border: `rgba(${rgb},0.38)`, text: hex }
}

/**
 * Never throws and never returns undefined. A category carrying an unknown
 * swatch — hand-edited, imported from a newer build, or written by a version
 * of this app that had a colour we since dropped — renders in amber rather
 * than crashing the list it appears in.
 */
export function swatch(key: string): Swatch {
  return BY_KEY.get(key) ?? BY_KEY.get(key.toLowerCase()) ?? (CUSTOM.test(key) ? customSwatch(key) : FALLBACK)
}

/**
 * The order a new tag's colour is picked in when nobody chose one: the seven
 * the app began with first, as it always was, then the six added later.
 */
const AUTO_ORDER = ['amber', 'rose', 'violet', 'sky', 'emerald', 'lime', 'slate']
const AUTO: Swatch[] = [...AUTO_ORDER.map((k) => BY_KEY.get(k)!), ...SWATCHES.filter((s) => !AUTO_ORDER.includes(s.key))]

/** The swatch to offer next, given what is already used. Falls back to cycling. */
export function nextSwatch(usedKeys: string[]): string {
  const unused = AUTO.find((s) => !usedKeys.includes(s.key))
  return (unused ?? AUTO[usedKeys.length % AUTO.length]).key
}
