/**
 * The Routines tab's Dinners view (James, 2026-12-20: "Dinners, which is
 * planning your dinners for each night of the week ... Next 10 days with
 * option for a routine menu (repeating) that provides the template for new
 * days (some days could be empty) but can still be easily changed").
 *
 * One list of entries, each a line of text:
 *   `menu:1` … `menu:7`   the repeating menu, Monday (1) to Sunday (7);
 *                         empty or absent, that night has nothing planned
 *   `menu2:1` … `menu2:7` Week 2's menu, when the menu runs over two weeks
 *                         (James, 2026-12-20: "Allow a week 1 and 2 to the
 *                         routine so it flicks between eg beef steak one week
 *                         and tuna steak the next")
 *   `rota`                present: the menu runs over two weeks; its text is
 *                         the Monday (YYYY-MM-DD) of a Week 1, and the weeks
 *                         take turns from there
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

const ID = /^(menu:[1-7]|menu2:[1-7]|rota|night:\d{4}-\d{2}-\d{2})$/
export const ROTA_ID = 'rota'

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

/** A menu night's id: Week 1's (`menu:`) or Week 2's (`menu2:`). */
export const menuId = (weekday: number, week: 1 | 2 = 1) => `${week === 2 ? 'menu2' : 'menu'}:${weekday}`
export const nightId = (at: Date) => `night:${nightKey(at)}`

/** The Monday of a night's week, at local midnight. */
export function mondayOf(at: Date): Date {
  return new Date(at.getFullYear(), at.getMonth(), at.getDate() - (isoWeekday(at) - 1))
}

/** The Monday a two-week menu counts from, or null when it is one week. */
export function rotaStart(dinners: Dinner[]): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dinners.find((d) => d.id === ROTA_ID)?.text ?? '')
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null
}

/** Which menu week a night falls in: 1, or 2 on alternate weeks of a two-week menu. */
export function weekOf(dinners: Dinner[], at: Date): 1 | 2 {
  const start = rotaStart(dinners)
  if (!start) return 1
  // Whole weeks between the two Mondays; rounded, so a clock change between them cannot tip it.
  const weeks = Math.round((mondayOf(at).getTime() - mondayOf(start).getTime()) / (7 * 86_400_000))
  return ((weeks % 2) + 2) % 2 === 0 ? 1 : 2
}

/** What a night shows: its own plan, else the menu's (its week's, on a two-week menu); and which it is. */
export function dinnerOn(dinners: Dinner[], at: Date): { text: string; own: boolean; menu: string; week: 1 | 2 } {
  const byId = new Map(dinners.map((d) => [d.id, d]))
  const week = weekOf(dinners, at)
  const menu = byId.get(menuId(isoWeekday(at), week))?.text ?? ''
  const own = byId.get(nightId(at))
  return own ? { text: own.text, own: true, menu, week } : { text: menu, own: false, menu, week }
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
