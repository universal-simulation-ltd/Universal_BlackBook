import { useEffect, useId, useMemo, useRef, useState, type Ref } from 'react'
import {
  cycleTag,
  DEFAULT_VIEW,
  describeView,
  sameView,
  sortLabel,
  tagState,
  UNTAGGED,
  viewOf,
  type SortKey,
} from '../lib/filter'
import { isList } from '../lib/lists'
import { useBookStore } from '../stores/bookStore'
import { addContactFromSearch } from './addFromSearch'
import { usePhoneKit } from '../native/kit'
import { TagChip } from './TagChip'
import { TagCombo } from './TagCombo'
import { MapChip } from './MapChip'
import { useT } from '../i18n'
import { buttonClass } from '@unisim/sdk'
import { btnSubtle, inputCls, label, onWeb } from './ui'

// The orders offered as buttons. `birthday` is not among them on purpose — it
// is the switch above, for the reason in this file's doc comment — but its
// label lives in the same table so the saved-default line can still name it.
const SORTS: SortKey[] = ['name', 'name-desc', 'recent']

/**
 * The search box, and everything else behind one ⚙️ button.
 *
 * ⚠️ **The search box is the whole row and the only control always on screen**
 * (owner's call, 2026-08-30). It used to share the row with a Birthdays
 * toggle, a sort `<select>`, a Tags button and a Clear button, which on a
 * phone wrapped to three lines and left the field people actually came for as
 * a ~40% wide sliver. Sorting and filtering are things you do occasionally;
 * searching is what you open an address book to do.
 *
 * On a phone the whole bar is folded away above the list until pulled down
 * (`SearchDrawer`, 2026-10-19), which hands it `input` (so a second pull can
 * focus the box) and `onClose` (the ✕ in the box: clear it and fold it away).
 * It used to be docked to the bottom of the screen, with this panel opening
 * upwards out of it; it is in the page flow everywhere now, and the panel
 * opens downwards under its button.
 *
 * ⚠️ **"Opens on" is the panel's last section** (owner's request, 2026-09-11):
 * a Default button that puts the list back to the view the app starts in, and
 * a Save button that makes the current view that. It is deliberately NOT the
 * same control as "Clear everything" — clearing turns everything off, and the
 * default may be a birthdays view filtered to two tags.
 *
 * ⚠️ **Birthdays is a sort that also filters**, which is why it is a switch of
 * its own under "View" rather than a fourth entry in the order list. Choosing
 * it drops everyone with no birthday recorded (see `runQuery`), and an "order"
 * that removes half the list without saying so is a nasty surprise. As a
 * switch you can see is on, it is a different view — which is what it is.
 */
export function FilterBar({
  input,
  onClose,
}: {
  /** The search field, for a caller that focuses it (the phone's second pull). */
  input?: Ref<HTMLInputElement>
  /** Given on a phone: the ✕ in the box, and Escape — clear it and fold the bar away. */
  onClose?: () => void
} = {}) {
  const t = useT()
  const allTags = useBookStore((s) => s.tags)
  // Tags only. Lists are not tags and are not filtered by here (2026-09-18) —
  // they have the Lists tab, and runQuery ignores a list id left in a query.
  const tags = useMemo(() => allTags.filter((t) => !isList(t)), [allTags])
  // "Untagged" is one more choice, last, found by name like the rest.
  const filterOptions = useMemo(() => [...tags, { id: UNTAGGED, name: t('filter.untagged'), colour: 'slate' }], [tags, t])
  const query = useBookStore((s) => s.query)
  const setQuery = useBookStore((s) => s.setQuery)
  const resetQuery = useBookStore((s) => s.resetQuery)
  const defaultView = useBookStore((s) => s.defaultView)
  const applyDefaultView = useBookStore((s) => s.applyDefaultView)
  const saveDefaultView = useBookStore((s) => s.saveDefaultView)
  const forgetDefaultView = useBookStore((s) => s.forgetDefaultView)
  const [open, setOpen] = useState(false)
  const kit = usePhoneKit()
  const rootRef = useRef<HTMLDivElement>(null)
  const panelId = useId()

  // Is the list already showing what the app opens on? Decides whether the two
  // default buttons do anything — a "Default" that is already the case, and a
  // "Save" that would save what is already saved, are both dead controls.
  const showingDefault = sameView(viewOf(query), defaultView)
  const customDefault = !sameView(defaultView, DEFAULT_VIEW)
  const tagNames = useMemo(() => new Map(tags.map((t) => [t.id, t.name])), [tags])
  const defaultSummary = describeView(defaultView, (id) => tagNames.get(id) ?? null)

  const birthdays = query.sort === 'birthday'
  // What the ⚙️ badge counts. NOT the search text: that is legible in the box
  // beside it, and a badge for something already on screen is noise. Every
  // other part of the query is invisible while the panel is shut, which is
  // exactly what the badge is for — a list quietly filtered down to four
  // people with no visible reason is the failure this prevents.
  const active = query.tagIds.length + query.hiddenTagIds.length + (birthdays ? 1 : 0) + (!birthdays && query.sort !== 'name' ? 1 : 0)
  const dirty = active > 0 || query.text.trim() !== ''

  // Escape and click-away, both only while the panel is open, so tapping a
  // contact while it is open shuts it rather than landing on somebody.
  useEffect(() => {
    // The phone's sheet closes itself (scrim, swipe, Escape), and is drawn
    // outside this root, where this click-away would shut it on every tap.
    if (!open || kit) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onDown)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onDown)
    }
  }, [open, kit])

  // off → ✓ shown → hidden → off. See `cycleTag`.
  const toggleTag = (id: string) => setQuery(cycleTag(query, id))
  const chipState = (id: string) => {
    const state = tagState(query, id)
    return {
      selected: state === 'shown',
      hidden: state === 'hidden',
      title:
        state === 'off'
          ? t('filter.tap_show')
          : state === 'shown'
            ? t('filter.tap_hide')
            : t('filter.tap_clear'),
    }
  }

  const panel = (
    <>
      <section>
        <span className={label}>{t('filter.view')}</span>
        {/* The map lives here (James, 2026-11-30: "Make the map icon more
            discrete by putting it in the filters tab"). */}
        <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          aria-pressed={birthdays}
          // Back to Name A–Z when switched off, not to whatever it was
          // before: remembering the previous order means the list can land
          // somewhere the user did not choose and cannot see the reason for.
          onClick={() => setQuery({ sort: birthdays ? 'name' : 'birthday' })}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400 ${
            birthdays
              ? 'border-orange-500/60 bg-orange-500/15 text-orange-300'
              : 'border-slate-700 text-slate-300 hover:border-slate-600 hover:bg-slate-800'
          }`}
        >
          <span aria-hidden>🎂</span> {t('sort.birthday')}
        </button>
        <MapChip from="contacts" className="!rounded-lg !py-2" />
        </div>
        {birthdays && (
          <p className="mt-1.5 text-xs text-slate-500">
            {t('filter.birthdays_note')}
          </p>
        )}
      </section>

      {/* The order buttons are meaningless while the birthdays view is on —
          that view IS an order — so they are hidden rather than left there
          showing a value that is not what the list is doing. */}
      {!birthdays && (
        <section>
          <span className={label}>{t('filter.order')}</span>
          <div className="flex flex-wrap gap-2">
            {SORTS.map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={query.sort === s}
                onClick={() => setQuery({ sort: s })}
                className={`rounded-lg border px-3 py-2 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400 ${
                  query.sort === s
                    ? 'border-orange-500/50 bg-orange-500/15 text-orange-300'
                    : 'border-slate-700 text-slate-400 hover:border-slate-600 hover:text-slate-200'
                }`}
              >
                {sortLabel(s)}
              </button>
            ))}
          </div>
        </section>
      )}

      <section>
        <span className={label}>{t('field.tags')}</span>
        {tags.length > 0 && (
          <p className="-mt-0.5 mb-2 text-xs text-slate-500">
            {t('filter.tags_note')}
            {query.hiddenTagIds.length > 0 && t('filter.hidden_search_note')}
          </p>
        )}
        {tags.length === 0 ? (
          <p className="text-sm text-slate-500">
            {t('filter.no_tags')}
          </p>
        ) : (
          // Collapsed (2026-10-23): the tags in use as chips, a box to find
          // another, the chevron for them all. No "Add new tag" here — a
          // filter is no place to make one.
          <TagCombo
            options={filterOptions}
            isOn={(id) => tagState(query, id) !== 'off'}
            chip={(t) => <TagChip name={t.name} colour={t.colour} pattern={t.pattern} {...chipState(t.id)} onClick={() => toggleTag(t.id)} />}
            suggestion={(t) => <TagChip name={t.name} colour={t.colour} pattern={t.pattern} />}
            onPick={toggleTag}
            placeholder={t('tags.find')}
            fullLabel={t('tags.show_all')}
          />
        )}
      </section>

      {/* ⚠️ "Default" is a DESTINATION, not a reset (owner's request,
          2026-09-11). "Clear everything" below turns the whole query off
          and always has; this button goes to the view the app opens on,
          which may itself be a tag filter and a birthdays view. When
          nothing has been saved the two do the same thing, and that is
          fine — the point is that once somebody saves a default, one tap
          gets them back to it from wherever they have wandered.

          The saved view is device-local (lib/store.ts, the 'view' key),
          like the PIN lock and unlike the book: which tags a phone opens
          on is not a fact about an address book, and syncing it would mean
          a laptop deciding how the phone opens. */}
      <section>
        <span className={label}>{t('filter.opens_on')}</span>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={applyDefaultView}
            disabled={showingDefault}
            className={onWeb(
              buttonClass(),
              'rounded-lg border border-slate-700 px-3 py-2 text-sm font-medium text-slate-300 transition-colors hover:border-slate-600 hover:bg-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400 disabled:cursor-not-allowed disabled:opacity-40',
            )}
          >
            {t('filter.default')}
          </button>
          <button
            type="button"
            onClick={() => void saveDefaultView()}
            disabled={showingDefault}
            className={onWeb(
              buttonClass('soft'),
              'rounded-lg border border-orange-500/60 px-3 py-2 text-sm font-medium text-orange-300 transition-colors hover:bg-orange-500/15 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400 disabled:cursor-not-allowed disabled:opacity-40',
            )}
          >
            {t('filter.save_default')}
          </button>
          {customDefault && (
            <button type="button" className={`${btnSubtle} px-2 py-1.5`} onClick={() => void forgetDefaultView()}>
              {t('filter.forget')}
            </button>
          )}
        </div>
        <p className="mt-1.5 text-xs text-slate-500">
          {showingDefault
            ? t('filter.is_default', { view: defaultSummary })
            : t('filter.opens_note', { view: defaultSummary })}
        </p>
      </section>

      <div className="flex items-center justify-between gap-2 border-t border-slate-800 pt-3">
        <button
          type="button"
          className={`${btnSubtle} px-2 py-1.5 disabled:cursor-not-allowed disabled:opacity-40`}
          onClick={resetQuery}
          disabled={!dirty}
        >
          {t('filter.clear_all')}
        </button>
        <button type="button" className={`${btnSubtle} px-2 py-1.5`} onClick={() => setOpen(false)}>
          {t('c.done')}
        </button>
      </div>
    </>
  )

  return (
    <div ref={rootRef} className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <input
            // `h-11` so the field and the ⚙️ beside it are the same 44px tap
            // target — `inputCls`'s own `py-2` leaves it 6px shorter, which is
            // visible as a step in a two-control row and is under the iOS
            // minimum on the control people use most.
            ref={input}
            className={`${inputCls} h-11 pl-9 ${onClose ? 'pr-10 [&::-webkit-search-cancel-button]:hidden' : ''}`}
            type="search"
            value={query.text}
            onChange={(e) => setQuery({ text: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === 'Escape' && onClose && !open) onClose()
              // Return adds what was typed as a new contact, its note ready to
              // type into (James, 2026-10-30), as the Add "…" row does.
              if (e.key === 'Enter' && !e.nativeEvent.isComposing && query.text.trim()) {
                e.preventDefault()
                addContactFromSearch(query.text)
              }
            }}
            placeholder={t('search.placeholder')}
            aria-label={t('search.label')}
            enterKeyHint={query.text.trim() ? 'done' : 'search'}
          />
          {onClose && (
            <button
              type="button"
              // ⚠️ preventDefault on mousedown keeps the focus in the field
              // until this click lands (Jukebox's ClearButton): a blur first
              // can move the layout out from under the finger.
              onMouseDown={(e) => e.preventDefault()}
              onClick={onClose}
              aria-label={t('search.clear_label')}
              title={t('search.clear_title')}
              className="absolute right-1 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md text-slate-500 hover:text-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400"
            >
              <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden>
                <path d="m4 4 8 8M12 4l-8 8" strokeLinecap="round" />
              </svg>
            </button>
          )}
          <svg
            aria-hidden
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
          >
            <circle cx="9" cy="9" r="6" />
            <path d="m13.5 13.5 3.5 3.5" strokeLinecap="round" />
          </svg>
        </div>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls={panelId}
          // 44px square: the iOS minimum tap target, and the same height as the
          // search field beside it so the row has one baseline.
          className={`inline-flex h-11 shrink-0 items-center gap-1.5 rounded-lg border px-3 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400 ${
            open || active > 0
              ? 'border-orange-500/60 bg-orange-500/15 text-orange-300'
              : 'border-slate-700 text-slate-300 hover:border-slate-600 hover:bg-slate-800'
          }`}
        >
          <svg viewBox="0 0 20 20" className="h-5 w-5" fill="currentColor" aria-hidden>
            <path d="M10 6.5A3.5 3.5 0 1 0 10 13.5 3.5 3.5 0 0 0 10 6.5Zm0 5.5a2 2 0 1 1 0-4 2 2 0 0 1 0 4Z" />
            <path d="M8.94 1.5a1.2 1.2 0 0 0-1.19 1.02l-.16 1.06a6.5 6.5 0 0 0-1.2.7l-1-.4a1.2 1.2 0 0 0-1.44.52l-1.06 1.83a1.2 1.2 0 0 0 .25 1.5l.83.68a6.6 6.6 0 0 0 0 1.38l-.83.68a1.2 1.2 0 0 0-.25 1.5l1.06 1.83c.3.52.93.73 1.45.52l1-.4c.37.28.77.51 1.2.7l.15 1.06c.09.6.6 1.02 1.19 1.02h2.12c.6 0 1.1-.43 1.19-1.02l.16-1.06c.42-.19.82-.42 1.19-.7l1 .4c.53.21 1.15 0 1.45-.52l1.06-1.83a1.2 1.2 0 0 0-.25-1.5l-.83-.68a6.6 6.6 0 0 0 0-1.38l.83-.68a1.2 1.2 0 0 0 .25-1.5L16.2 4.4a1.2 1.2 0 0 0-1.45-.52l-1 .4a6.5 6.5 0 0 0-1.19-.7l-.16-1.06a1.2 1.2 0 0 0-1.19-1.02H8.94Zm.19 1.5h1.74l.21 1.44.5.19c.44.17.85.4 1.21.7l.41.33 1.35-.54.87 1.5-1.13.93.06.52a5.1 5.1 0 0 1 0 1.06l-.06.52 1.13.93-.87 1.5-1.35-.54-.41.33c-.36.3-.77.53-1.21.7l-.5.19-.21 1.44H9.13l-.21-1.44-.5-.19a5 5 0 0 1-1.21-.7l-.41-.33-1.35.54-.87-1.5 1.13-.93-.06-.52a5.1 5.1 0 0 1 0-1.06l.06-.52-1.13-.93.87-1.5 1.35.54.41-.33c.36-.3.77-.53 1.21-.7l.5-.19.21-1.44Z" />
          </svg>
          <span>{t('filter.button')}</span>
          {active > 0 && <span className="tabular-nums">({active})</span>}
        </button>
      </div>

      {open && !kit && (
        <div
          id={panelId}
          // A cap and its own scroll: on a phone the tag list can be longer
          // than the screen, and the search box should stay in view above it.
          className="max-h-[55vh] space-y-4 overflow-y-auto rounded-xl border border-slate-800 bg-slate-900 p-3 shadow-lg shadow-black/40"
        >
          {panel}
        </div>
      )}
      {/* The phone screens: the same choices in a bottom sheet, not a panel
          dropped open under the button (no website popups on the phone). */}
      {open && kit && (
        <kit.Sheet title={kit.t('filters_title')} onClose={() => setOpen(false)}>
          <div id={panelId} className="space-y-4 pb-2">
            {panel}
          </div>
        </kit.Sheet>
      )}
    </div>
  )
}
