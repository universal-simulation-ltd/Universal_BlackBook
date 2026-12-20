/**
 * The Routines tab's Dinners view (James, 2026-12-20: "Dinners, which is
 * planning your dinners for each night of the week ... Next 10 days with
 * option for a routine menu (repeating) that provides the template for new
 * days (some days could be empty) but can still be easily changed").
 *
 * One list of entries, each a line of text:
 *   `menu:1` … `menu:7`   the repeating menu, Monday (1) to Sunday (7);
 *                         empty or absent, that night has nothing planned
 *   `night:YYYY-MM-DD`    one night's own plan, over the menu's; its text
 *                         empty means "nothing that night" even when the
 *                         menu has something
 * A night with no entry of its own shows the menu's dinner for its weekday.
 * Entries are kept as the vault's other collections are (id + updatedAt), so
 * they sync and merge the same way. Nights gone by are dropped on load.
 */
export interface Dinner {
  id: string
  text: string
  updatedAt: number
}

export const DINNER_LIMITS = { entries: 1_000, text: 300 }
/** Nights on show from tonight, before "Plan further ahead". */
export const DINNER_NIGHTS = 10
/** Each "Plan further ahead" shows this many more. */
export const DINNER_MORE = 7

const ID = /^(menu:[1-7]|night:\d{4}-\d{2}-\d{2})$/

/** A night's key in local time: 2026-12-20. */
export function nightKey(at: Date): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${at.getFullYear()}-${p(at.getMonth() + 1)}-${p(at.getDate())}`
}

/** Monday 1 … Sunday 7. */
export function isoWeekday(at: Date): number {
  return ((at.getDay() + 6) % 7) + 1
}

/** `count` nights from the day of `now`, at local midnight. */
export function nightsFrom(now: number, count: number): Date[] {
  const start = new Date(now)
  start.setHours(0, 0, 0, 0)
  return Array.from({ length: count }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i))
}

export const menuId = (weekday: number) => `menu:${weekday}`
export const nightId = (at: Date) => `night:${nightKey(at)}`

/** What a night shows: its own plan, else the menu's; and which it is. */
export function dinnerOn(dinners: Dinner[], at: Date): { text: string; own: boolean; menu: string } {
  const byId = new Map(dinners.map((d) => [d.id, d]))
  const menu = byId.get(menuId(isoWeekday(at)))?.text ?? ''
  const own = byId.get(nightId(at))
  return own ? { text: own.text, own: true, menu } : { text: menu, own: false, menu }
}

function toDinner(raw: unknown): Dinner | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  if (typeof r.id !== 'string' || !ID.test(r.id)) return null
  if (typeof r.text !== 'string') return null
  const updatedAt = typeof r.updatedAt === 'number' && Number.isFinite(r.updatedAt) ? r.updatedAt : 0
  return { id: r.id, text: r.text.slice(0, DINNER_LIMITS.text), updatedAt }
}

/** A stored or synced list, read safely: bad entries dropped, ids once each. */
export function toDinners(raw: unknown): Dinner[] {
  if (!Array.isArray(raw)) return []
  const out: Dinner[] = []
  const seen = new Set<string>()
  for (const r of raw.slice(0, DINNER_LIMITS.entries)) {
    const x = toDinner(r)
    if (x && !seen.has(x.id)) {
      out.push(x)
      seen.add(x.id)
    }
  }
  return out
}

/** Without the nights before yesterday: they are gone, and only take room. */
export function pruneDinners(dinners: Dinner[], now: number): Dinner[] {
  const from = new Date(now)
  from.setDate(from.getDate() - 1)
  const keep = nightKey(from)
  const out = dinners.filter((d) => !d.id.startsWith('night:') || d.id.slice(6) >= keep)
  return out.length === dinners.length ? dinners : out
}

/** Two lists as one (signing in, a backup file): every entry, the later edit where both have it. */
export function mergeDinners(online: Dinner[], local: Dinner[]): Dinner[] {
  const out = [...online]
  const index = new Map(out.map((d, i) => [d.id, i]))
  for (const d of local) {
    const at = index.get(d.id)
    if (at === undefined) {
      index.set(d.id, out.length)
      out.push(d)
    } else if (d.updatedAt > out[at].updatedAt) {
      out[at] = d
    }
  }
  return out
}
