import { currentT } from '../i18n'
import type { Contact } from './types'
import { formatBirthday, nextBirthday, type Today } from './birthday'
import { keptOffContacts } from './lists'

/**
 * How the list is ordered.
 *
 * `birthday` is the odd one out and deliberately so: it is the only key that
 * also FILTERS, dropping everyone with no birthday recorded — and everyone
 * marked `hideBirthday`. A "sort by birthday" that padded the bottom of the
 * list with people who have none is a worse answer to "whose birthday is
 * coming up" than a shorter list is.
 */
export const SORT_KEYS = ['name', 'name-desc', 'recent', 'oldest', 'birthday', 'tag'] as const
export type SortKey = (typeof SORT_KEYS)[number]

/**
 * What each order is called, in one place.
 *
 * The filter panel reads these for its buttons and the saved-default line reads
 * them for its summary; two lists would drift the moment an order is renamed.
 * `birthday` is in here even though it is not one of the panel's order buttons
 * — it is still a value `Query.sort` can hold, and the summary has to be able
 * to name it.
 */
const SORT_KEYS_I18N = {
  name: 'sort.name',
  'name-desc': 'sort.name_desc',
  recent: 'sort.recent',
  oldest: 'sort.oldest',
  birthday: 'sort.birthday',
  tag: 'sort.tag',
} as const

/** "Name A–Z", in the language on screen. */
export function sortLabel(key: SortKey): string {
  return currentT()(SORT_KEYS_I18N[key] ?? SORT_KEYS_I18N.name)
}

/** The pseudo-tag for "carrying no tags at all". Not a real Tag id. */
export const UNTAGGED = ' untagged'

export interface Query {
  text: string
  /** Tag ids, plus possibly UNTAGGED. Empty = no tag filter. */
  tagIds: string[]
  /**
   * Tags whose people are kept OUT of the list — the second tap on a chip
   * (owner's request, 2026-09-17: "I am using it for email lists, but don't
   * want them to show in my main feed"). Also may hold UNTAGGED.
   *
   * A tag is in one of the two lists or neither, never both; `cycleTag` keeps
   * it that way. Hidden wins over shown for a person carrying one of each.
   */
  hiddenTagIds: string[]
  sort: SortKey
}

export const EMPTY_QUERY: Query = { text: '', tagIds: [], hiddenTagIds: [], sort: 'name' }

/**
 * The part of a Query that can be REMEMBERED as the view the app opens on.
 *
 * ⚠️ The search box is deliberately not in here. Tags and an order are a way of
 * looking at the book; a search term is a question about one person, and an app
 * that reopened three weeks later still filtered to "sam" would look like it
 * had lost everybody else.
 */
export type View = Pick<Query, 'tagIds' | 'hiddenTagIds' | 'sort'>

/** What the app opens on when nobody has saved a view of their own. */
export const DEFAULT_VIEW: View = { tagIds: [], hiddenTagIds: [], sort: 'name' }

/** The rememberable part of a query, copied so the caller cannot mutate it. */
export function viewOf(query: Query): View {
  return { tagIds: [...query.tagIds], hiddenTagIds: [...query.hiddenTagIds], sort: query.sort }
}

/** Same members, in any order. */
function sameSet(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false
  const seen = new Set(b)
  return a.every((id) => seen.has(id))
}

/** A query showing exactly this view? Order of the chosen tags never counts. */
export function sameView(a: View, b: View): boolean {
  return a.sort === b.sort && sameSet(a.tagIds, b.tagIds) && sameSet(a.hiddenTagIds, b.hiddenTagIds)
}

/** Where a tag's chip is in its cycle. */
export type TagState = 'off' | 'shown' | 'hidden'

export function tagState(query: Pick<Query, 'tagIds' | 'hiddenTagIds'>, id: string): TagState {
  if (query.tagIds.includes(id)) return 'shown'
  if (query.hiddenTagIds.includes(id)) return 'hidden'
  return 'off'
}

/**
 * One tap on a tag chip: off → shown (✓, only people with it) → hidden (people
 * with it are kept out) → off. Returns the patch for `setQuery`.
 */
export function cycleTag(
  query: Pick<Query, 'tagIds' | 'hiddenTagIds'>,
  id: string,
): Pick<Query, 'tagIds' | 'hiddenTagIds'> {
  const tagIds = query.tagIds.filter((x) => x !== id)
  const hiddenTagIds = query.hiddenTagIds.filter((x) => x !== id)
  switch (tagState(query, id)) {
    case 'off':
      return { tagIds: [...tagIds, id], hiddenTagIds }
    case 'shown':
      return { tagIds, hiddenTagIds: [...hiddenTagIds, id] }
    case 'hidden':
      return { tagIds, hiddenTagIds }
  }
}

/**
 * "Name A–Z" — or "Birthdays · Family and Work". One line of English for the
 * filter panel to say what the app will open on.
 *
 * `tagName` is passed in rather than a tag list being imported, so this stays
 * pure and testable. A tag id it cannot name is dropped rather than printed
 * raw: a default saved before a tag was deleted should read as the tags that
 * are left, not as a line of gibberish.
 */
export function describeView(view: View, tagName: (id: string) => string | null, withSort = true): string {
  const t = currentT()
  const list = (ids: string[]) => {
    const names = ids
      .map((id) => (id === UNTAGGED ? t('filter.untagged') : tagName(id)))
      .filter((n): n is string => Boolean(n))
    if (names.length <= 1) return names[0] ?? null
    return new Intl.ListFormat(t.locale, { type: 'conjunction' }).format(names)
  }
  const shown = list(view.tagIds)
  const hidden = list(view.hiddenTagIds)
  return [withSort && sortLabel(view.sort), shown, hidden && t('filter.hiding', { tags: hidden })]
    .filter(Boolean)
    .join(' · ')
}

/**
 * Fold a string for searching: case, surrounding space, and accents.
 *
 * The accent fold is the part that earns its keep — "Zoe" should find "Zoë",
 * and the person typing is far more likely to reach for the plain form than
 * the name's owner is. NFD splits a letter from its diacritic and the range
 * strips the combining marks; it is a no-op for unaccented text.
 */
export function fold(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()
}

/**
 * Every digit in a phone number, and nothing else.
 *
 * Both sides of a phone search go through this, which is what makes
 * `07700900123` find `+44 7700 900123`: the stored spacing, the brackets, the
 * dashes and the leading `+` are all noise a person will not reproduce. It is
 * deliberately NOT a normalisation — no country code is added or removed, so
 * `447700900123` and `07700900123` stay different strings and the app never
 * has to guess which country somebody is in. See Contact.phone.
 */
export function digits(s: string): string {
  return s.replace(/\D/g, '')
}

/**
 * Does the contact match the free-text box?
 *
 * Every whitespace-separated term must match SOMEWHERE in the contact (name,
 * email, phone, notes or birthday) — AND across terms, OR across fields. So
 * "sam berlin" finds Sam whose notes mention Berlin, which a single-field
 * search would not, and typing a second word always narrows rather than widens.
 */
export function matchesText(contact: Contact, text: string, extra = ''): boolean {
  const terms = fold(text).split(/\s+/).filter(Boolean)
  if (terms.length === 0) return true
  // The FORMATTED birthday, so "june" matches and "--06-04" is not what a
  // person has to type. The stored string is in there too, so an exact
  // `1990-06-04` pasted from a spreadsheet still finds its contact.
  const haystack = [
    fold(contact.name),
    fold(contact.email),
    fold(contact.company ?? ''),
    // Postcodes are how people look an address up; "ls1" should find Leeds.
    fold(contact.address ?? ''),
    fold(contact.phone),
    fold(contact.notes),
    fold(formatBirthday(contact.birthdate)),
    // English too, whatever the language on screen: "june" keeps finding June.
    fold(formatBirthday(contact.birthdate, 'en-GB')),
    fold(contact.birthdate ?? ''),
    // Its tags' names (`tagNames`): a search for "Golf" finds everyone tagged
    // Golf, whatever else is written on them.
    fold(extra),
  ].join(' ')
  // The number's digits are searched separately from its text, and the term is
  // reduced the same way, so how either side was punctuated stops mattering.
  // Guarded on the term having digits at all: a bare `includes('')` is true
  // for every contact, which would make every non-numeric term match anyone
  // with a phone number.
  const phoneDigits = digits(contact.phone)
  return terms.every((t) => {
    if (haystack.includes(t)) return true
    const d = digits(t)
    return d !== '' && phoneDigits.includes(d)
  })
}

/** Tag filter: OR within the selection — a person carrying ANY chosen tag. */
/**
 * The names of the tags these ids point at, as one string to search in
 * (James, 2026-11-18: "you tagged a contact and a note the same and then
 * search the name of the tag"). Lists count too: a list's name finds who is on it.
 */
export function tagNames(ids: readonly string[] | undefined, byId: ReadonlyMap<string, { name: string }>): string {
  if (!ids?.length) return ''
  return ids.map((id) => byId.get(id)?.name ?? '').join('\n')
}

export function matchesTags(contact: Contact, tagIds: string[], listIds: Set<string> = new Set()): boolean {
  if (tagIds.length === 0) return true
  if (tagIds.includes(UNTAGGED) && untagged(contact, listIds)) return true
  return contact.tagIds.some((id) => tagIds.includes(id))
}

/** No TAGS — being on a list does not count, lists not being tags. */
function untagged(contact: Contact, listIds: Set<string>): boolean {
  return contact.tagIds.every((id) => listIds.has(id))
}

/**
 * Hidden tags: out if the contact carries ANY of them. UNTAGGED hides everyone
 * with no tags.
 */
export function clearOfHiddenTags(contact: Contact, hiddenTagIds: string[], listIds: Set<string> = new Set()): boolean {
  if (hiddenTagIds.length === 0) return true
  if (hiddenTagIds.includes(UNTAGGED) && untagged(contact, listIds)) return false
  return !contact.tagIds.some((id) => hiddenTagIds.includes(id))
}

/**
 * `localeCompare` with `numeric` so "Flat 10" sorts after "Flat 9", and
 * `sensitivity: 'base'` so case and accents do not split the alphabet.
 */
function byName(a: Contact, b: Contact): number {
  return a.name.localeCompare(b.name, 'en-GB', { sensitivity: 'base', numeric: true })
}

/**
 * Sort comparator.
 *
 * Every branch falls through to a name comparison as its tiebreak, so the list
 * is TOTALLY ordered under every key. Without that, two contacts sharing a
 * birthday could swap places between renders for no visible reason —
 * Array.prototype.sort is stable, but the array it is handed here is rebuilt
 * by a filter on every keystroke, so "stable" buys nothing.
 */
export function compare(sort: SortKey, today: Today): (a: Contact, b: Contact) => number {
  switch (sort) {
    case 'name-desc':
      return (a, b) => byName(b, a)
    case 'recent':
      return (a, b) => b.createdAt - a.createdAt || byName(a, b)
    case 'oldest':
      return (a, b) => a.createdAt - b.createdAt || byName(a, b)
    // By tag: the list groups people under their tags (ContactList); within a
    // group, A to Z.
    case 'tag':
    case 'birthday':
      // Soonest first. Anyone reaching this comparator has a birthday — the
      // filter above dropped the rest — but the `?? Infinity` keeps it total
      // rather than returning NaN if that ever stops being true.
      return (a, b) =>
        (nextBirthday(a.birthdate, today)?.inDays ?? Infinity) -
          (nextBirthday(b.birthdate, today)?.inDays ?? Infinity) || byName(a, b)
    case 'name':
    default:
      return byName
  }
}

/**
 * Filter + sort in one pass. Returns a new array; never mutates the input.
 *
 * `today` is passed in rather than read from the clock here so the whole
 * pipeline stays pure — see `nextBirthday` for why that matters.
 */
export function runQuery(
  contacts: Contact[],
  query: Query,
  today: Today,
  listIds: Set<string> = new Set(),
  tagsById?: ReadonlyMap<string, { name: string }>,
): Contact[] {
  const searching = isSearching(query)
  // ⚠️ Lists are not tags and have no chip in the filter panel any more
  // (2026-09-18), but a saved default or an old session can still hold a list
  // id. Left in, it would filter by something nothing on screen can turn off.
  const tagIds = query.tagIds.filter((id) => !listIds.has(id))
  const hiddenTagIds = query.hiddenTagIds.filter((id) => !listIds.has(id))
  return contacts
    .filter(
      (c) =>
        matchesText(c, query.text, tagsById && query.text ? tagNames(c.tagIds, tagsById) : '') &&
        matchesTags(c, tagIds, listIds) &&
        // ⚠️ Searching sees past hidden tags, for the reason `isSearching`
        // gives: hiding the email lists tidies the list you scroll, and typing
        // somebody's name is asking for them whatever they are tagged.
        (searching || clearOfHiddenTags(c, hiddenTagIds, listIds)) &&
        // People who are only on a list are never on Contacts, searching or
        // not — see `keptOffContacts`.
        !keptOffContacts(c, listIds) &&
        (query.sort !== 'birthday' || showsInBirthdays(c, today)) &&
        // ⚠️ `hideFromList` does NOT apply to the birthdays view. The two flags
        // mean different things — clutter and reminders — and the birthdays
        // view is somewhere you went ON PURPOSE to see birthdays, not a list
        // you are scrolling past somebody in. Somebody tidied off the main list
        // still has their birthday counted down; `hideBirthday` is the flag
        // that stops that, and it is theirs to set separately.
        (query.sort === 'birthday' || searching || !c.hideFromList),
    )
    .sort(compare(query.sort, today))
}

/**
 * Is the user LOOKING for somebody, as opposed to browsing?
 *
 * The whole of `hideFromList` turns on this one distinction, so it is a
 * function with a name rather than a `!==  ''` buried in a filter.
 *
 * ⚠️ The search BOX and not the tag chips. Tags are how the list is browsed —
 * a chip narrows a list you are still reading down, and somebody hidden from
 * that list is hidden from it whichever chips are lit. Typing a name is the
 * opposite act: it is asking for one person, and answering "no such person"
 * because they were tidied away six months ago would be the app lying about
 * what it holds.
 */
export function isSearching(query: Query): boolean {
  return query.text.trim() !== ''
}

/**
 * Does this person belong in the birthdays view?
 *
 * Two ways to be out of it, and they are different in kind: no date recorded
 * (nothing to show) and `hideBirthday` (a date you asked not to be shown). The
 * second is why `hiddenBirthdays` below exists — anything a user switched on
 * needs somewhere to switch it off, or it is a trapdoor.
 */
export function showsInBirthdays(contact: Contact, today: Today): boolean {
  return !contact.hideBirthday && Boolean(nextBirthday(contact.birthdate, today))
}

/**
 * Everybody hidden from the main list, for the drawer that puts them back.
 *
 * ⚠️ NOT filtered by the search box or the tag chips. This list is the undo for
 * hiding somebody, so it has to show everybody who is hidden regardless of what
 * else the query says — a person you cannot find is a person you cannot
 * un-hide. Same rule as `hiddenBirthdays` below, for the same reason.
 */
export function hiddenFromList(contacts: Contact[]): Contact[] {
  return contacts.filter((c) => c.hideFromList).sort(byName)
}

/**
 * The two cards over the list (James, 2026-12-28: "show one last edited one
 * last added"): whoever was changed last, and whoever was added last.
 *
 * `added` goes by `createdAt` alone, so correcting somebody else never moves
 * it. `edited` is the latest change to anybody ELSE: filling in a new person
 * is part of adding them, and would put the same card up twice.
 *
 * Somebody kept off Contacts (list-only) or hidden is passed over: put out of
 * the way on purpose, so not paraded over the list. A moment shared by several
 * people (an import, a tag put on ten at once) gives nobody, since "last" out
 * of 200 is an arbitrary one of them.
 */
export function lastEditedAndAdded(contacts: Contact[], listIds: Set<string> = new Set()): { edited?: Contact; added?: Contact } {
  const shown = contacts.filter((c) => !c.hideFromList && !keptOffContacts(c, listIds))
  return lastOf(shown)
}

/** At least this many in a tab before its last added and last edited get cards of their own over it. */
export const RECENT_CARDS_FROM = 4

/**
 * The last one added, and the last edited of the others (never one that was
 * only added). A moment several share (an import) is nobody's.
 */
export function lastOf<T extends { createdAt: number; updatedAt: number }>(items: T[]): { edited?: T; added?: T } {
  const latest = (from: T[], when: (x: T) => number): T | undefined => {
    const top = from.reduce<T | undefined>((a, c) => (a && when(a) >= when(c) ? a : c), undefined)
    return top && from.filter((c) => when(c) === when(top)).length === 1 ? top : undefined
  }
  const added = latest(items, (c) => c.createdAt)
  const edited = latest(
    items.filter((c) => c !== added && c.updatedAt > c.createdAt),
    (c) => c.updatedAt,
  )
  return { edited, added }
}

/**
 * Everybody pinned, most recently pinned first — the front of the "Last edited"
 * cards, and the whole list behind "See all pinned". Hidden and list-only
 * people included: a pin is a deliberate ask to see somebody.
 */
export function pinnedContacts(contacts: Contact[]): Contact[] {
  return contacts.filter((c) => c.pinnedAt !== undefined).sort((a, b) => b.pinnedAt! - a.pinnedAt!)
}

/** When somebody was added, to follow "Last added": "today", "yesterday", "12 Sept", "12 Sept 2025". */
export function addedWhen(createdAt: number, now: Date = new Date()): string {
  const added = new Date(createdAt)
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  const days = Math.round((startOfDay(now) - startOfDay(added)) / 86_400_000)
  const t = currentT()
  if (days <= 0) return t('when.today')
  if (days === 1) return t('when.yesterday')
  const sameYear = added.getFullYear() === now.getFullYear()
  return added.toLocaleDateString(t.locale, {
    day: 'numeric',
    month: 'short',
    ...(sameYear ? {} : { year: 'numeric' }),
  })
}

/**
 * The people the birthdays view is leaving out ON PURPOSE — hidden, but with a
 * real birthday behind them. Sorted by name, like `hiddenFromList`: there is no
 * countdown ordering worth applying to a list whose whole point is that you are
 * not counting. Not filtered by the query either, and for the same reason.
 */
export function hiddenBirthdays(contacts: Contact[], today: Today): Contact[] {
  return contacts
    .filter((c) => c.hideBirthday && Boolean(nextBirthday(c.birthdate, today)))
    .sort(byName)
}

/**
 * Which field of a new contact the search text should land in, for the
 * "Add …" button under the results (owner's request, 2026-10-03).
 *
 * Somebody searching for `sam@example.com` or `07700 900123` and finding
 * nobody wants that typed into the email or phone box, not filed as a name
 * they then have to cut and paste. Deliberately conservative: an `@` with
 * text either side is an email, nothing but phone punctuation with at least
 * five digits is a phone, and everything else — the common case — is a name.
 */
export function searchSeed(text: string): { field: 'name' | 'email' | 'phone'; value: string } {
  const value = text.trim().replace(/\s+/g, ' ')
  if (/^[^\s@]+@[^\s@]+$/.test(value)) return { field: 'email', value }
  if (/^\+?[\d\s().-]+$/.test(value) && digits(value).length >= 5) return { field: 'phone', value }
  return { field: 'name', value }
}
