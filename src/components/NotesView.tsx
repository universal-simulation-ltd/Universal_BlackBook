import { useId, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { SwipeRow, type SwipeSide as Side } from '@unisim/sdk'
import { useMove } from './MoveTo'
import { deleteSwipe, FocusActions, pinSwipe, SelectFrame, selectAct, selectDanger, UndoBar, useAskDelete, useHold, useLeaveSelection, useUndo, webSelBarWrap } from './SwipeActions'
import { Modal } from './Modal'
import { copyText } from '../lib/clipboard'
import { usePhoneKit } from '../native/kit'
import { useNativeNav } from '../native/nav'
import { Button, SelectCheckbox, SelectionBar, useScrollHint, useSelection } from '@unisim/sdk'
import { showValue, type NoteTemplate } from '../lib/templates'
import { AddTyped, ListSearch } from './ListSearch'
import { compareNotesByDate, compareNotesName, compareNotesYours, matchesNote, matchesNoteTags, noteText, preview, type Note } from '../lib/notes'
import { isList } from '../lib/lists'
import type { Tag } from '../lib/types'
import { useNoteStore } from '../stores/noteStore'
import { useSettingsStore } from '../stores/settingsStore'
import { usePlaceStore } from '../stores/placeStore'
import { useBookStore } from '../stores/bookStore'
import { addedWhen, lastOf, RECENT_CARDS_FROM, tagNames } from '../lib/filter'
import { RecentCards } from './RecentCards'
import { Elsewhere } from './Elsewhere'
import { TagChip, TagDot } from './TagChip'
import { TagCombo } from './TagCombo'
import { btnDanger, emptyBox, orbitRow, btnGhost, btnPrimary, btnSubtle, BtnKey, PlusIcon, tabHeading } from './ui'
import { phoneScreens } from '../native/shell'
import { useT } from '../i18n'
import { hasLocation } from '../lib/geo'
import { DetailMarks } from './DetailMarks'
import { tintProps } from './Tint'
import { MapChip } from './MapChip'
import { LabelChip, PickChip } from './SuiteChips'
import { DirectionSwitch, OrderPicker } from './OrderPicker'
import { useOrder, useStoredFlag } from './useOrder'
import { dropClass, useListDrag } from './useListDrag'

/**
 * The Notes tab (James, 2026-10-23), there only with Tune this app ▸ Notes
 * on. Built the way the To-do tab is (TodoView): a list, newest edited first,
 * each a title and its first line; a tap opens the note (a page on the
 * phone), and the note saves itself as it is closed.
 *
 * Search: on a phone it is folded away above the list and pulled down, like
 * the contact list's (SearchDrawer); a tap on the Notes tab while on it opens
 * it too. Everywhere else the box is on show.
 */
const NOTE_ORDERS = ['yours', 'date', 'name'] as const
type NoteOrder = (typeof NOTE_ORDERS)[number]
const NOTE_OLDEST_KEY = 'blackbook:note-oldest-first'
const NOTE_NAME_DESC_KEY = 'blackbook:note-name-desc'

export function NotesView() {
  const t = useT()
  const notes = useNoteStore((s) => s.notes)
  const loaded = useNoteStore((s) => s.loaded)
  const newNote = useNoteStore((s) => s.newNote)
  const templates = useNoteStore((s) => s.templates)
  const filter = useNoteStore((s) => s.templateFilter)
  const setFilter = useNoteStore((s) => s.setTemplateFilter)
  const view = useNoteStore((s) => s.view)
  const query = useNoteStore((s) => s.query)
  const setQuery = useNoteStore((s) => s.setQuery)
  const startNote = useNoteStore((s) => s.startNote)
  // What was typed, as a new note's title, by its Add button or Return (James,
  // 2026-10-23 / 2026-10-30), the text box focused. Flushed inside the tap or
  // key press so the phone's keyboard moves straight to the text box.
  const addTyped = (text: string) => {
    const title = text.trim().replace(/\s+/g, ' ')
    if (!title) return
    flushSync(() => startNote(title))
    setQuery('')
  }

  // Order by (James, 2026-12-10: "Notes should also have a 'your order'", and
  // a switch on Date for newest or oldest first). Date, last edited, is how
  // the list always ran, so it stays the default; a double tap changes that.
  const orderState = useOrder<NoteOrder>('note-order', 'date', NOTE_ORDERS)
  const yours = orderState.order === 'yours'
  const [oldestFirst, flipDate] = useStoredFlag(NOTE_OLDEST_KEY)
  // Name: A to Z, or Z to A by the switch beside it (as on To-do).
  const [nameDesc, flipName] = useStoredFlag(NOTE_NAME_DESC_KEY)
  const byName = orderState.order === 'name'
  const sorted = useMemo(
    () => [...notes].sort(yours ? compareNotesYours : byName ? compareNotesName(nameDesc) : compareNotesByDate(oldestFirst)),
    [notes, yours, byName, nameDesc, oldestFirst],
  )
  // A filter for a template since deleted shows everything.
  const active = templates.some((x) => x.id === filter) ? filter : null
  // Tags, as on To-do (2026-11-03): the book's, and only those some note
  // carries are offered as a filter.
  const tags = useBookStore((s) => s.tags)
  const tagsById = useMemo(() => new Map(tags.map((x) => [x.id, x])), [tags])
  const tagById = useMemo(() => new Map(tags.map((x) => [x.id, x])), [tags])
  const tagFilter = useNoteStore((s) => s.tagFilter)
  const setTagFilter = useNoteStore((s) => s.setTagFilter)
  const usedTags = useMemo(() => {
    const used = new Set(notes.flatMap((n) => n.tagIds ?? []))
    return tags.filter((x) => !isList(x) && used.has(x.id))
  }, [notes, tags])
  const activeTags = tagFilter.filter((id) => usedTags.some((x) => x.id === id))
  // The tag box stays behind a Tags chip at the end of the template row until
  // it is wanted (James, 2026-11-12); the chip opens it with the cursor in it.
  // Open from the start when a tag filter is already on.
  const [tagsOpen, setTagsOpen] = useState(() => activeTags.length > 0)
  const tagBoxId = useId()
  const tagBox = useRef<HTMLDivElement>(null)
  const toggleTags = () => {
    if (tagsOpen) return setTagsOpen(false)
    // Rendered now, inside the tap, so the focus can raise the keyboard on iOS.
    flushSync(() => setTagsOpen(true))
    tagBox.current?.querySelector('input')?.focus()
  }
  const shown = useMemo(
    () =>
      sorted.filter(
        (n) => (!active || n.templateId === active) && matchesNoteTags(n, activeTags) && matchesNote(n, query, query ? tagNames(n.tagIds, tagsById) : ''),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- activeTags is derived each render; its content is the key
    [sorted, query, active, activeTags.join(','), tagsById],
  )
  const byTemplate = useMemo(() => new Map(templates.map((x) => [x.id, x])), [templates])
  const searching = query.trim() !== ''

  // Swipe right to pin, left to delete with Undo — To-do's swipes
  // (SwipeActions), James 2026-10-25.
  const setPinned = useNoteStore((s) => s.setPinned)
  const removeMany = useNoteStore((s) => s.removeMany)
  const restoreMany = useNoteStore((s) => s.restoreMany)
  const [openRow, setOpenRow] = useState<{ id: string; side: Side } | null>(null)
  const undo = useUndo<Note[]>(restoreMany)
  // Select ▸ Move: to Contacts or To-do (MoveTo).
  const moveTo = useMove('notes')
  const removeWithUndo = (list: Note[]) => {
    if (!list.length) return
    undo.deleted(list)
    void removeMany(list.map((n) => n.id))
  }
  const hintId = useId()

  // Selection (James, 2026-10-25: "notes on long tap select the note"): hold
  // a note to select it, then taps add or remove; Select above the list does
  // the same without a hold, and on the website Shift-click selects a run.
  const [selected, setSelected] = useState<Set<string> | null>(null)
  const selecting = selected !== null
  const picked = useMemo(() => (selected ? shown.filter((n) => selected.has(n.id)) : []), [selected, shown])
  const [confirming, setConfirming] = useState(false)
  // Select ▸ Convert (James, 2026-11-03): the choice of template.
  const [converting, setConverting] = useState(false)
  const convert = useNoteStore((s) => s.convert)
  const [copied, setCopied] = useState(false)
  const lastIndex = useRef<number | null>(null)
  const toggle = (id: string, index: number, range: boolean) => {
    setSelected((s) => {
      const next = new Set(s)
      if (range && lastIndex.current !== null) {
        const [a, b] = [lastIndex.current, index].sort((x, y) => x - y)
        for (const n of shown.slice(a, b + 1)) next.add(n.id)
      } else if (next.has(id)) next.delete(id)
      else next.add(id)
      // Unticking the last one ticked ends selection, the bar with it (James,
      // 2026-12-06: "when the 0 is selected", suite-wide; SDK useHoldSelect 0.267.0).
      return next.size ? next : null
    })
    lastIndex.current = index
  }
  const kit = usePhoneKit()
  const say = useNativeNav((s) => s.say)
  /**
   * The website's way to pick several (the suite rule, "Every list: select
   * several, then act"; @unisim/sdk 0.227), as on Contacts: a tick box on every
   * card, Select all over the list, and once something is ticked the count,
   * Delete selected (asks, then Undo for six seconds), Pin, Copy, Move,
   * Convert and Clear. No mode: a card still opens with a tap while others are
   * ticked. The phone app keeps its own (hold a note, then the select bar;
   * `selected` above), the suite's phone rule.
   */
  const web = !phoneScreens()
  const wsel = useSelection(web ? shown.map((n) => n.id) : [])
  const ticked = web ? shown.filter((n) => wsel.has(n.id)) : []
  // Whichever of the two the Convert sheet acts on.
  const chosen = web ? ticked : picked
  const endSelection = () => {
    setSelected(null)
    wsel.clear()
  }
  const askDelete = useAskDelete(t('nsel.delete_title'), (n) => t.plural('nsel.delete_body', n))
  const copyPicked = async (list: Note[] = picked) => {
    const ok = await copyText(list.map((n) => noteText(n.title, n.details)).join('\n\n'))
    if (kit) say(ok ? t('notes.copied') : t('export.copy_failed'))
    setCopied(ok)
    setTimeout(() => setCopied(false), 2000)
  }

  // A hold selects (SwipeActions ▸ useHold), and the phone's ways out. On a
  // touch screen on the website it ticks the card's box.
  const holdStart = useHold((id) => {
    setOpenRow(null)
    if (web) wsel.setMany([id], true)
    else setSelected((s) => new Set([...(s ?? []), id]))
  })
  useLeaveSelection(selecting, () => setSelected(null), { enabled: Boolean(kit) })
  // Your order: hold and drag (or the grip with a mouse), as on To-do; held
  // and let go without moving still selects.
  const moveNote = useNoteStore((s) => s.move)
  const { drag, dragStart, gripDown } = useListDrag(
    'note',
    (id, target, after) => void moveNote(id, target, after),
    (id) => {
      setOpenRow(null)
      if (web) wsel.setMany([id], true)
      else setSelected((s) => new Set([...(s ?? []), id]))
    },
  )

  // The last added and the last edited, over the list as on People (James,
  // 2026-12-30). Not while filtering or picking several: the list is the answer.
  const recentId = useId()
  const recent = useMemo(() => (notes.length < RECENT_CARDS_FROM ? {} : lastOf(notes)), [notes])
  const recentCards = [
    ...(recent.added ? [{ note: recent.added, label: t('list.card_added', { when: addedWhen(recent.added.createdAt) }) }] : []),
    ...(recent.edited ? [{ note: recent.edited, label: t('list.card_edited', { when: addedWhen(recent.edited.updatedAt) }) }] : []),
  ]

  const orderPicker = notes.length > 1 && (
    <OrderPicker
      id="notes"
      label={t('todo.order_by')}
      state={orderState}
      options={[
        { id: 'yours', label: t('todo.order_yours') },
        { id: 'date', label: t('notes.order_date') },
        { id: 'name', label: t('todo.order_name') },
      ]}
      after={(o) =>
        o === 'name' ? (
          <DirectionSwitch
            first="A–Z"
            second="Z–A"
            secondOn={nameDesc}
            label={t('todo.order_by')}
            onFlip={flipName}
          />
        ) : o === 'date' && (
          <DirectionSwitch
            first={t('notes.new_short')}
            second={t('notes.old_short')}
            secondOn={oldestFirst}
            label={t('todo.order_by')}
            onFlip={flipDate}
          />
        )
      }
    />
  )

  return (
    <div className={`space-y-4 ${web && wsel.count > 0 ? 'bb-selecting' : ''}`}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className={phoneScreens() ? 'bb-h1' : tabHeading}>{t('tab_notes')}</h1>
          {!phoneScreens() && <p className="text-sm text-slate-500">{t('notes.intro')}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {/* On the phone the top bar's + does this. */}
          {!phoneScreens() && (
            <button type="button" className={btnPrimary} onClick={() => newNote()}>
              <BtnKey>
                <PlusIcon />
              </BtnKey>
              {t('c.add_new')}
            </button>
          )}
        </div>
      </div>

      <ListSearch
        value={query}
        onChange={setQuery}
        label={t('notes.search')}
        filtering={active !== null || activeTags.length > 0}
        onEnter={() => addTyped(query)}
      >
        {!kit && orderPicker}
        {/* Always: the map is the row's last chip (MapChip). */}
        {(
          <TemplateFilter
            templates={notes.length > 0 ? templates : []}
            active={active}
            onPick={setFilter}
            tags={usedTags.length > 0 ? { open: tagsOpen, count: activeTags.length, controls: tagBoxId, onClick: toggleTags } : undefined}
          />
        )}
        {usedTags.length > 0 && tagsOpen && (
          <div ref={tagBox} id={tagBoxId} role="group" aria-label={t('tags.filter_by')}>
            <TagCombo
              options={usedTags}
              isOn={(id) => activeTags.includes(id)}
              chip={(x) => (
                <TagChip
                  name={x.name}
                  colour={x.colour}
                  pattern={x.pattern}
                  selected={activeTags.includes(x.id)}
                  onClick={() => setTagFilter(activeTags.includes(x.id) ? activeTags.filter((y) => y !== x.id) : [...activeTags, x.id])}
                />
              )}
              suggestion={(x) => <TagChip name={x.name} colour={x.colour} pattern={x.pattern} />}
              onPick={(id) => setTagFilter([...activeTags, id])}
              placeholder={t('tags.filter_by')}
              fullLabel={t('tags.show_all')}
            />
            {activeTags.length > 0 && (
              <button type="button" className={`${btnSubtle} mt-1.5`} onClick={() => setTagFilter([])}>
                {t('c.clear')}
              </button>
            )}
          </div>
        )}
      </ListSearch>
      {/* On the phone, Order by floats above the tab bar, not in the pull-down. */}
      {kit && orderPicker}
      {/* What was typed, as a new note's title (James, 2026-10-23). */}
      <AddTyped text={query} onAdd={addTyped} />

      {loaded && notes.length === 0 ? (
        <div className={`${emptyBox} px-6 py-14 text-center`}>
          <p className="text-sm text-slate-400">
            {phoneScreens() ? t('notes.none_phone') : t('notes.none')}
          </p>
        </div>
      ) : shown.length === 0 && (searching || active || activeTags.length > 0) ? (
        <p className={`${emptyBox} px-6 py-8 text-center text-sm text-slate-400`}>
          {searching ? t('notes.no_match') : active ? t('tpl.filter_none') : t('todo.none_tagged')}
        </p>
      ) : (
        <>
          {/* On the phone a hold selects, as on To-do; the button sat on the
              first card there (James, 2026-10-26: "the select button clashes
              with a card"). On the website the bar, Select all with it, shows
              only once one note is ticked (James, 2026-11-26): until then the
              card's own box, on hover, is the way in. */}
          {web && wsel.count > 0 && (
            <div className={webSelBarWrap(wsel.count)}>
              <SelectionBar
                sel={wsel}
                confirm={askDelete.ask}
                onDelete={(ids) => removeWithUndo(shown.filter((n) => ids.includes(n.id)))}
                extra={
                  <>
                    <Button
                      size="sm"
                      onClick={() => {
                        void setPinned(
                          ticked.map((n) => n.id),
                          !ticked.every((n) => n.pinnedAt),
                        )
                        wsel.clear()
                      }}
                    >
                      {ticked.length > 0 && ticked.every((n) => n.pinnedAt) ? t('todo.unpin') : t('todo.pin')}
                    </Button>
                    <Button size="sm" onClick={() => void copyPicked(ticked)}>
                      {copied ? t('notes.copied') : t('notes.copy')}
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => {
                        moveTo.start(ticked.map((n) => n.id))
                        wsel.clear()
                      }}
                    >
                      {t('sel.move')}
                    </Button>
                    {templates.length > 0 && (
                      <Button size="sm" onClick={() => setConverting(true)}>
                        {t('nsel.convert')}
                      </Button>
                    )}
                  </>
                }
              />
            </div>
          )}
          {selecting && (
            <NoteSelectBar
              count={picked.length}
              allPicked={picked.length === shown.length && shown.length > 0}
              allPinned={picked.length > 0 && picked.every((n) => n.pinnedAt)}
              onAll={() => setSelected(picked.length === shown.length ? new Set() : new Set(shown.map((n) => n.id)))}
              onPin={(pin) => {
                void setPinned(picked.map((n) => n.id), pin)
                setSelected(null)
              }}
              onCopy={() => void copyPicked()}
              onMove={() => {
                moveTo.start(picked.map((n) => n.id))
                setSelected(null)
              }}
              onConvert={templates.length > 0 ? () => setConverting(true) : undefined}
              onDelete={() => setConfirming(true)}
              onDone={() => setSelected(null)}
              copied={copied}
            />
          )}
          {!searching && !active && activeTags.length === 0 && !selecting && (
            <RecentCards
              headingId={recentId}
              heading={t('list.last_two')}
              cards={recentCards.map(({ note, label }) => ({
                id: note.id,
                label,
                card: <NoteRow note={note} template={note.templateId ? byTemplate.get(note.templateId) : undefined} tags={tagById} onOpen={() => view(note.id)} />,
              }))}
            />
          )}
          <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3" aria-describedby={hintId} data-across="">
            {shown.map((n, i) => {
              const tpl = n.templateId ? byTemplate.get(n.templateId) : undefined
              return (
                <li
                  key={n.id}
                  data-note={n.id}
                  className={`bb-todo relative ${yours ? dropClass(drag, n.id) : ''}`}
                  style={drag?.id === n.id ? { transform: `translate(${drag.dx}px, ${drag.dy}px)`, zIndex: 40 } : undefined}
                  onTouchStart={yours && !selecting ? dragStart(n.id) : holdStart(n.id)}
                >
                  {selecting ? (
                    <NoteRow
                      note={n}
                      template={tpl}
                      tags={tagById}
                      selected={selected.has(n.id)}
                      onOpen={(e) => toggle(n.id, i, e?.shiftKey === true)}
                    />
                  ) : (
                    <SwipeRow
                      className="h-full rounded-xl"
                      focusActions={false}
                      open={openRow?.id === n.id ? openRow.side : null}
                      onOpenChange={(side) => setOpenRow(side ? { id: n.id, side } : null)}
                      left={pinSwipe(Boolean(n.pinnedAt), n.title, () => {
                        setOpenRow(null)
                        void setPinned([n.id], !n.pinnedAt)
                      })}
                      right={deleteSwipe(n.title, () => {
                        setOpenRow(null)
                        removeWithUndo([n])
                      })}
                    >
                      <div className="relative h-full">
                        <NoteRow
                          note={n}
                          template={tpl}
                          tags={tagById}
                          onOpen={() => view(n.id)}
                          select={
                            web
                              ? { checked: wsel.has(n.id), onChange: () => wsel.toggle(n.id), label: t('nsel.select_label', { title: n.title || t('c.untitled') }) }
                              : undefined
                          }
                        />
                        {/* Your order with a mouse: the grip in the corner. */}
                        {yours && web && (
                          <span
                            aria-hidden
                            onPointerDown={gripDown(n.id)}
                            className="bb-ngrip absolute right-1.5 top-1.5 flex h-6 w-5 cursor-grab items-center justify-center rounded text-slate-500 hover:bg-slate-800 hover:text-slate-300"
                          >
                            <svg viewBox="0 0 10 16" className="h-3.5 w-2.5" fill="currentColor">
                              <circle cx="3" cy="3" r="1.3" /><circle cx="7" cy="3" r="1.3" /><circle cx="3" cy="8" r="1.3" /><circle cx="7" cy="8" r="1.3" /><circle cx="3" cy="13" r="1.3" /><circle cx="7" cy="13" r="1.3" />
                            </svg>
                          </span>
                        )}
                        <FocusActions
                          actions={[
                            // The website's tick box is reachable by itself.
                            ...(web ? [] : [{ label: t('nsel.select_label', { title: n.title || t('c.untitled') }), onClick: () => setSelected(new Set([n.id])) }]),
                            ...(yours && i > 0 ? [{ label: t('todo.move_up', { title: n.title || t('c.untitled') }), onClick: () => void moveNote(n.id, shown[i - 1].id, false) }] : []),
                            ...(yours && i < shown.length - 1 ? [{ label: t('todo.move_down', { title: n.title || t('c.untitled') }), onClick: () => void moveNote(n.id, shown[i + 1].id, true) }] : []),
                            {
                              label: n.pinnedAt ? t('todo.unpin_label', { title: n.title }) : t('todo.pin_label', { title: n.title }),
                              onClick: () => void setPinned([n.id], !n.pinnedAt),
                            },
                            { label: t('todo.delete_label', { title: n.title }), onClick: () => removeWithUndo([n]) },
                          ]}
                        />
                      </div>
                    </SwipeRow>
                  )}
                </li>
              )
            })}
          </ul>
          <p id={hintId} className="sr-only">
            {t('nsel.hint')}
          </p>
        </>
      )}
      {moveTo.ui}
      {undo.item && (
        <UndoBar
          title={undo.item.length === 1 ? undo.item[0].title : ''}
          text={undo.item.length === 1 ? undefined : t.plural('nsel.deleted', undo.item.length)}
          onUndo={() => void undo.undo()}
        />
      )}
      {askDelete.ui}
      {converting && (
        <ConvertSheet
          templates={templates}
          picked={chosen}
          onClose={() => setConverting(false)}
          onPick={(templateId) => {
            setConverting(false)
            const ids = chosen.map((n) => n.id)
            endSelection()
            void convert(ids, templateId).then((count) => {
              const name = templateId ? templates.find((x) => x.id === templateId)?.name ?? '' : t('tpl.plain')
              if (kit && count) say(t.plural('nsel.converted', count, { name }))
            })
          }}
        />
      )}
      {confirming && (
        <Modal phone="sheet" title={t('nsel.delete_title')} onClose={() => setConfirming(false)}>
          <p className="text-sm text-slate-300">{t.plural('nsel.delete_body', picked.length)}</p>
          <div className="mt-5 flex justify-end gap-2">
            <button type="button" className={btnGhost} onClick={() => setConfirming(false)}>
              {t('c.keep')}
            </button>
            <button
              type="button"
              className={btnDanger}
              onClick={() => {
                setConfirming(false)
                removeWithUndo(picked)
                setSelected(null)
              }}
            >
              {t('c.delete')}
            </button>
          </div>
        </Modal>
      )}
      {/* Then what the same search finds on the other tabs (James, 2026-11-18). */}
      {!selecting && <Elsewhere here="notes" query={query} />}
    </div>
  )
}

/**
 * All · Book · …: the Notes tab by template (James, 2026-10-25). A row that
 * scrolls sideways when there are many, and shows it (BRANDING.md ▸ "A row
 * that scrolls shows it scrolls": the SDK's useScrollHint fades the edge with
 * more beyond it, and the chips are sized so one is cut off there). Last
 * comes Tags, which opens the tag box below the row (2026-11-12).
 */
function TemplateFilter({
  templates,
  active,
  onPick,
  tags,
}: {
  templates: NoteTemplate[]
  active: string | null
  onPick: (id: string | null) => void
  /** The Tags chip after the templates, which opens the tag box. */
  tags?: { open: boolean; count: number; controls: string; onClick: () => void }
}) {
  const t = useT()
  const hint = useScrollHint<HTMLDivElement>()
  return (
    <div
      ref={hint.ref}
      role="group"
      aria-label={t('tpl.filter')}
      // A sideways swiper inside the pull-down search: without the mark the
      // open drawer froze every touch on it, so the row could not be swiped
      // on the phone (James, 2026-12-10). "row": a pull may still start here.
      data-swipe-x="row"
      data-u-density="regular"
      className={`u-chips bb-onerow -mx-1 overflow-x-auto px-1 py-0.5 ${hint.className}`}
      style={hint.style}
    >
      {templates.length > 0 && (
        <PickChip selected={active === null} onClick={() => onPick(null)}>
          {t('tpl.all')}
        </PickChip>
      )}
      {templates.map((x) => (
        <PickChip key={x.id} selected={active === x.id} onClick={() => onPick(active === x.id ? null : x.id)}>
          {x.name}
        </PickChip>
      ))}
      {tags && (
        <PickChip selected={tags.open || tags.count > 0} aria-expanded={tags.open} aria-controls={tags.controls} onClick={tags.onClick}>
          {t('field.tags')}
          {tags.count > 0 && ` · ${tags.count}`}
        </PickChip>
      )}
      <MapChip from="notes" />
    </div>
  )
}

function NoteRow({
  note,
  template,
  tags,
  onOpen,
  selected,
  select,
}: {
  note: Note
  template?: NoteTemplate
  tags: Map<string, Tag>
  onOpen: (e?: React.MouseEvent) => void
  /** In selection mode: whether it is ticked (the card is the tick box). */
  selected?: boolean
  /**
   * The website's tick box (the suite's select-several rule), over the card's
   * leading corner as a sibling of the card button, as on a contact's card.
   */
  select?: { checked: boolean; onChange: () => void; label: string }
}) {
  const t = useT()
  // The tags ride on the title as lights, as on a contact's card (TagDot).
  const dots = (note.tagIds ?? []).map((id) => tags.get(id)).filter((x): x is Tag => Boolean(x) && !isList(x!))
  // A templated note shows its fields' values ("Middlemarch · George Eliot")
  // where a plain one shows its first line.
  const values = template
    ? template.fields.map((f) => (note.fields?.[f.id] ? showValue(f.type, note.fields[f.id], t.locale) : '')).filter(Boolean).join(' · ')
    : ''
  const line = values || preview(note)
  // Only places that still exist (and a tab to show them on) earn the 🏠.
  const placesOn = useSettingsStore((s) => s.places)
  const linkedPlace = usePlaceStore((s) => placesOn && Boolean(note.placeIds?.some((id) => s.places.some((p) => p.id === id))))
  // Its pastel (lib/tint.ts); the selected wash wins while it is ticked. The
  // Fine-tune sliders in the corner went on 2026-11-30 (James: "no longer
  // needed as we have quick actions"): Fine-tune is in the note's page bar.
  const tinted = selected ? { className: '' } : tintProps(note.tint, dots)
  return (
    // `relative`: the Fine-tune button is a SIBLING over the card's corner,
    // never inside it (a button in a button is invalid HTML; see ContactRow).
    // The card opens the note: the suite's Orbit corner on the website
    // (BRANDING.md → Boxes, A; ui.tsx's orbitRow).
    <div className={`relative h-full ${select ? 'bb-ntick' : ''}`}>
    <button
      type="button"
      onClick={(e) => onOpen(e)}
      {...(selected !== undefined ? { role: 'checkbox', 'aria-checked': selected } : {})}
      className={`${orbitRow} relative flex h-full w-full flex-col gap-1 border bg-slate-900 p-3.5 text-left transition-colors hover:border-slate-700 hover:bg-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400 ${
        selected ? 'border-orange-500 bg-orange-500/10' : 'border-slate-800'
      } ${selected !== undefined ? 'pl-[46px]' : select ? 'pl-[52px]' : ''} ${tinted.className}`}
      style={tinted.style}
    >
      {selected !== undefined && (
        <span
          aria-hidden
          className={`absolute left-3.5 top-3.5 flex h-5 w-5 items-center justify-center rounded-md border ${
            selected ? 'border-orange-500 bg-orange-500 text-slate-950' : 'border-slate-500 bg-slate-950'
          }`}
        >
          {selected && (
            <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.25">
              <path d="m3.5 8.5 3 3 6-7" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          )}
        </span>
      )}
      <p className="flex min-w-0 items-center gap-2">
        {note.pinnedAt && (
          <span className="shrink-0 text-orange-400" title={t('todo.pinned')}>
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M9 3h6l-1 6 3 3H7l3-3-1-6ZM12 12v9" />
            </svg>
            <span className="sr-only">{t('todo.pinned')}</span>
          </span>
        )}
        <span className="min-w-0 truncate font-semibold text-slate-100">{note.title || t('c.untitled')}</span>
        {dots.length > 0 && (
          <span className="-my-0.5 -ml-1 flex shrink-0 items-center">
            {dots.map((x) => (
              <TagDot key={x.id} name={x.name} colour={x.colour} pattern={x.pattern} />
            ))}
          </span>
        )}
        {template && (
          <LabelChip>{template.name}</LabelChip>
        )}
        <DetailMarks
          marks={[
            { emoji: '\u{1F464}', label: t('nlink.contacts_label'), on: (note.contactIds?.length ?? 0) > 0 },
            { emoji: '\u{1F4CD}', label: t('nlink.location_label'), on: hasLocation(note.location) },
            { emoji: '\u{1F3E0}', label: t('plink.places_label'), on: linkedPlace },
            { emoji: '\u{1F514}', label: t('rem.section'), on: (note.reminders?.length ?? 0) > 0 },
          ]}
        />
      </p>
      {line && <p className="truncate text-sm text-slate-400">{line}</p>}
    </button>
    {select && (
      <SelectCheckbox checked={select.checked} onChange={select.onChange} label={select.label} className="bb-nsel bb-cardtick left-3.5 top-4" />
    )}
    </div>
  )
}

/** Over the list while selecting: how many and Done, then Pin / Unpin, Copy, Move, Convert, Delete. */
function NoteSelectBar({
  count,
  allPicked,
  allPinned,
  onAll,
  onPin,
  onCopy,
  onMove,
  onConvert,
  onDelete,
  onDone,
  copied,
}: {
  count: number
  allPicked: boolean
  allPinned: boolean
  onAll: () => void
  onPin: (pin: boolean) => void
  onCopy: () => void
  onMove: () => void
  /** Only when the book has templates to convert to. */
  onConvert?: () => void
  onDelete: () => void
  onDone: () => void
  copied: boolean
}) {
  const t = useT()
  const none = count === 0
  return (
    <SelectFrame count={count} allPicked={allPicked} onAll={onAll} onDone={onDone} className="">
      <button type="button" className={selectAct} onClick={() => onPin(!allPinned)} disabled={none}>
        {allPinned ? t('todo.unpin') : t('todo.pin')}
      </button>
      <button type="button" className={selectAct} onClick={onCopy} disabled={none}>
        {copied ? t('notes.copied') : t('notes.copy')}
      </button>
      <button type="button" className={selectAct} onClick={onMove} disabled={none}>
        {t('sel.move')}
      </button>
      {onConvert && (
        <button type="button" className={selectAct} onClick={onConvert} disabled={none}>
          {t('nsel.convert')}
        </button>
      )}
      <button type="button" className={`${selectAct} ${selectDanger}`} onClick={onDelete} disabled={none}>
        {t('c.delete')}
      </button>
    </SelectFrame>
  )
}

/**
 * Select ▸ Convert (James, 2026-11-03): the picked notes onto one of the
 * templates, or back to a plain note. What they hold comes along
 * (lib/templates.ts `convertNote`): a field with the same name moves across,
 * anything else is written into the text, and "Label: value" lines in the text
 * fill the new template's fields. The current choice is ticked when every
 * picked note is already on it.
 */
function ConvertSheet({
  templates,
  picked,
  onPick,
  onClose,
}: {
  templates: NoteTemplate[]
  picked: Note[]
  onPick: (templateId: string | null) => void
  onClose: () => void
}) {
  const t = useT()
  const kit = usePhoneKit()
  const on = (id: string | null) => picked.length > 0 && picked.every((n) => (n.templateId ?? null) === id)
  const row = kit
    ? 'bb-sheetrow'
    : 'flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm text-slate-200 hover:bg-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400 aria-pressed:text-orange-300'
  const choice = (id: string | null, name: string, hint?: string) => (
    <button key={id ?? 'plain'} type="button" className={row} aria-pressed={on(id)} onClick={() => onPick(id)}>
      <span className="min-w-0 flex-1 text-left">
        <span className="block">{name}</span>
        {hint && <span className="block truncate text-xs text-slate-500">{hint}</span>}
      </span>
      {on(id) && (
        <svg viewBox="0 0 20 20" className="h-5 w-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="m4.5 10.5 3.5 3.5 7.5-8" />
        </svg>
      )}
    </button>
  )
  return (
    <Modal phone="sheet" title={t.plural('nsel.convert_title', picked.length)} onClose={onClose}>
      <p className="mb-2 text-sm text-slate-400">{t('nsel.convert_body')}</p>
      <div className="flex flex-col">
        {choice(null, t('tpl.plain'))}
        {templates.map((x) => choice(x.id, x.name, x.fields.map((f) => f.label).join(' · ')))}
      </div>
    </Modal>
  )
}
