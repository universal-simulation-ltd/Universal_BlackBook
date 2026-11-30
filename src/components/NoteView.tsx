import { GrowingTextarea, growToFit, useTypingRoom } from '@unisim/sdk'
import { PhotoStrip, useAddPhotos } from './Photos'
import { TintSheet } from './Tint'
import { photoOwner } from '../lib/photos'
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Capacitor } from '@capacitor/core'
import { LinkifiedText } from '@unisim/sdk'
import { copyText } from '../lib/clipboard'
import { fold } from '../lib/filter'
import { mapsUrl, noteText, type Note } from '../lib/notes'
import { hasLocation, locationLines, type Location } from '../lib/geo'
import { LocationFields } from './LocationFields'
import { newLocation, useCurrentLocation } from './currentLocation'
import { formatWhen, nextOccurrence } from '../lib/reminders'
import { showValue, type NoteTemplate, type TemplateField } from '../lib/templates'
import { usePageScrollLock } from '../lib/scrollLock'
import { useBookStore } from '../stores/bookStore'
import { useNoteStore } from '../stores/noteStore'
import { useEffectiveTheme } from '../stores/themeStore'
import { autoFocusOK, usePhoneKit } from '../native/kit'
import { useNativeNav } from '../native/nav'
import { askForNotifications } from '../native/notify'
import { phoneScreens } from '../native/shell'
import { useT } from '../i18n'
import { CloseGlyph, Modal } from './Modal'
import { actionSwipe, pinSwipe, removeSwipe, SelectBar, SwipeGroup, SwipeItem, UndoBar, useHoldSelect, useUndo } from './SwipeActions'
import type { Contact } from '../lib/types'
import { ReminderEditor, ReminderList } from './Reminders'
import { TagPicker } from './TagPicker'
import { TagSheet } from './TagSheet'
import { TagChip } from './TagChip'
import { isList } from '../lib/lists'
import type { Tag } from '../lib/types'
import { TemplateForm } from './TemplateManager'
import { QuickActions, type QuickButton } from './QuickActions'
import { NOTE_ACTIONS, type QuickAction } from '../lib/quickActions'
import { shareText } from '../lib/share'
import { useSettingsStore } from '../stores/settingsStore'
import { NoteLinkedPlaces, NotePlacePicker } from './PlaceLinks'
import { isSaveKey, saveKeyLabel } from '../lib/saveKey'
import { btnDanger, btnGhost, btnPrimary, btnSubtle, inputCls, label, textareaCls } from './ui'

/**
 * A note's clean view and its form, drawn over whichever tab is showing (so a
 * contact's "Linked notes" can open one). NativeApp and App render this.
 */
export function NoteLayers() {
  const t = useT()
  const viewing = useNoteStore((s) => s.viewing)
  const editing = useNoteStore((s) => s.editing)
  const choosing = useNoteStore((s) => s.choosing)
  // Copy and delete (a note's quick button): the view has gone by the time
  // anyone wants it back, so the Undo is here, under every view.
  const restoreMany = useNoteStore((s) => s.restoreMany)
  const binned = useUndo<Note[]>(restoreMany)
  return (
    <>
      {viewing && <NoteView key={`nv-${viewing}`} id={viewing} onBinned={(n) => binned.deleted([n])} />}
      {editing && <NoteForm key={`nf-${editing}`} id={editing} />}
      {choosing && <TemplateChooser />}
      {binned.item && (
        <UndoBar
          title=""
          text={t('qa.copied_deleted', { title: binned.item[0].title || t('c.untitled') })}
          onUndo={() => void binned.undo()}
        />
      )}
    </>
  )
}

/**
 * A new note: plain, or from one of the templates (James, 2026-10-25), or
 * from a template added here (2026-10-31): saving it starts the note.
 */
function TemplateChooser() {
  const t = useT()
  const kit = usePhoneKit()
  const templates = useNoteStore((s) => s.templates)
  const startFrom = useNoteStore((s) => s.startFrom)
  const stop = useNoteStore((s) => s.stopChoosing)
  const [adding, setAdding] = useState(false)
  const row = kit
    ? 'bb-sheetrow'
    : 'flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm text-slate-200 hover:bg-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400'
  return (
    <Modal phone="sheet" title={t('tpl.new_note')} onClose={stop}>
      <div className="flex flex-col">
        <button type="button" className={row} onClick={() => startFrom(null)}>
          <span className={kit ? 'bb-sheetrow-icon' : 'text-orange-400'} aria-hidden>
            <NoteGlyph />
          </span>
          <span className="min-w-0 flex-1 text-left">{t('tpl.plain')}</span>
        </button>
        {templates.map((x) => (
          <button key={x.id} type="button" className={row} onClick={() => startFrom(x.id)}>
            <span className={kit ? 'bb-sheetrow-icon' : 'text-orange-400'} aria-hidden>
              <TemplateGlyph />
            </span>
            <span className="min-w-0 flex-1 text-left">
              <span className="block">{x.name}</span>
              {x.fields.length > 0 && <span className="block truncate text-xs text-slate-500">{x.fields.map((f) => f.label).join(' · ')}</span>}
            </span>
          </button>
        ))}
        <button type="button" className={row} onClick={() => setAdding(true)}>
          <span className={kit ? 'bb-sheetrow-icon' : 'text-orange-400'} aria-hidden>
            <PlusGlyph />
          </span>
          <span className="min-w-0 flex-1 text-left">{t('tpl.add')}</span>
        </button>
      </div>
      {adding && <TemplateForm template={null} backLabel={t('tpl.new_note')} onClose={() => setAdding(false)} onSaved={startFrom} />}
    </Modal>
  )
}

/** A templated note's fields, as label and value, for the view. */
function FieldValues({ note, template }: { note: Note; template: NoteTemplate }) {
  const t = useT()
  const filled = template.fields.filter((f) => note.fields?.[f.id]?.trim())
  if (filled.length === 0) return null
  const list = (
    <dl className={`grid grid-cols-1 gap-3 ${phoneScreens() ? 'rounded-xl border border-slate-800 bg-slate-900 px-3.5 py-3' : ''}`}>
      {filled.map((f) => (
        <div key={f.id} className="min-w-0">
          <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{f.label}</dt>
          <dd className="break-words text-base text-slate-100">
            {f.type === 'link' ? <Linked text={linkText(note.fields![f.id])} /> : showValue(f.type, note.fields![f.id], t.locale)}
          </dd>
        </div>
      ))}
    </dl>
  )
  if (phoneScreens()) return list
  // The record's values, under its template's name: the suite's Key box on
  // the website (BRANDING.md → Boxes, C), the tab neutral.
  return (
    <div className="u-box u-box--key mt-3 border-slate-800 bg-slate-900 px-3.5 pb-3 pt-6">
      <span className="u-box__key">{template.name || t('c.untitled')}</span>
      {list}
    </div>
  )
}

/** A link field as the linkifier wants it: a bare "example.com/x" becomes https://. */
function linkText(v: string): string {
  const s = v.trim()
  return /^(https?:\/\/|www\.)/i.test(s) || !/^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(s) ? s : `https://${s}`
}

/** One field's box in the form, by its kind. */
function FieldInput({ field, value, onChange }: { field: TemplateField; value: string; onChange: (v: string) => void }) {
  const id = useId()
  const type = field.type === 'date' ? 'date' : field.type === 'link' ? 'url' : 'text'
  return (
    <div>
      <label htmlFor={id} className={label}>
        {field.label}
      </label>
      <input
        id={id}
        className={inputCls}
        type={type}
        inputMode={field.type === 'number' ? 'decimal' : field.type === 'link' ? 'url' : undefined}
        autoCapitalize={field.type === 'link' ? 'off' : undefined}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  )
}

/**
 * One note, the way a contact is shown (James, 2026-10-25: "notes follow the
 * contact view's template"): the title in the bar with Fine-tune, a row of
 * actions — Link to contact, Link to location, Add notification, Copy — and
 * then what it holds: the people, the place, the text (tap to type into it,
 * as on a contact) and its notifications.
 */
function NoteView({ id, onBinned }: { id: string; onBinned: (note: Note) => void }) {
  const t = useT()
  const kit = usePhoneKit()
  const note = useNoteStore((s) => s.notes.find((n) => n.id === id))
  const close = useNoteStore((s) => s.view)
  const edit = useNoteStore((s) => s.edit)
  const patch = useNoteStore((s) => s.patch)
  const contacts = useBookStore((s) => s.contacts)
  const viewContact = useBookStore((s) => s.view)
  const template = useNoteStore((s) => s.templates.find((x) => x.id === note?.templateId))
  const say = useNativeNav((s) => s.say)
  const actionOrder = useSettingsStore((s) => s.noteActions)
  const setSettings = useSettingsStore((s) => s.set)
  const placesOn = useSettingsStore((s) => s.places)
  const [sheet, setSheet] = useState<'contacts' | 'tags' | 'place' | 'places' | 'remind' | 'colour' | null>(null)
  const [copied, setCopied] = useState<string | null>(null)
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  usePageScrollLock()

  const closeRef = useRef(close)
  closeRef.current = close
  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (!el.open) el.showModal()
    const onCancel = (e: Event) => {
      e.preventDefault()
      closeRef.current(null)
    }
    el.addEventListener('cancel', onCancel)
    return () => {
      el.removeEventListener('cancel', onCancel)
      if (el.open) el.close()
    }
  }, [])

  // The text, typed straight into the view as on a contact: saved half a
  // second after typing stops, on blur, and as the view closes.
  const [draft, setDraft] = useState(note?.details ?? '')
  // A note just made opens typing (James, 2026-11-11: "go straight to the
  // note page and edit directly"): in its title, or in its text when the
  // title came with it (typed into search first).
  const [fresh] = useState(() => {
    const f = useNoteStore.getState().fresh
    return f?.id === id ? f : null
  })
  const [typing, setTyping] = useState(() => Boolean(fresh && !fresh.typeTitle))
  const [titleTyping, setTitleTyping] = useState(() => Boolean(fresh?.typeTitle))
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const draftRef = useRef(draft)
  draftRef.current = draft
  const flush = () => {
    clearTimeout(timer.current)
    timer.current = undefined
    if (note && note.details !== draftRef.current.replace(/\s+$/, '')) void patch(id, { details: draftRef.current.replace(/\s+$/, '') })
  }
  const flushRef = useRef(flush)
  flushRef.current = flush
  const stored = note?.details ?? ''
  // Saved from Fine-tune or by a sync: take the new text — but not our own
  // save coming back. That is stored without trailing spaces, so taking it
  // ate the space just typed before a pause (James, 2026-10-26: "I keep
  // losing spaces as I type").
  useEffect(() => {
    if (timer.current === undefined && stored !== draftRef.current.replace(/\s+$/, '')) setDraft(stored)
  }, [stored])
  useEffect(() => () => {
    if (timer.current !== undefined) flushRef.current()
  }, [])
  const areaRef = useRef<HTMLTextAreaElement>(null)
  useLayoutEffect(() => {
    if (areaRef.current) growToFit(areaRef.current)
  }, [draft, typing])
  useTypingRoom(areaRef, Boolean(kit))
  const keyboardRoom = useKeyboardRoom(typing && Boolean(kit), areaRef)
  // A tap anywhere in the page's empty room types into the text, not only a
  // tap on the words already there (James, 2026-11-03: "clicking anywhere
  // below the title should open the details"). Empty room is the scroller
  // itself (its padding and everything under the last block), the body's
  // gaps, and what is marked `data-blank`. A native listener on the scroller,
  // because a React one would also hear taps inside the sheets, which are
  // portals of this tree.
  const bodyRef = useRef<HTMLDivElement>(null)
  const hasNote = note !== undefined
  useEffect(() => {
    const body = bodyRef.current
    const scroller = body?.parentElement
    if (!body || !scroller) return
    const onClick = (e: MouseEvent) => {
      const el = e.target as HTMLElement
      if (el === scroller || el === body || el.dataset.blank !== undefined) setTyping(true)
    }
    scroller.addEventListener('click', onClick)
    return () => scroller.removeEventListener('click', onClick)
  }, [hasNote])

  const byId = useMemo(() => new Map(contacts.map((c) => [c.id, c])), [contacts])
  const allTags = useBookStore((s) => s.tags)
  const addPhotos = useAddPhotos(photoOwner('note', id))
  if (!note) return null
  const noteTags = (note.tagIds ?? []).map((tid) => allTags.find((x) => x.id === tid)).filter((x): x is Tag => Boolean(x) && !isList(x!))
  const people = (note.contactIds ?? []).map((cid) => byId.get(cid)).filter((c) => c !== undefined)

  const copy = async () => {
    const ok = await copyText(noteText(note.title, draftRef.current))
    const message = ok ? t('notes.copied') : t('export.copy_failed')
    if (kit) say(message)
    else {
      setCopied(message)
      setTimeout(() => setCopied(null), 2000)
    }
  }

  const share = async () => {
    flush()
    const done = await shareText(note.title || t('c.untitled'), noteText(note.title, draftRef.current))
    const message = done === 'copied' ? t('notes.copied') : done === 'failed' ? t('export.copy_failed') : null
    if (message && kit) say(message)
    else if (message) setCopied(message)
  }

  const back = () => {
    flush()
    close(null)
  }
  const fineTune = () => {
    flush()
    edit(note.id)
  }
  // Copy and delete (James, 2026-10-26: "useful for me when I write issues
  // down then copy them here then delete the note"): only deleted once the
  // copy worked, and Undo brings it back (NoteLayers).
  const copyAndDelete = async () => {
    flush()
    const latest = useNoteStore.getState().notes.find((n) => n.id === note.id) ?? note
    const ok = await copyText(noteText(latest.title, draftRef.current))
    if (!ok) {
      if (kit) say(t('export.copy_failed'))
      else setCopied(t('export.copy_failed'))
      return
    }
    close(null)
    onBinned(latest)
    void useNoteStore.getState().removeMany([latest.id])
  }

  // One large emoji each (James, 2026-10-25), the words as the accessible
  // name and the tooltip. All have a glyph in iOS's and Android's system
  // emoji fonts. Which show, and in what order, is the person's
  // (NoteQuickActions).
  const buttons: Record<QuickAction, QuickButton> = {
    contacts: { label: t('nlink.contact'), emoji: '\u{1F464}', onClick: () => setSheet('contacts') },
    tags: { label: t('field.tags'), emoji: '\u{1F3F7}\u{FE0F}', onClick: () => setSheet('tags') },
    place: { label: t('nlink.location'), emoji: '\u{1F4CD}', onClick: () => setSheet('place') },
    places: { label: t('plink.place'), emoji: '\u{1F3E0}', onClick: () => setSheet('places') },
    remind: { label: t('rem.add'), emoji: '\u{1F514}', onClick: () => setSheet('remind') },
    copy: { label: t('notes.copy'), emoji: '\u{1F4CB}', onClick: () => void copy() },
    copyDelete: { label: t('qa.copy_delete'), emoji: '\u{1F4CB}\u{1F5D1}\u{FE0F}', small: true, onClick: () => void copyAndDelete() },
    share: { label: t('action_share'), emoji: '\u{1F4E4}', onClick: () => void share() },
    photo: { label: t('photo.add'), emoji: '\u{1F4F7}', onClick: () => void addPhotos() },
    colour: { label: t('tint.title'), emoji: '\u{1F3A8}', onClick: () => setSheet('colour') },
  }

  const actionRow = (
    <QuickActions
      buttons={buttons}
      // Link to a place only while there is a Places tab to link to.
      all={placesOn ? NOTE_ACTIONS : NOTE_ACTIONS.filter((k) => k !== 'places')}
      order={actionOrder}
      onChange={(noteActions) => setSettings({ noteActions })}
      label={t('nlink.actions')}
      status={copied}
    />
  )

  const footerRow = (
    <QuickActions
      buttons={buttons}
      all={placesOn ? NOTE_ACTIONS : NOTE_ACTIONS.filter((k) => k !== 'places')}
      order={actionOrder}
      onChange={(noteActions) => setSettings({ noteActions })}
      label={t('nlink.actions')}
      status={copied}
      footer
    />
  )

  const body = (
    <div ref={bodyRef} className="mx-auto w-full max-w-2xl space-y-5">
      {/* The phone app has it at the bottom of the screen (the page's footer). */}
      {!kit && actionRow}

      {/* Its tags, as chips; 🏷️ Tags or Fine-tune changes them. */}
      {noteTags.length > 0 && (
        <div data-blank className="flex flex-wrap gap-1.5">
          {noteTags.map((x) => (
            <TagChip key={x.id} name={x.name} colour={x.colour} pattern={x.pattern} />
          ))}
        </div>
      )}

      {/* Photos, on this device only; 📷 in the quick actions adds one. */}
      <PhotoStrip owner={photoOwner('note', note.id)} name={note.title || t('c.untitled')} addable={false} />

      {template && (
        <div className="space-y-2">
          {/* On the website the Key box's tab names the template once it has
              values (FieldValues), so the pill would say it twice. */}
          {(phoneScreens() || !template.fields.some((f) => note.fields?.[f.id]?.trim())) && (
            <span className="inline-flex rounded-full border border-slate-700 px-2.5 py-0.5 text-xs font-medium text-slate-400">{template.name}</span>
          )}
          <FieldValues note={note} template={template} />
        </div>
      )}

      <LinkedPeople
        note={note}
        people={people}
        onOpen={(cid) => {
          flush()
          viewContact(cid)
        }}
      />

      <NoteLinkedPlaces
        note={note}
        onLeave={() => {
          flush()
          close(null)
        }}
      />

      {note.location && hasLocation(note.location) && <LocationBlock loc={note.location} />}

      <div data-blank>
        <span data-blank className={label}>
          {t('todo.details')}
        </span>
        {typing ? (
          <textarea
            ref={areaRef}
            aria-label={t('todo.details')}
            rows={3}
            autoFocus
            value={draft}
            onFocus={(e) => {
              const end = e.currentTarget.value.length
              e.currentTarget.setSelectionRange(end, end)
            }}
            onChange={(e) => {
              setDraft(e.target.value)
              draftRef.current = e.target.value
              clearTimeout(timer.current)
              timer.current = setTimeout(() => flushRef.current(), 500)
            }}
            onBlur={() => {
              flush()
              setTyping(false)
            }}
            className="-mx-2 block w-[calc(100%+1rem)] resize-none overflow-hidden rounded-lg border-0 bg-slate-900 px-2 py-1 text-base leading-7 text-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400/60"
          />
        ) : (
          <div
            role="textbox"
            aria-multiline="true"
            aria-readonly="false"
            aria-label={t('todo.details')}
            tabIndex={0}
            onClick={(e) => {
              if ((e.target as HTMLElement).closest('a, button')) return
              setTyping(true)
            }}
            onKeyDown={(e) => {
              if (e.target !== e.currentTarget) return
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                setTyping(true)
              }
            }}
            className="-mx-2 cursor-text rounded-lg px-2 py-1 hover:bg-slate-900/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400/60"
          >
            {draft.trim() ? (
              <p className="whitespace-pre-wrap break-words text-base leading-7 text-slate-200">
                <Linked text={draft} />
              </p>
            ) : (
              <p className="text-base leading-7 text-slate-500">{t('view.nothing_yet')}</p>
            )}
          </div>
        )}
        {/* Room under the text for the keyboard to cover (useKeyboardRoom). */}
        {typing && keyboardRoom > 0 && <div aria-hidden style={{ height: keyboardRoom }} />}
      </div>

      <ReminderList reminders={note.reminders} onChange={(next) => void patch(note.id, { reminders: next })} />
    </div>
  )

  const layers = (
    <>
      {sheet === 'contacts' && <ContactPicker note={note} onClose={() => setSheet(null)} />}
      {sheet === 'tags' && (
        <TagSheet
          value={note.tagIds ?? []}
          onChange={(next) => void patch(note.id, { tagIds: next.length ? next : undefined })}
          onClose={() => setSheet(null)}
          backLabel={note.title || t('c.untitled')}
        />
      )}
      {sheet === 'place' && <LocationEditor note={note} onClose={() => setSheet(null)} />}
      {sheet === 'colour' && <TintSheet value={note.tint} tags={noteTags} onChange={(tint) => void patch(note.id, { tint })} onClose={() => setSheet(null)} />}
      {sheet === 'places' && <NotePlacePicker note={note} onClose={() => setSheet(null)} />}
      {sheet === 'remind' && (
        <ReminderEditor
          onClose={() => setSheet(null)}
          onSave={(r) => {
            setSheet(null)
            void patch(note.id, { reminders: [...(note.reminders ?? []), r] })
            if (kit) {
              void askForNotifications().then((ok) => {
                const next = nextOccurrence(r, Date.now())
                say(ok ? t('rem.set', { when: next ? formatWhen(next, t.locale) : '' }) : t('rem.denied'))
              })
            }
          }}
        />
      )}
    </>
  )

  if (kit) {
    return (
      <kit.Page
        title={note.title || t('c.untitled')}
        editTitle={{
          value: note.title,
          label: t('notes.title'),
          placeholder: t('notes.title_placeholder'),
          onSave: (title) => void patch(note.id, { title }),
          startEditing: fresh?.typeTitle,
          onEnter: () => setTyping(true),
        }}
        backLabel={kit.t('tab_notes')}
        onBack={back}
        // The quick actions at the bottom of the screen, in thumb reach (James,
        // 2026-11-26); out of the way while the keyboard is up for the text.
        footer={typing ? undefined : <div className="mx-auto w-full max-w-2xl">{footerRow}</div>}
        actions={
          <button type="button" className="min-h-[44px] px-2 text-[16px] font-semibold text-orange-400" onClick={fineTune}>
            {kit.t('fine_tune')}
          </button>
        }
      >
        {body}
        {layers}
      </kit.Page>
    )
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onKeyDown={(e) => {
        // Ctrl/⌘+Enter: what's typed is saved and the page closes.
        if (!isSaveKey(e)) return
        e.preventDefault()
        back()
      }}
      className="m-0 flex h-[100dvh] max-h-none w-screen max-w-none flex-col rounded-none border-0 bg-slate-950 p-0 text-slate-200 backdrop:bg-slate-950"
    >
      <div className="shrink-0 border-b border-slate-800 px-4 py-3" style={{ paddingTop: 'calc(0.75rem + env(safe-area-inset-top))' }}>
        <div className="mx-auto flex w-full max-w-2xl items-center gap-3">
          {titleTyping ? (
            <WebTitleBox
              id={titleId}
              value={note.title}
              label={t('notes.title')}
              placeholder={t('notes.title_placeholder')}
              onSave={(title) => title !== note.title && void patch(note.id, { title })}
              onDone={(toText) => {
                setTitleTyping(false)
                if (toText) setTyping(true)
              }}
            />
          ) : (
            // A click on the title types into it, as the phone's bar does.
            <h2 id={titleId} className="min-w-0 flex-1 truncate text-base font-semibold text-slate-100">
              <button
                type="button"
                onClick={() => setTitleTyping(true)}
                title={t('notes.title')}
                className="max-w-full truncate rounded-md px-1 -mx-1 text-left hover:bg-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400"
              >
                {note.title || t('c.untitled')}
              </button>
            </h2>
          )}
          <button type="button" className={`${btnPrimary} shrink-0`} onClick={fineTune}>
            {t('row.fine_tune')}
          </button>
          <button
            type="button"
            onClick={back}
            aria-label={t('c.close')}
            className="shrink-0 rounded-md px-2 py-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400"
          >
            <CloseGlyph />
          </button>
        </div>
      </div>
      <div className="min-h-0 flex-auto overflow-y-auto overscroll-contain px-4 py-5" style={{ paddingBottom: 'calc(1.25rem + env(safe-area-inset-bottom))' }}>
        {body}
      </div>
      {layers}
    </dialog>
  )
}

/**
 * The note's title, typed into in the website's header. Saved as it is typed
 * (so Escape, which closes the page, keeps it) and on leaving. Enter moves on
 * to the text, Escape-in-the-box puts the title back and stops.
 */
function WebTitleBox({
  id,
  value,
  label,
  placeholder,
  onSave,
  onDone,
}: {
  id: string
  value: string
  label: string
  placeholder: string
  onSave: (title: string) => void
  onDone: (toText: boolean) => void
}) {
  const [draft, setDraft] = useState(value)
  const save = useRef(onSave)
  save.current = onSave
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const latest = useRef(draft)
  useEffect(
    () => () => {
      clearTimeout(timer.current)
      save.current(latest.current.trim())
    },
    [],
  )
  return (
    <input
      id={id}
      className={`${inputCls} min-w-0 flex-1 py-1.5 text-base font-semibold`}
      value={draft}
      aria-label={label}
      placeholder={placeholder}
      autoFocus
      autoComplete="off"
      enterKeyHint="next"
      onChange={(e) => {
        setDraft(e.target.value)
        latest.current = e.target.value
        clearTimeout(timer.current)
        timer.current = setTimeout(() => save.current(latest.current.trim()), 400)
      }}
      onBlur={() => onDone(false)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault()
          onDone(true)
        } else if (e.key === 'Escape') {
          // Escape closes the page: saved now, before it goes.
          clearTimeout(timer.current)
          save.current(latest.current.trim())
        }
      }}
    />
  )
}

function Linked({ text }: { text: string }) {
  const theme = useEffectiveTheme()
  const kit = usePhoneKit()
  const linkClassName =
    'break-all text-orange-300 underline underline-offset-4 hover:text-orange-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400'
  if (kit) return <kit.Linkified text={text} linkClassName={linkClassName} />
  return <LinkifiedText text={text} theme={theme} linkClassName={linkClassName} />
}

/** The location, and Open in Maps: the phone's own maps app, OpenStreetMap on the website. */
function LocationBlock({ loc }: { loc: Location }) {
  const t = useT()
  const url = mapsUrl(loc, Capacitor.getPlatform(), t.locale)
  const native = Capacitor.isNativePlatform()
  return (
    <div>
      <span className={label}>{t('nlink.location_label')}</span>
      <div className="rounded-xl border border-slate-800 bg-slate-900 px-3 py-2.5">
        {loc.place && <p className="break-words text-base font-medium text-slate-100">{loc.place}</p>}
        {locationLines(loc, t.locale).map((l, i) => (
          <p key={i} className="break-words text-sm text-slate-300">
            {l}
          </p>
        ))}
        <a
          href={url}
          target="_blank"
          rel="noreferrer"
          onClick={(e) => {
            // Inside the app the web view hands the address to the phone
            // (Apple Maps, or Android's geo: handler) rather than opening it.
            if (native) {
              e.preventDefault()
              window.location.href = url
            }
          }}
          className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-orange-400 underline-offset-4 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400"
        >
          <PinMapGlyph small />
          {t('nlink.open_maps')}
        </a>
      </div>
    </div>
  )
}

/** Link to contact: tick the people in the book this note is about. Each tick saves. */
function ContactPicker({ note, onClose }: { note: Note; onClose: () => void }) {
  const t = useT()
  const contacts = useBookStore((s) => s.contacts)
  const patch = useNoteStore((s) => s.patch)
  const [q, setQ] = useState('')
  const linked = new Set(note.contactIds ?? [])
  const shown = useMemo(() => {
    const f = fold(q.trim())
    return contacts
      .filter((c) => !c.listOnly || linked.has(c.id))
      .filter((c) => !f || fold(`${c.name} ${c.email} ${c.company ?? ''}`).includes(f))
      .sort((a, b) => Number(linked.has(b.id)) - Number(linked.has(a.id)) || a.name.localeCompare(b.name))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contacts, q, note.contactIds])
  const toggle = (cid: string) => {
    const next = linked.has(cid) ? [...linked].filter((x) => x !== cid) : [...linked, cid]
    void patch(note.id, { contactIds: next.length ? next : undefined })
  }
  return (
    <Modal title={t('nlink.contact')} onClose={onClose} backLabel={note.title || t('c.untitled')}>
      <input
        className={`${inputCls} mb-3`}
        type="search"
        value={q}
        aria-label={t('nlink.search')}
        placeholder={t('nlink.search')}
        onChange={(e) => setQ(e.target.value)}
        autoFocus={autoFocusOK()}
      />
      {shown.length === 0 ? (
        <p className="py-6 text-center text-sm text-slate-400">{t('nlink.none')}</p>
      ) : (
        <ul className="space-y-1">
          {shown.map((c) => {
            const on = linked.has(c.id)
            return (
              <li key={c.id}>
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={on}
                  onClick={() => toggle(c.id)}
                  className="flex min-h-[48px] w-full items-center gap-3 rounded-xl px-3 text-left hover:bg-slate-800/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400"
                >
                  <span
                    aria-hidden
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                      on ? 'border-orange-500 bg-orange-500 text-slate-950' : 'border-slate-500 bg-slate-950'
                    }`}
                  >
                    {on && (
                      <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.25">
                        <path d="m3.5 8.5 3 3 6-7" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] text-slate-100">{c.name || t('c.unnamed')}</span>
                    {(c.company || c.email) && <span className="block truncate text-xs text-slate-500">{c.company || c.email}</span>}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
      {!phoneScreens() && (
        <div className="mt-4 flex justify-end">
          <button type="button" className={btnPrimary} onClick={onClose}>
            {t('c.done')}
          </button>
        </div>
      )}
    </Modal>
  )
}

/**
 * Link to location: Place, Street, City, County, Country, with suggestions
 * from the offline lists (LocationFields). A new one starts in this device's
 * country, or — with Tune this app ▸ Fill in my current location — in the
 * nearest town.
 */
function LocationEditor({ note, onClose }: { note: Note; onClose: () => void }) {
  const t = useT()
  const patch = useNoteStore((s) => s.patch)
  const [loc, setLoc] = useState<Location>(() => note.location ?? newLocation())
  // A note made in the last hour counts as new for "Fill in my current location".
  const [isNew] = useState(() => !note.location && Date.now() - note.createdAt < 60 * 60_000)
  useCurrentLocation(isNew, (here) => setLoc((l) => ({ ...l, ...here })))
  const ok = hasLocation(loc)
  return (
    <Modal phone="sheet" title={t('nlink.location')} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault()
          void patch(note.id, { location: ok ? loc : undefined })
          onClose()
        }}
      >
        <LocationFields value={loc} onChange={setLoc} />
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          {note.location ? (
            <button
              type="button"
              className={btnSubtle}
              onClick={() => {
                void patch(note.id, { location: undefined })
                onClose()
              }}
            >
              {t('place.remove')}
            </button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <button type="button" className={btnGhost} onClick={onClose}>
              {t('c.cancel')}
            </button>
            <button type="submit" className={btnPrimary} disabled={!ok}>
              {t('c.save')}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  )
}

/**
 * The note's form (Fine-tune, and a new note): its title and its text. It
 * saves itself as it closes — the back button, the left-edge swipe, Android's
 * back, Escape — and a new note left empty is not kept. A new note then opens
 * on its view.
 */
function NoteForm({ id }: { id: string }) {
  const t = useT()
  const kit = usePhoneKit()
  const existing = useNoteStore((s) => (id === 'new' ? undefined : s.notes.find((n) => n.id === id)))
  const save = useNoteStore((s) => s.save)
  const remove = useNoteStore((s) => s.remove)
  const patchNote = useNoteStore((s) => s.patch)
  // Location as a fold of its own (James, 2026-10-27: "in fine tune give
  // location a collapsible"); open from the start when there is one.
  const [loc, setLoc] = useState<Location>(() => existing?.location ?? newLocation())
  const [locOpen, setLocOpen] = useState(() => hasLocation(existing?.location))
  const locId = useId()
  const close = useNoteStore((s) => s.edit)
  const [title, setTitle] = useState(() => existing?.title ?? useNoteStore.getState().prefillTitle ?? '')
  const [details, setDetails] = useState(existing?.details ?? '')
  const [templateId] = useState(() => existing?.templateId ?? useNoteStore.getState().newTemplate ?? undefined)
  const template = useNoteStore((s) => s.templates.find((x) => x.id === templateId))
  const [fields, setFields] = useState<Record<string, string>>(() => ({ ...(existing?.fields ?? {}) }))
  // The book's tags, as on a to-do (2026-11-03).
  const [tagIds, setTagIds] = useState<string[]>(() => existing?.tagIds ?? [])
  const [confirming, setConfirming] = useState(false)
  const titleId = useId()
  const detailsId = useId()
  const detailsRef = useRef<HTMLTextAreaElement>(null)
  // Made from a search (its title is what was typed): straight to the text,
  // on the phone too — Return was the asking (James, 2026-10-30). After the
  // Modal's own effect, which opens the dialog and would move the focus; the
  // caller flushes this inside the key press so the keyboard stays up.
  const [focusDetails] = useState(() => !existing && useNoteStore.getState().focusDetails)
  useEffect(() => {
    if (focusDetails) detailsRef.current?.focus()
  }, [focusDetails])
  const empty = !title.trim() && !details.trim() && !Object.values(fields).some((v) => v.trim()) && tagIds.length === 0
  // Fine-tune on the phone leaves out the text, which the note's page edits in
  // place (James, 2026-10-27). The title stays, though the bar edits it too
  // (James, 2026-11-03: "in case they didn't realise you could do it on the
  // open page").
  const onPage = Boolean(kit && existing)

  const done = () => {
    if (empty && !existing) close(null)
    else if (empty && existing) setConfirming(true)
    else {
      // A note from a template with no title of its own takes its first text
      // field's value ("Middlemarch" for a Book), so the list has a name for it.
      const first = template?.fields.find((f) => f.type === 'text' && fields[f.id]?.trim())
      const saved = save({ id: existing?.id, title: title.trim() || (first ? fields[first.id].trim() : ''), details, templateId, fields, tagIds })
      // After the save, which writes the note as it was read: the place on top.
      const place = hasLocation(loc) ? loc : undefined
      if (existing && JSON.stringify(place) !== JSON.stringify(existing.location)) void saved.then(() => patchNote(existing.id, { location: place }))
    }
  }

  return (
    <Modal
      title={existing ? t('notes.fine_tune') : t('add_note')}
      onClose={done}
      onSave={done}
      backLabel={existing ? existing.title || t('c.untitled') : kit?.t('tab_notes')}
    >
      <div className="space-y-4">
        <div>
          <label htmlFor={titleId} className={label}>
            {t('notes.title')}
          </label>
          <input
            id={titleId}
            className={inputCls}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t('notes.title_placeholder')}
            autoFocus={autoFocusOK() && !existing && !focusDetails}
          />
        </div>
        {template && template.fields.length > 0 && (
          <fieldset className="space-y-4 rounded-xl border border-slate-800 p-3">
            <legend className="px-1 text-xs font-semibold text-slate-400">{template.name}</legend>
            {template.fields.map((f) => (
              <FieldInput key={f.id} field={f} value={fields[f.id] ?? ''} onChange={(v) => setFields((x) => ({ ...x, [f.id]: v }))} />
            ))}
          </fieldset>
        )}
        {!onPage && (
          <div>
            <label htmlFor={detailsId} className={label}>
              {t('todo.details')}
            </label>
            <GrowingTextarea
              textareaRef={detailsRef}
              id={detailsId}
              className={textareaCls}
              rows={template ? 6 : phoneScreens() ? 14 : 10}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
            />
          </div>
        )}
        <div>
          <span className={label}>{t('field.tags')}</span>
          <TagPicker value={tagIds} onChange={setTagIds} />
        </div>
        {existing && (
          <div className="rounded-lg border border-slate-800">
            <button
              type="button"
              onClick={() => setLocOpen((o) => !o)}
              aria-expanded={locOpen}
              aria-controls={locId}
              className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-slate-800/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400"
            >
              <span className="text-sm font-medium text-slate-300">{t('nlink.location_label')}</span>
              <svg
                viewBox="0 0 16 16"
                className={`h-3.5 w-3.5 shrink-0 text-slate-500 transition-transform ${locOpen ? 'rotate-180' : ''}`}
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden
              >
                <path d="m4 6 4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            {locOpen && (
              <div id={locId} className="px-3 pb-3">
                <LocationFields value={loc} onChange={setLoc} />
              </div>
            )}
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          {existing ? (
            <button type="button" className={btnSubtle} onClick={() => setConfirming(true)}>
              {t('c.delete')}
            </button>
          ) : (
            <span />
          )}
          <button type="button" className={btnPrimary} onClick={done} disabled={empty && !existing} title={`${t('c.done')} (${saveKeyLabel()})`}>
            {t('c.done')}
          </button>
        </div>
      </div>
      {confirming && existing && (
        <Modal phone="sheet" title={t('notes.delete_title')} onClose={() => setConfirming(false)}>
          <p className="text-sm text-slate-300">
            {t('del.ask_before')}
            <span className="font-semibold text-slate-100">{existing.title || t('c.untitled')}</span>
            {t('del.ask_after')}
          </p>
          <p className="mt-2 text-sm text-slate-500">{t('notes.no_undo')}</p>
          <div className="mt-5 flex justify-end gap-2">
            <button type="button" className={btnGhost} onClick={() => setConfirming(false)} autoFocus={autoFocusOK()}>
              {t('c.keep')}
            </button>
            <button type="button" className={btnDanger} onClick={() => void remove(existing.id)}>
              {t('c.delete')}
            </button>
          </div>
        </Modal>
      )}
    </Modal>
  )
}

/**
 * On a contact's view: the notes linked to them. Swipe left to unlink (with
 * Undo), right to pin or unpin the note. Nothing when there are none.
 */
export function LinkedNotes({ contactId }: { contactId: string }) {
  const t = useT()
  const notes = useNoteStore((s) => s.notes)
  const view = useNoteStore((s) => s.view)
  const patch = useNoteStore((s) => s.patch)
  const setPinned = useNoteStore((s) => s.setPinned)
  const linked = notes.filter((n) => n.contactIds?.includes(contactId))
  const setLink = (noteId: string, on: boolean) => {
    const n = useNoteStore.getState().notes.find((x) => x.id === noteId)
    if (!n) return
    const ids = new Set(n.contactIds ?? [])
    if (on) ids.add(contactId)
    else ids.delete(contactId)
    void patch(noteId, { contactIds: ids.size ? [...ids] : undefined })
  }
  const undo = useUndo<Note[]>(async (ns) => ns.forEach((n) => setLink(n.id, true)))
  const kit = usePhoneKit()
  const sel = useHoldSelect(linked.map((n) => n.id), Boolean(kit))
  if (linked.length === 0 && !undo.item) return null
  return (
    <div>
      {linked.length > 0 && <span className={label}>{t('nlink.linked_notes')}</span>}
      <SelectBar
        select={sel}
        total={linked.length}
        actions={[
          { label: t('todo.pin'), onClick: (ids) => void setPinned(ids, true) },
          {
            label: t('nlink.unlink'),
            danger: true,
            onClick: (ids) => {
              const ns = linked.filter((n) => ids.includes(n.id))
              undo.deleted(ns)
              ns.forEach((n) => setLink(n.id, false))
            },
          },
        ]}
      />
      <SwipeGroup>
        <ul className="space-y-2">
          {linked.map((n) => {
            const name = n.title || t('c.untitled')
            const unlink = () => {
              undo.deleted([n])
              setLink(n.id, false)
            }
            const pin = () => void setPinned([n.id], !n.pinnedAt)
            return (
              <li key={n.id}>
                <SwipeItem
                  id={n.id}
                  select={sel}
                  name={name}
                  left={pinSwipe(Boolean(n.pinnedAt), name, pin)}
                  right={removeSwipe('unlink', t('nlink.unlink'), t('nlink.unlink_label', { name }), unlink)}
                  focus={[
                    { label: n.pinnedAt ? t('todo.unpin_label', { title: name }) : t('todo.pin_label', { title: name }), onClick: pin },
                    { label: t('nlink.unlink_label', { name }), onClick: unlink },
                  ]}
                >
                  <button
                    type="button"
                    onClick={() => view(n.id)}
                    className="flex w-full items-center gap-3 rounded-xl border border-slate-800 bg-slate-900 px-3 py-2.5 text-left hover:border-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400"
                  >
                    <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-orange-400" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                      <path d="M7 3h7l4 4v14H7zM14 3v4h4M10 12h5M10 16h5" />
                    </svg>
                    <span className="min-w-0 flex-1 truncate text-sm font-medium text-slate-100">{name}</span>
                  </button>
                </SwipeItem>
              </li>
            )
          })}
        </ul>
      </SwipeGroup>
      {undo.item && (
        <UndoBar
          title=""
          text={undo.item.length === 1 ? t('nlink.unlinked', { name: undo.item[0].title || t('c.untitled') }) : t.plural('sel.unlinked', undo.item.length)}
          onUndo={() => void undo.undo()}
        />
      )}
    </div>
  )
}

/**
 * A note's linked people, as rows (they used to be chips): tap to open the
 * person; swipe left to unlink (with Undo), right to call them (or email them
 * when there is no number).
 */
function LinkedPeople({ note, people, onOpen }: { note: Note; people: Contact[]; onOpen: (id: string) => void }) {
  const t = useT()
  const patch = useNoteStore((s) => s.patch)
  const setLink = (cid: string, on: boolean) => {
    const n = useNoteStore.getState().notes.find((x) => x.id === note.id)
    if (!n) return
    const ids = new Set(n.contactIds ?? [])
    if (on) ids.add(cid)
    else ids.delete(cid)
    void patch(note.id, { contactIds: ids.size ? [...ids] : undefined })
  }
  const undo = useUndo<Contact[]>(async (cs) => cs.forEach((c) => setLink(c.id, true)))
  const kit = usePhoneKit()
  const sel = useHoldSelect(people.map((c) => c.id), Boolean(kit))
  if (people.length === 0 && !undo.item) return null
  return (
    <div>
      {people.length > 0 && <span className={label}>{t('nlink.contacts_label')}</span>}
      <SelectBar
        select={sel}
        total={people.length}
        actions={[
          {
            label: t('nlink.unlink'),
            danger: true,
            onClick: (ids) => {
              const cs = people.filter((c) => ids.includes(c.id))
              undo.deleted(cs)
              cs.forEach((c) => setLink(c.id, false))
            },
          },
        ]}
      />
      <SwipeGroup>
        <ul className="space-y-2">
          {people.map((c) => {
            const name = c.name || t('c.unnamed')
            const unlink = () => {
              undo.deleted([c])
              setLink(c.id, false)
            }
            const phone = c.phone.replace(/[^\d+]/g, '')
            const email = c.email.trim()
            const reach = phone
              ? actionSwipe('call', t('action_call'), t('nlink.call_label', { name }), () => (window.location.href = `tel:${phone}`))
              : email
                ? actionSwipe('mail', t('action_email'), t('nlink.email_label', { name }), () => (window.location.href = `mailto:${email}`))
                : undefined
            return (
              <li key={c.id}>
                <SwipeItem
                  id={c.id}
                  select={sel}
                  name={name}
                  left={reach}
                  right={removeSwipe('unlink', t('nlink.unlink'), t('nlink.unlink_person', { name }), unlink)}
                  focus={[{ label: t('nlink.unlink_person', { name }), onClick: unlink }]}
                >
                  <button
                    type="button"
                    onClick={() => onOpen(c.id)}
                    className="flex w-full items-center gap-3 rounded-xl border border-slate-800 bg-slate-900 px-3 py-2.5 text-left hover:border-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400"
                  >
                    <span className="text-orange-400">
                      <PersonGlyph />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-slate-100">{name}</span>
                      {(c.company || c.email || c.phone) && <span className="block truncate text-xs text-slate-500">{c.company || c.phone || c.email}</span>}
                    </span>
                  </button>
                </SwipeItem>
              </li>
            )
          })}
        </ul>
      </SwipeGroup>
      {undo.item && (
        <UndoBar
          title=""
          text={undo.item.length === 1 ? t('nlink.unlinked', { name: undo.item[0].name || t('c.unnamed') }) : t.plural('sel.unlinked', undo.item.length)}
          onUndo={() => void undo.undo()}
        />
      )}
    </div>
  )
}

const g = (small?: boolean) => ({
  viewBox: '0 0 24 24',
  className: small ? 'h-4 w-4' : 'h-5 w-5',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
})
const PersonGlyph = ({ small }: { small?: boolean }) => (
  <svg {...g(small)}>
    <circle cx="12" cy="8.5" r="3.8" />
    <path d="M4.5 20c1.2-3.6 4-5.5 7.5-5.5s6.3 1.9 7.5 5.5" />
  </svg>
)
const PinMapGlyph = ({ small }: { small?: boolean }) => (
  <svg {...g(small)}>
    <path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11Z" />
    <circle cx="12" cy="10" r="2.4" />
  </svg>
)
const NoteGlyph = () => (
  <svg {...g()}>
    <path d="M7 3h7l4 4v14H7zM14 3v4h4M10 12h5M10 16h5" />
  </svg>
)
const PlusGlyph = () => (
  <svg {...g()}>
    <path d="M12 5v14M5 12h14" />
  </svg>
)
const TemplateGlyph = () => (
  <svg {...g()}>
    <rect x="4" y="4" width="16" height="16" rx="2.5" />
    <path d="M8 9h8M8 13h3M13 13h3M8 17h3M13 17h3" />
  </svg>
)

/**
 * How much of the page the on-screen keyboard covers, while `on` (James,
 * 2026-11-18: "when typing on the note and then get to the bottom move the
 * page up so it doesn't go behind the onscreen keyboard"). useTypingRoom
 * scrolls the line being typed above the keyboard, but on iOS the keyboard
 * lies OVER the web view rather than shrinking it, so at the end of a note
 * there was nothing left to scroll: the last lines stayed under the keys. A
 * spacer this tall under the text gives the scroll that room. Where the
 * keyboard does shrink the page (Android), the two heights match and it is 0.
 */
function useKeyboardRoom(on: boolean, area: React.RefObject<HTMLTextAreaElement>): number {
  const [room, setRoom] = useState(0)
  useEffect(() => {
    const vv = window.visualViewport
    if (!on || !vv) {
      setRoom(0)
      return
    }
    const read = () => {
      const covered = Math.round(window.innerHeight - vv.height)
      setRoom(covered > 80 ? covered + 24 : 0)
    }
    read()
    vv.addEventListener('resize', read)
    return () => vv.removeEventListener('resize', read)
  }, [on])
  // The room arrives a render after the keyboard: ask useTypingRoom to look
  // again now that there is somewhere to scroll to.
  useEffect(() => {
    if (room > 0 && document.activeElement === area.current) area.current?.dispatchEvent(new Event('keyup'))
  }, [room, area])
  return room
}
