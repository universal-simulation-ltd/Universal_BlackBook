import { useEffect, useId, useState } from 'react'
import { PhotoStrip, useAddPhotos } from './Photos'
import { FullPage } from './FullPage'
import { QuickActions, type QuickButton } from './QuickActions'
import { TagSheet } from './TagSheet'
import { TintSheet } from './Tint'
import { PLACE_ACTIONS, type PlaceAction } from '../lib/quickActions'
import { copyText } from '../lib/clipboard'
import { shareText } from '../lib/share'
import { useSettingsStore } from '../stores/settingsStore'
import { useNativeNav } from '../native/nav'
import { photoOwner } from '../lib/photos'
import { Capacitor } from '@capacitor/core'
import { GrowingTextarea } from '@unisim/sdk'
import { mapsUrl } from '../lib/notes'
import { hasLocation, locationLines, type Location } from '../lib/geo'
import { isList } from '../lib/lists'
import { newestComments, websiteUrl, type Place, type PlaceComment } from '../lib/places'
import type { Tag } from '../lib/types'
import { useBookStore } from '../stores/bookStore'
import { usePlaceStore } from '../stores/placeStore'
import { useT } from '../i18n'
import { autoFocusOK, usePhoneKit } from '../native/kit'
import { PlaceLinks } from './PlaceLinks'
import { TagChip } from './TagChip'
import { btnGhost, btnSubtle, label, textareaCls, fieldInput, fieldWrap } from './ui'
import { AddField } from './ContactMore'
import { LocationSheet } from './LocationSheet'
import { Modal } from './Modal'
import { newLocation } from './currentLocation'
import { TapToEdit } from './TapToEdit'
import { FormatBar, TextInPlaceBox, useFormatButton, useSavedText, type TextInPlace } from './TextInPlace'

/** What a place's quick actions open over its page. */
type PlaceSheet = 'tags' | 'colour' | 'phone' | 'website'

/**
 * A place's page (James, 2026-11-20: "you put a place in and then you make
 * comments around that place and then link it to people that are associated
 * with that place as well as notes"). Tapping a place opens this, not its
 * form: the quick actions (📍 📞 🌐 📌), the address, its notes and tags,
 * then its comments (newest first, with a box to add one) and the people and
 * notes linked to it. Fine-tune opens the form for the rest.
 *
 * A new place opens here too, the way a new person does ("more like the
 * people form", 2026-11-20): a name box and a notes box on the page, and 📍
 * fills in roughly where you are (the nearest town, worked out on the
 * device), which you can still change. Left empty, it is not kept.
 */
export function PlaceDetail({ id }: { id: string }) {
  const t = useT()
  const place = usePlaceStore((s) => s.places.find((p) => p.id === id))
  const fresh = usePlaceStore((s) => s.fresh === id)
  const closePage = usePlaceStore((s) => s.closePage)
  const view = usePlaceStore((s) => s.view)
  const edit = usePlaceStore((s) => s.edit)
  const patch = usePlaceStore((s) => s.patch)
  const tags = useBookStore((s) => s.tags)
  const nameId = useId()
  const detailsId = useId()
  const [locating, setLocating] = useState<Location | null>(null)
  const [sheet, setSheet] = useState<PlaceSheet | null>(null)
  const kit = usePhoneKit()
  const { text, flush } = useSavedText({ stored: place?.details ?? '', save: (details) => void patch(id, { details }) })
  // Deleted (here or by another device's sync): nothing to show.
  useEffect(() => {
    if (!place) view(null)
  }, [place, view])
  if (!place) return null
  const byId = new Map(tags.map((x) => [x.id, x]))
  const chips = place.tagIds.map((x) => byId.get(x)).filter((x): x is Tag => Boolean(x) && !isList(x!))
  const located = hasLocation(place.location)
  const address = located ? locationLines(place.location!, t.locale) : []
  const title = fresh && !place.name.trim() ? t('place.new_title') : place.name || t('c.unnamed')
  const close = () => {
    flush()
    void closePage()
  }

  return (
    <FullPage
      title={title}
      editTitle={
        fresh
          ? undefined
          : { value: place.name, label: t('form.name'), placeholder: t('place.name_where'), onSave: (name) => name.trim() && void patch(place.id, { name: name.trim() }) }
      }
      backLabel={t('tab_places')}
      onClose={close}
      onFineTune={() => {
        flush()
        edit(place.id)
      }}
      actions={kit && text.formatting ? <FormatBar text={text} footer /> : <PlaceQuickActions place={place} text={text} onLocate={() => setLocating(place.location ?? newLocation())} onSheet={setSheet} />}
      layers={
        <>
          {locating && (
            <LocationSheet
              start={locating}
              ask={!located}
              hasOne={located}
              onSave={(location) => void patch(place.id, { location })}
              onName={place.name.trim() ? undefined : (name) => void patch(place.id, { name })}
              onClose={() => setLocating(null)}
            />
          )}
          {sheet === 'tags' && (
            <TagSheet value={place.tagIds} onChange={(tagIds) => void patch(place.id, { tagIds })} onClose={() => setSheet(null)} backLabel={place.name || t('c.unnamed')} />
          )}
          {sheet === 'colour' && <TintSheet value={place.tint} tags={chips} onChange={(tint) => void patch(place.id, { tint })} onClose={() => setSheet(null)} />}
          {(sheet === 'phone' || sheet === 'website') && (
            <Modal phone="sheet" title={t(sheet === 'phone' ? 'more.add_phone' : 'place.add_website')} onClose={() => setSheet(null)}>
              <AddField
                label={t(sheet === 'phone' ? 'place.phone' : 'place.website')}
                type={sheet === 'phone' ? 'tel' : 'url'}
                start={place[sheet]}
                onCancel={() => setSheet(null)}
                onSave={(v) => {
                  setSheet(null)
                  void patch(place.id, { [sheet]: v })
                }}
              />
            </Modal>
          )}
        </>
      }
    >
      {fresh && (
        <div>
          <label htmlFor={nameId} className={label}>
            {t('form.name')}
          </label>
          <span className={fieldWrap}>
            <input
              id={nameId}
              className={`${fieldInput} text-lg font-semibold`}
              value={place.name}
              placeholder={t('place.name_where')}
              autoComplete="off"
              autoFocus={autoFocusOK()}
              onChange={(e) => void patch(place.id, { name: e.target.value })}
              onBlur={(e) => {
                const v = e.target.value.trim()
                if (v !== e.target.value) void patch(place.id, { name: v })
              }}
            />
          </span>
        </div>
      )}

      {located && (
        <div className="flex items-start justify-between gap-3">
          <TapToEdit title={t('place.change_location')} className="-mx-2 -my-1 min-w-0 flex-1 px-2 py-1" onEdit={() => setLocating(place.location ?? newLocation())}>
            <address className="text-sm not-italic text-slate-300">
              {address.map((line, i) => (
                <span key={i} className="block">
                  {line}
                </span>
              ))}
            </address>
          </TapToEdit>
          <button type="button" className={btnSubtle} onClick={() => setLocating(place.location ?? newLocation())}>
            {t('place.change_location')}
          </button>
        </div>
      )}
      {chips.length > 0 && (
        <div className="u-chips" data-u-density="regular">
          {chips.map((c) => (
            <TagChip key={c.id} name={c.name} colour={c.colour} pattern={c.pattern} />
          ))}
        </div>
      )}
      {/* Photos, on this device only; 📷 in the quick actions adds one. */}
      <PhotoStrip owner={photoOwner('place', place.id)} name={place.name || t('c.untitled')} addable={false} />
      <div>
        <span id={detailsId} className={label}>
          {t('place.details')}
        </span>
        <TextInPlaceBox text={text} name={t('place.details')} placeholder={t('place.details_placeholder')} boxed={fresh} onLeave={flush} />
      </div>

      <PlaceComments place={place} />

      <PlaceLinks place={place} onLeave={close} />
    </FullPage>
  )
}

/**
 * A place's quick actions, the pattern every page has (James, 2026-11-30):
 * two of your own (📍 directions — or, with no address yet, roughly where you
 * are — and 📞 call to start), a "+" to keep another, and "…" for any of the
 * rest once: 🌐 website, 📌 pin, 📷 a photo, 🏷️ tags, 🎨 the card's colour,
 * share and copy. Call and Website with nothing to use ask for just that in a
 * small box, as on a person (James, 2026-12-28), never the whole Fine-tune.
 */
function PlaceQuickActions({ place, text: details, onLocate, onSheet }: { place: Place; text: TextInPlace; onLocate: () => void; onSheet: (sheet: PlaceSheet) => void }) {
  const t = useT()
  const setPinned = usePlaceStore((s) => s.setPinned)
  const order = useSettingsStore((s) => s.placeActions)
  const setSettings = useSettingsStore((s) => s.set)
  const addPhotos = useAddPhotos(photoOwner('place', place.id))
  const kit = usePhoneKit()
  const say = useNativeNav((s) => s.say)
  const [status, setStatus] = useState<string | null>(null)
  const native = Capacitor.isNativePlatform()
  const located = hasLocation(place.location)
  const maps = located ? mapsUrl({ ...place.location!, place: place.name }, Capacitor.getPlatform(), t.locale) : null
  const tel = place.phone.replace(/[^\d+]/g, '')
  const web = websiteUrl(place.website)
  const go = (url: string, newTab: boolean) => {
    // Inside the app the web view hands the link to the phone.
    if (native || !newTab) window.location.href = url
    else window.open(url, '_blank', 'noopener,noreferrer')
  }
  const tell = (message: string) => {
    if (kit) return say(message)
    setStatus(message)
    setTimeout(() => setStatus(null), 2000)
  }
  const text = () => [place.name, ...(located ? locationLines(place.location!, t.locale) : []), place.phone, place.website].map((v) => v.trim()).filter(Boolean).join('\n')
  const formatButton = useFormatButton(details)
  const buttons: Record<PlaceAction, QuickButton> = {
    place: { emoji: '\u{1F4CD}', label: located ? t('place.directions') : t('qa.add_short'), listLabel: located ? undefined : t('nlink.location_label'), muted: !located, onClick: () => (maps ? go(maps, true) : onLocate()) },
    call: { emoji: '\u{1F4DE}', label: tel ? t('place.call') : t('qa.add_short'), listLabel: t('place.call'), muted: !tel, onClick: () => (tel ? go(`tel:${tel}`, false) : onSheet('phone')) },
    web: { emoji: '\u{1F310}', label: web ? t('place.website_open') : t('qa.add_short'), listLabel: t('place.website_open'), muted: !web, onClick: () => (web ? go(web, true) : onSheet('website')) },
    pin: {
      emoji: '\u{1F4CC}',
      label: place.pinnedAt ? t('todo.unpin') : t('todo.pin'),
      pressed: Boolean(place.pinnedAt),
      onClick: () => void setPinned(place.id, !place.pinnedAt),
    },
    photo: { emoji: '\u{1F4F7}', label: t('photo.add'), onClick: () => void addPhotos() },
    tags: { emoji: '\u{1F3F7}\u{FE0F}', label: t('field.tags'), onClick: () => onSheet('tags') },
    colour: { emoji: '\u{1F3A8}', label: t('tint.title'), onClick: () => onSheet('colour') },
    share: {
      emoji: '\u{1F4E4}',
      label: t('action_share'),
      onClick: () =>
        void shareText(place.name || t('c.unnamed'), text()).then((done) => {
          if (done === 'copied') tell(t('notes.copied'))
          else if (done === 'failed') tell(t('export.copy_failed'))
        }),
    },
    copy: { emoji: '\u{1F4CB}', label: t('notes.copy'), onClick: () => void copyText(text()).then((ok) => tell(ok ? t('notes.copied') : t('export.copy_failed'))) },
    format: formatButton,
  }
  return (
    <QuickActions
      buttons={buttons}
      all={PLACE_ACTIONS}
      order={order}
      onChange={(placeActions) => setSettings({ placeActions })}
      label={t('actions_label')}
      status={status}
      footer={Boolean(kit)}
    />
  )
}

/** "20 Nov 2026, 15:02" in the app's language. */
function when(at: number, locale: string): string {
  try {
    return new Date(at).toLocaleString(locale, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
  } catch {
    return new Date(at).toLocaleString()
  }
}

/** A place's comments: a box to add one, then the comments, newest first. */
function PlaceComments({ place }: { place: Place }) {
  const t = useT()
  const addComment = usePlaceStore((s) => s.addComment)
  const removeComment = usePlaceStore((s) => s.removeComment)
  const restoreComment = usePlaceStore((s) => s.restoreComment)
  const [text, setText] = useState('')
  const [gone, setGone] = useState<PlaceComment | null>(null)
  const boxId = useId()
  const comments = newestComments(place)

  // The Undo for a deleted comment lasts six seconds, as a deleted row's does.
  useEffect(() => {
    if (!gone) return
    const timer = setTimeout(() => setGone(null), 6000)
    return () => clearTimeout(timer)
  }, [gone])

  const post = () => {
    if (!text.trim()) return
    void addComment(place.id, text)
    setText('')
  }

  return (
    <section aria-labelledby={`${boxId}-h`} className="space-y-3">
      <h3 id={`${boxId}-h`} className={label}>
        {t('place.comments')}
      </h3>
      <div className="space-y-2">
        <label htmlFor={boxId} className="sr-only">
          {t('place.comment_add')}
        </label>
        <GrowingTextarea
          id={boxId}
          className={textareaCls}
          rows={2}
          value={text}
          placeholder={t('place.comment_placeholder')}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            // Ctrl/⌘+Enter adds it; Enter alone is a new line.
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
              e.preventDefault()
              e.stopPropagation()
              post()
            }
          }}
        />
        <div className="flex justify-end">
          <button type="button" className={btnGhost} disabled={!text.trim()} onClick={post}>
            {t('place.comment_post')}
          </button>
        </div>
      </div>
      {gone && (
        <p role="status" className="flex items-center justify-between gap-2 rounded-lg bg-slate-800/60 px-3 py-2 text-sm text-slate-300">
          {t('place.comment_deleted')}
          <button
            type="button"
            className={btnSubtle}
            onClick={() => {
              void restoreComment(place.id, gone)
              setGone(null)
            }}
          >
            {t('todo.undo')}
          </button>
        </p>
      )}
      {comments.length === 0 ? (
        <p className="text-sm text-slate-500">{t('place.no_comments')}</p>
      ) : (
        <ul className="space-y-2">
          {comments.map((c) => (
            <li key={c.id} className="rounded-lg border border-slate-800 px-3 py-2">
              <p className="whitespace-pre-wrap break-words text-sm text-slate-200">{c.text}</p>
              <div className="mt-1 flex items-center justify-between gap-2">
                <span className="text-xs text-slate-500">{c.at ? when(c.at, t.locale) : ''}</span>
                <button
                  type="button"
                  className="rounded px-1.5 py-0.5 text-xs text-slate-500 hover:text-red-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400"
                  aria-label={t('place.comment_delete_label', { when: c.at ? when(c.at, t.locale) : '' })}
                  onClick={() => {
                    setGone(c)
                    void removeComment(place.id, c.id)
                  }}
                >
                  {t('c.delete')}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

/**
 * A place's Directions, Call and Website, as buttons across the top of its
 * page and form — the ones it has the details for. Directions opens the
 * device's own maps app (Apple Maps, Android's geo: handler, OpenStreetMap on
 * the website), as a note's location does.
 */
export function PlaceActions({ place }: { place: Place }) {
  const t = useT()
  const native = Capacitor.isNativePlatform()
  const maps = place.location && hasLocation(place.location) ? mapsUrl({ ...place.location, place: place.name }, Capacitor.getPlatform(), t.locale) : null
  const tel = place.phone.replace(/[^\d+]/g, '')
  const web = websiteUrl(place.website)
  if (!maps && !tel && !web) return null
  const cls = `${btnGhost} flex-1 justify-center`
  return (
    <div className="flex flex-wrap gap-2">
      {maps && (
        <a
          href={maps}
          target="_blank"
          rel="noreferrer"
          className={cls}
          onClick={(e) => {
            // Inside the app the web view hands the address to the phone.
            if (native) {
              e.preventDefault()
              window.location.href = maps
            }
          }}
        >
          <span aria-hidden>🧭</span>
          {t('place.directions')}
        </a>
      )}
      {tel && (
        <a href={`tel:${tel}`} className={cls}>
          <span aria-hidden>📞</span>
          {t('place.call')}
        </a>
      )}
      {web && (
        <a href={web} target="_blank" rel="noreferrer" className={cls}>
          <span aria-hidden>🌐</span>
          {t('place.website_open')}
        </a>
      )}
    </div>
  )
}
