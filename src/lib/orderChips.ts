/**
 * The Order by chips' own layout (James, 2026-12-14: "Allow user to reorder
 * filters and hide them like the nav, tap and hold to move and a hide space to
 * drag it to"): per row (To-do, Notes, People), the order the chips were
 * dragged into and the ones dropped on the bin. Kept in Tune's settings, so it
 * syncs and Reset to defaults forgets it.
 */
export interface ChipLayout {
  order: string[]
  hidden: string[]
}
export type OrderChips = Record<string, ChipLayout>

const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [])

/** From storage or another device: anything malformed dropped. */
export function normaliseOrderChips(raw: unknown): OrderChips {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  const out: OrderChips = {}
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!v || typeof v !== 'object') continue
    const r = v as Record<string, unknown>
    out[k] = { order: strings(r.order), hidden: strings(r.hidden) }
  }
  return out
}

/**
 * The chips on show, in their saved order, and the hidden ones. A chip the
 * app has since added goes where it is in the app's own list; one it has
 * dropped is ignored. Never hides every chip: the first then shows.
 */
export function arrangeChips<T extends string>(ids: readonly T[], saved: ChipLayout | undefined): { shown: T[]; hidden: T[] } {
  const known = new Set<string>(ids)
  const placed = (saved?.order ?? []).filter((x): x is T => known.has(x))
  const rest = ids.filter((x) => !placed.includes(x))
  // A new chip slots in after the one before it in the app's list.
  const all = [...placed]
  for (const x of rest) {
    const before = ids.slice(0, ids.indexOf(x)).reverse().find((y) => all.includes(y))
    all.splice(before ? all.indexOf(before) + 1 : 0, 0, x)
  }
  const gone = new Set(saved?.hidden ?? [])
  const shown = all.filter((x) => !gone.has(x))
  const hidden = all.filter((x) => gone.has(x))
  return shown.length ? { shown, hidden } : { shown: all.slice(0, 1), hidden: all.slice(1) }
}

/**
 * The default order's chip first, the rest as arranged (James, 2026-12-14:
 * "show the default one first"). A default that is hidden, or not on show,
 * leaves the row as it is.
 */
export function defaultFirst<T extends string>(shown: readonly T[], def: T | undefined): T[] {
  if (def === undefined || !shown.includes(def)) return [...shown]
  return [def, ...shown.filter((x) => x !== def)]
}
