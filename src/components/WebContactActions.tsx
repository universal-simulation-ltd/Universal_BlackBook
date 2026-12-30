import { useState } from 'react'
import { Capacitor } from '@capacitor/core'
import { hasLocation, locationText, type Location } from '../lib/geo'
import { mapsUrl } from '../lib/notes'
import { CONTACT_ACTIONS, type ContactAction } from '../lib/quickActions'
import { copyText } from '../lib/clipboard'
import { shareText } from '../lib/share'
import { formatBirthday } from '../lib/birthday'
import type { Contact } from '../lib/types'
import { useBookStore } from '../stores/bookStore'
import { useFamilyStore } from '../stores/familyStore'
import { useSettingsStore } from '../stores/settingsStore'
import { useT } from '../i18n'
import { AddField, DeleteContact } from './ContactMore'
import { newLocation } from './currentLocation'
import { LocationSheet } from './LocationSheet'
import { Modal } from './Modal'
import { PersonPlacePicker, usePersonPlace } from './PlaceLinks'
import { FamilyPicker } from './Families'
import { usePortraitAction } from './Photos'
import { photoOwner } from '../lib/photos'
import { QuickActions, type QuickButton } from './QuickActions'
import { TagSheet } from './TagSheet'
import { TintSheet } from './Tint'
import { useFormatButton, type TextInPlace } from './TextInPlace'

/** The person as plain text, never the note (it is private): what Copy and Share hand on. */
function asText(c: Contact): string {
  return [c.name, c.company, c.phone, c.email, c.address, c.birthdate ? formatBirthday(c.birthdate) : '']
    .map((v) => (v ?? '').trim())
    .filter(Boolean)
    .join('\n')
}

/**
 * A person's quick actions on the website (James, 2026-11-30: "Check People
 * has quick actions too", the same pattern as everywhere: two of your own, a
 * "+" to keep another, "…" for any of the rest once). The phone app has its
 * own (native/ContactActions, with the phone's sheets); the order is the same
 * setting, so it follows the account between the two. Anything with nothing
 * to use yet — a call with no number — asks for just that in a small dialog,
 * as the phone does, never the whole Fine-tune form (James, 2026-12-28).
 */
export function WebContactActions({ contact, onRemind, text }: { contact: Contact; onRemind: () => void; text: TextInPlace }) {
  const t = useT()
  const patch = useBookStore((s) => s.patchContact)
  const setPinned = useBookStore((s) => s.setPinned)
  const setListHidden = useBookStore((s) => s.setListHidden)
  const setBirthdayHidden = useBookStore((s) => s.setBirthdayHidden)
  const allTags = useBookStore((s) => s.tags)
  const order = useSettingsStore((s) => s.contactActions)
  const setSettings = useSettingsStore((s) => s.set)
  const [sheet, setSheet] = useState<'tags' | 'colour' | 'phone' | 'email' | 'address' | 'delete' | null>(null)
  const [status, setStatus] = useState<string | null>(null)
  const phone = contact.phone.trim()
  const dial = phone.replace(/[^\d+]/g, '')
  const email = contact.email.trim()
  const place: Location | undefined = contact.location ?? (contact.address?.trim() ? { street: contact.address.trim() } : undefined)
  const located = hasLocation(place)
  // No address of their own: a linked place's, or link one (James, 2026-12-18).
  const linked = usePersonPlace(contact.id)
  const target = located ? place : linked.where
  const [placePicking, setPlacePicking] = useState(false)
  const inFamily = useFamilyStore((s) => s.families.some((f) => f.contactIds.includes(contact.id)))
  const [familyPicking, setFamilyPicking] = useState(false)
  const pinned = contact.pinnedAt !== undefined
  const say = (message: string) => {
    setStatus(message)
    setTimeout(() => setStatus(null), 2000)
  }
  const go = (href: string, newTab = false) => {
    if (newTab) window.open(href, '_blank', 'noopener,noreferrer')
    else window.location.href = href
  }

  const photo = usePortraitAction(photoOwner('contact', contact.id), contact.name || t('c.unnamed'))
  const formatButton = useFormatButton(text)
  const buttons: Record<ContactAction, QuickButton> = {
    call: { label: phone ? t('action_call') : t('qa.add_short'), listLabel: t('action_call'), emoji: '\u{1F4DE}', muted: !phone, onClick: () => (phone ? go(`tel:${dial}`) : setSheet('phone')) },
    message: { label: phone ? t('action_message') : t('qa.add_short'), listLabel: t('action_message'), emoji: '\u{1F4AC}', muted: !phone, onClick: () => (phone ? go(`sms:${dial}`) : setSheet('phone')) },
    email: { label: email ? t('action_email') : t('qa.add_short'), listLabel: t('action_email'), emoji: '\u{2709}\u{FE0F}', muted: !email, onClick: () => (email ? go(`mailto:${email}`) : setSheet('email')) },
    place: {
      label: target ? t('nlink.location_label') : t('qa.add_short'),
      listLabel: t('nlink.location_label'),
      emoji: '\u{1F4CD}',
      muted: !target,
      onClick: () => (target ? go(mapsUrl(target, Capacitor.getPlatform(), t.locale), true) : linked.on ? setPlacePicking(true) : setSheet('address')),
    },
    tags: { label: t('field.tags'), emoji: '\u{1F3F7}\u{FE0F}', onClick: () => setSheet('tags') },
    share: {
      label: t('action_share'),
      emoji: '\u{1F4E4}',
      onClick: () =>
        void shareText(contact.name, asText(contact)).then((done) => {
          if (done === 'copied') say(t('share_copied'))
          else if (done === 'failed') say(t('export.copy_failed'))
        }),
    },
    remind: { label: t('rem.add'), emoji: '\u{1F514}', onClick: onRemind },
    copy: { label: t('notes.copy'), emoji: '\u{1F4CB}', onClick: () => void copyText(asText(contact)).then((ok) => say(ok ? t('share_copied') : t('export.copy_failed'))) },
    pin: { label: pinned ? t('more.unpin') : t('more.pin'), emoji: '\u{1F4CC}', pressed: pinned, onClick: () => void setPinned(contact.id, !pinned) },
    colour: { label: t('tint.title'), emoji: '\u{1F3A8}', onClick: () => setSheet('colour') },
    family: { label: inFamily ? t('fam.label') : t('qa.add_short'), listLabel: t('fam.label'), emoji: '\u{1F46A}', muted: !inFamily, onClick: () => setFamilyPicking(true) },
    photo: photo.button,
    format: formatButton,
  }

  // Only ever in the "…": what the page's own "⋯" held that this row did not
  // (James, 2026-12-28: one "…" on the page, not two).
  const extra = [
    { id: 'list', label: contact.hideFromList ? t('row.show_list_title') : t('row.hide_list_title'), onClick: () => void setListHidden(contact.id, !contact.hideFromList) },
    ...(contact.birthdate
      ? [{ id: 'birthdays', label: contact.hideBirthday ? t('row.show_birthdays_title') : t('row.hide_birthdays_title'), onClick: () => void setBirthdayHidden(contact.id, !contact.hideBirthday) }]
      : []),
    { id: 'delete', label: t('del.title'), onClick: () => setSheet('delete') },
  ]

  return (
    <>
      <QuickActions buttons={buttons} all={CONTACT_ACTIONS} order={order} onChange={(contactActions) => setSettings({ contactActions })} label={t('actions_label')} status={status} extra={extra} />
      {sheet === 'tags' && (
        <TagSheet value={contact.tagIds} onChange={(tagIds) => void patch(contact.id, { tagIds })} onClose={() => setSheet(null)} backLabel={contact.name || t('c.unnamed')} />
      )}
      {sheet === 'colour' && (
        <TintSheet
          value={contact.tint}
          tags={contact.tagIds.map((id) => allTags.find((x) => x.id === id)).filter((x) => x !== undefined)}
          onChange={(tint) => void patch(contact.id, { tint })}
          onClose={() => setSheet(null)}
        />
      )}
      {sheet === 'phone' && (
        <Modal title={t('more.add_phone')} onClose={() => setSheet(null)}>
          <AddField
            label={t('field.phone')}
            type="tel"
            onCancel={() => setSheet(null)}
            onSave={(v) => {
              setSheet(null)
              void patch(contact.id, { phone: v })
            }}
          />
        </Modal>
      )}
      {sheet === 'email' && (
        <Modal title={t('more.add_email')} onClose={() => setSheet(null)}>
          <AddField
            label={t('field.email')}
            type="email"
            onCancel={() => setSheet(null)}
            onSave={(v) => {
              setSheet(null)
              void patch(contact.id, { email: v })
            }}
          />
        </Modal>
      )}
      {sheet === 'address' && (
        <LocationSheet
          start={newLocation()}
          ask={false}
          hasOne={false}
          onSave={(location) => void patch(contact.id, { location, address: locationText(location, t.locale) || undefined })}
          onClose={() => setSheet(null)}
        />
      )}
      {sheet === 'delete' && <DeleteContact contact={contact} onClose={() => setSheet(null)} />}
      {photo.ui}
      {placePicking && <PersonPlacePicker contactId={contact.id} name={contact.name || t('c.unnamed')} onClose={() => setPlacePicking(false)} />}
      {familyPicking && <FamilyPicker contactId={contact.id} name={contact.name || t('c.unnamed')} onClose={() => setFamilyPicking(false)} />}
    </>
  )
}
