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
 *
 * What goes with a dinner (James, 2027-01-02: "I put in burgers but I want to
 * add sweetcorn as a part of the meal") is its `items`, and the dinner or any
 * of them can be marked to buy, which puts it on the shopping list
 * (`shoppingList`). The list is read off the nights, never kept: ticking
 * something there marks it `got` on each night it is for. Any change to a
 * night showing the menu's dinner gives that night its own copy, so a tick
 * never reaches the menu, which comes round again next week.
 *
 * On screen they are Meals since later that day (James: "rename as meals and
 * be able to have multiple meals in a day"); the names here and in the vault
 * stay, as older builds and saved defaults read them. A day's other meals are
 * its entry's `more`. ⚠️ Never an id of their own: an older build drops an id
 * it does not know, and the merge would take that for a deletion.
 */
export interface DinnerItem {
  id: string
  text: string
  /** On the shopping list. */
  buy?: true
  /** Bought. Only with `buy`. */
  got?: true
}

/** What is eaten: the dinner, what goes with it, and the shopping marks. */
export interface OneMeal {
  text: string
  buy?: true
  got?: true
  items?: DinnerItem[]
}

/** A day's first meal, and any others after it, in the order they were added. */
export interface Meal extends OneMeal {
  more?: (OneMeal & { id: string })[]
}

export interface Dinner extends Meal {
  id: string
  updatedAt: number
}

export const DINNER_LIMITS = { entries: 1_000, text: 300, items: 30, more: 7 }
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

/** One line, no doubled spaces, no longer than a dinner may be. */
export const cleanDinner = (text: string) => text.trim().replace(/\s+/g, ' ').slice(0, DINNER_LIMITS.text)

/**
 * The meals in an entry (or anything like one), with nothing empty kept: no
 * name, no meal. The first one rubbed out, the next takes its place.
 */
export function mealOf(from: Partial<Meal> | undefined): Meal {
  const first = oneMeal(from)
  const more = (from?.more ?? []).map((m) => ({ id: m.id, ...oneMeal(m) })).filter((m) => m.text).slice(0, DINNER_LIMITS.more)
  if (first.text) return { ...first, ...(more.length ? { more } : {}) }
  if (!more.length) return { text: '' }
  const { id: _id, ...next } = more[0]
  void _id
  return { ...next, ...(more.length > 1 ? { more: more.slice(1) } : {}) }
}

/** Each meal of a day, the first with no id. */
export function mealsOf({ more, ...first }: Meal): (OneMeal & { id?: string })[] {
  return first.text ? [first, ...(more ?? [])] : []
}

/** The day with one of its meals changed: the first (no id), or one after it. */
export function withOneMeal(day: Meal, id: string | undefined, change: (m: OneMeal) => OneMeal): Meal {
  if (id) return { ...day, more: day.more?.map((m) => (m.id === id ? { ...change(m), id } : m)) }
  const { more, ...first } = day
  return { ...change(first), ...(more ? { more } : {}) }
}

function oneMeal(from: Partial<OneMeal> | undefined): OneMeal {
  const text = cleanDinner(from?.text ?? '')
  if (!text) return { text: '' }
  const items = (from?.items ?? [])
    .map((i): DinnerItem => ({ id: i.id, text: cleanDinner(i.text), ...marks(i) }))
    .filter((i) => i.text)
    .slice(0, DINNER_LIMITS.items)
  return { text, ...marks(from), ...(items.length ? { items } : {}) }
}

const marks = (x: { buy?: boolean; got?: boolean } | undefined): { buy?: true; got?: true } =>
  x?.buy ? { buy: true, ...(x.got ? { got: true as const } : {}) } : {}

/** The same dinner, with the same things and the same ones to buy. What is bought already is not a difference. */
export function sameMeal(a: Meal, b: Meal): boolean {
  const key = (day: Meal) => JSON.stringify(mealsOf(day).map((m) => [m.text, Boolean(m.buy), (m.items ?? []).map((i) => [i.text, Boolean(i.buy)])]))
  return key(a) === key(b)
}

/** What a night shows: its own plan, else the menu's (its week's, on a two-week menu); and which it is. */
export function dinnerOn(dinners: Dinner[], at: Date): { text: string; own: boolean; menu: string; week: 1 | 2; meal: Meal; menuMeal: Meal } {
  const byId = new Map(dinners.map((d) => [d.id, d]))
  const week = weekOf(dinners, at)
  const menuMeal = mealOf(byId.get(menuId(isoWeekday(at), week)))
  const own = byId.get(nightId(at))
  const meal = own ? mealOf(own) : menuMeal
  return { text: meal.text, own: Boolean(own), menu: menuMeal.text, week, meal, menuMeal }
}

/**
 * The list with one entry's meal changed. A menu night left empty is no entry
 * at all; an empty night of its own stays, and means nothing that night.
 * Returns the same list when nothing changed.
 */
export function withMeal(dinners: Dinner[], id: string, next: Meal, now: number): Dinner[] {
  const meal = mealOf(next)
  const was = dinners.find((d) => d.id === id)
  if (!meal.text && !id.startsWith('night:')) return was ? dinners.filter((d) => d.id !== id) : dinners
  if (was && JSON.stringify(mealOf(was)) === JSON.stringify(meal)) return dinners
  const entry: Dinner = { id, ...meal, updatedAt: now }
  return was ? dinners.map((d) => (d.id === id ? entry : d)) : [...dinners, entry]
}

/**
 * A day cleared (James, 2027-01-02: "a clear button to remove any info
 * added"): it has nothing on it, whatever the menu says. With nothing in the
 * menu for it either, it is as if never planned.
 */
export function withoutMeals(dinners: Dinner[], id: string, menu: Meal, now: number): Dinner[] {
  if (id.startsWith('night:') && menu.text) return withMeal(dinners, id, { text: '' }, now)
  return dinners.some((d) => d.id === id) ? dinners.filter((d) => d.id !== id) : dinners
}

/** One entry put back as it was (Undo), or gone again if there was none. */
export function withEntry(dinners: Dinner[], id: string, was: Dinner | null, now: number): Dinner[] {
  const rest = dinners.filter((d) => d.id !== id)
  return was ? [...rest, { ...was, updatedAt: now }] : rest
}

/** One thing to buy, for every night on show that needs it. */
export interface ShoppingLine {
  key: string
  text: string
  /** Bought for all of its nights. */
  got: boolean
  nights: Date[]
}

const shoppingKey = (text: string) => cleanDinner(text).toLocaleLowerCase()

/** What is marked to buy over these nights, once each, in the order it is needed. */
export function shoppingList(dinners: Dinner[], nights: Date[]): ShoppingLine[] {
  const out = new Map<string, ShoppingLine>()
  for (const at of nights) {
    const { meal } = dinnerOn(dinners, at)
    for (const x of mealsOf(meal).flatMap((m) => [m, ...(m.items ?? [])])) {
      if (!x.buy || !x.text) continue
      const key = shoppingKey(x.text)
      const line = out.get(key)
      if (!line) out.set(key, { key, text: x.text, got: Boolean(x.got), nights: [at] })
      else {
        line.got = line.got && Boolean(x.got)
        if (line.nights[line.nights.length - 1] !== at) line.nights.push(at)
      }
    }
  }
  return [...out.values()]
}

/** One line of the shopping list bought, or not, on each of these nights that has it. */
export function withGot(dinners: Dinner[], nights: Date[], key: string, got: boolean, now: number): Dinner[] {
  let out = dinners
  for (const at of nights) {
    const { meal } = dinnerOn(out, at)
    const tick = <T extends { text: string; buy?: true; got?: true }>(x: T): T => {
      if (!x.buy || shoppingKey(x.text) !== key) return x
      const { got: _g, ...rest } = x
      void _g
      return (got ? { ...rest, got: true } : rest) as T
    }
    const tickAll = <T extends OneMeal>(m: T): T => ({ ...tick(m), ...(m.items ? { items: m.items.map(tick) } : {}) })
    const next: Meal = { ...tickAll(meal), ...(meal.more ? { more: meal.more.map(tickAll) } : {}) }
    if (JSON.stringify(next) !== JSON.stringify(meal)) out = withMeal(out, nightId(at), next, now)
  }
  return out
}

/**
 * The plan as a message to paste into a chat (James, 2027-01-02: "so I can
 * copy it into a WhatsApp chat"): a line a night, the ones with nothing
 * planned left out; a day of several meals has a line for each under it.
 * `*…*` is WhatsApp's bold.
 */
export function dinnersText(dinners: Dinner[], nights: Date[], heading: string, day: (at: Date) => string): string {
  const rows = nights.flatMap((at) => {
    const { meal } = dinnerOn(dinners, at)
    const lines = mealsOf(meal).map((m) => [m.text, ...(m.items ?? []).map((i) => i.text)].join(', '))
    if (lines.length < 2) return lines.map((l) => `*${day(at)}:* ${l}`)
    return [`*${day(at)}:*`, ...lines.map((l) => `- ${l}`)]
  })
  return rows.length ? [`*${heading}*`, ...rows].join('\n') : ''
}

/** The shopping list the same way: only what is still to buy. */
export function shoppingText(list: ShoppingLine[], heading: string): string {
  const rows = list.filter((x) => !x.got).map((x) => `- ${x.text}`)
  return rows.length ? [`*${heading}*`, ...rows].join('\n') : ''
}

function toDinner(raw: unknown): Dinner | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  if (typeof r.id !== 'string' || !ID.test(r.id)) return null
  if (typeof r.text !== 'string') return null
  const updatedAt = typeof r.updatedAt === 'number' && Number.isFinite(r.updatedAt) ? r.updatedAt : 0
  const items = toItems(r.items)
  const more = toMore(r.more)
  return {
    id: r.id,
    text: r.text.slice(0, DINNER_LIMITS.text),
    ...marks({ buy: r.buy === true, got: r.got === true }),
    ...(items.length ? { items } : {}),
    ...(more.length ? { more } : {}),
    updatedAt,
  }
}

function toMore(raw: unknown): NonNullable<Meal['more']> {
  if (!Array.isArray(raw)) return []
  const out: NonNullable<Meal['more']> = []
  // Each is read as an item is, and then for what goes with it.
  for (const v of raw.slice(0, DINNER_LIMITS.more)) {
    const [m] = toItems([v])
    if (!m || out.some((x) => x.id === m.id)) continue
    const items = toItems((v as Record<string, unknown>).items)
    out.push({ ...m, ...(items.length ? { items } : {}) })
  }
  return out
}

function toItems(raw: unknown): DinnerItem[] {
  if (!Array.isArray(raw)) return []
  const out: DinnerItem[] = []
  for (const v of raw.slice(0, DINNER_LIMITS.items)) {
    if (!v || typeof v !== 'object') continue
    const r = v as Record<string, unknown>
    if (typeof r.id !== 'string' || !r.id || out.some((i) => i.id === r.id) || typeof r.text !== 'string' || !r.text.trim()) continue
    out.push({ id: r.id, text: r.text.slice(0, DINNER_LIMITS.text), ...marks({ buy: r.buy === true, got: r.got === true }) })
  }
  return out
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
