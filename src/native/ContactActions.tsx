/* eslint-disable react-refresh/only-export-components -- hooks and helpers live beside the components that use them; hot reload of these few files is not worth splitting them */
// The buttons across the top of a contact's page — the phone doing what a
// phone does with a person (store-listings §7: native things first). Each
// hands straight to the phone's own app or sheet: the dialler, Messages, Mail,
// and the system share sheet with the person as text. Since 2026-10-27 the
// same emoji row as a note's (components/QuickActions): four places, Call ·
// Message · Share and a "+" to start, the person's own pick and order after
// that. With no number, Call and Message stay where they are, fainter, and
// offer to add one; Email the same with no address, and 📍 Location (James,
// 2026-10-27) opens the address in the phone's maps, or offers to add one.

import { useState } from 'react'
import { Capacitor } from '@capacitor/core'
import { AddField } from '../components/ContactMore'
import { LocationFields } from '../components/LocationFields'
import { newLocation } from '../components/currentLocation'
import { btnGhost, btnPrimary } from '../components/ui'
import { hasLocation, locationText, type Location } from '../lib/geo'
import { mapsUrl } from '../lib/notes'
import { QuickActions, type QuickButton } from '../components/QuickActions'
import { TagSheet } from '../components/TagSheet'
import { TintSheet } from '../components/Tint'
import { contactsAvailability, ContactsPermissionError, pickOneContact } from '../lib/deviceContacts'
import { useFormatButton, type TextInPlace } from '../components/TextInPlace'
import { CONTACT_ACTIONS, type ContactAction } from '../lib/quickActions'
import { copyText } from '../lib/clipboard'
import { shareText } from '../lib/share'
import { chatApps, openChat, whatsAppNumber, type ChatApp } from '../lib/chatApps'
import { defaultCountry } from '../lib/geo'
import { useBookStore } from '../stores/bookStore'
import { useFamilyStore } from '../stores/familyStore'
import { useSettingsStore } from '../stores/settingsStore'
import { IconContactsBook, IconPlus } from './icons'
import { Sheet, SheetRow } from './layers'
import type { Contact } from '../lib/types'
import { formatBirthday } from '../lib/birthday'
import { useT } from '../i18n'
import { PersonPlacePicker, usePersonPlace } from '../components/PlaceLinks'
import { FamilyPicker } from '../components/Families'
import { usePortraitAction } from '../components/Photos'
import { photoOwner } from '../lib/photos'
import { useNativeNav } from './nav'

/** The digits a dialler wants, from the number exactly as typed (see Contact.phone). */
const dial = (phone: string) => phone.replace(/[^\d+]/g, '')

/** The person as plain text: what the share sheet hands on. Never the note — it is private. */
export function contactText(c: Contact): string {
  return [c.name, c.company, c.phone, c.email, c.address, c.birthdate ? formatBirthday(c.birthdate) : '']
    .map((v) => (v ?? '').trim())
    .filter(Boolean)
    .join('\n')
}

export function ContactActions({ contact, onRemind, text }: { contact: Contact; onRemind: () => void; text: TextInPlace }) {
  const t = useT()
  const say = useNativeNav((s) => s.say)
  const patch = useBookStore((s) => s.patchContact)
  const setPinned = useBookStore((s) => s.setPinned)
  const order = useSettingsStore((s) => s.contactActions)
  const setSettings = useSettingsStore((s) => s.set)
  const phone = contact.phone.trim()
  const email = contact.email.trim()
  // No number yet: Call and Message offer to add one rather than sitting there
  // dimmed (James, 2026-10-25) — typed in, or taken from the phone's contacts.
  const [noPhone, setNoPhone] = useState<'menu' | 'add' | null>(null)
  const [addEmail, setAddEmail] = useState(false)
  // Message, when WhatsApp or WhatsApp Business is on the phone too: which one.
  const [chats, setChats] = useState<ChatApp[] | null>(null)
  const [addPlace, setAddPlace] = useState<Location | null>(null)
  const [tagging, setTagging] = useState(false)
  const [tinting, setTinting] = useState(false)
  const allTags = useBookStore((s) => s.tags)
  const canPick = contactsAvailability() !== 'none'

  const importPhone = async () => {
    setNoPhone(null)
    try {
      const picked = await pickOneContact()
      if (!picked) return
      if (!picked.phone.trim()) return say(t('more.picked_no_phone', { name: picked.name || t('c.unnamed') }))
      await patch(contact.id, { phone: picked.phone.trim() })
    } catch (e) {
      say(e instanceof ContactsPermissionError ? t('pick.denied') : t('pick.failed'))
    }
  }

  const share = async () => {
    const done = await shareText(contact.name, contactText(contact))
    if (done === 'copied') say(t('share_copied'))
    else if (done === 'failed') say(t('export.copy_failed'))
  }

  const go = (href: string) => {
    window.location.href = href
  }

  const message = async () => {
    if (!phone) return setNoPhone('menu')
    const apps = await chatApps()
    if (apps.length === 0) return go(`sms:${dial(phone)}`)
    setChats(apps)
  }

  const chat = async (app: ChatApp) => {
    setChats(null)
    const number = whatsAppNumber(phone, contact.location?.country ?? defaultCountry())
    if (!(await openChat(app, number))) say(t('msg_failed', { app: t(app === 'business' ? 'msg_business' : 'msg_whatsapp') }))
  }

  const pinned = contact.pinnedAt !== undefined
  // An address kept as one block (older contacts, imports) reads as the street.
  const place: Location | undefined = contact.location ?? (contact.address?.trim() ? { street: contact.address.trim() } : undefined)
  const located = hasLocation(place)
  // No address of their own: a linked place's, or link one (James, 2026-12-18).
  const linked = usePersonPlace(contact.id)
  const target = located ? place : linked.where
  const [placePicking, setPlacePicking] = useState(false)
  const inFamily = useFamilyStore((s) => s.families.some((f) => f.contactIds.includes(contact.id)))
  const [familyPicking, setFamilyPicking] = useState(false)
  const photo = usePortraitAction(photoOwner('contact', contact.id), contact.name || t('c.unnamed'))
  const formatButton = useFormatButton(text)
  const buttons: Record<ContactAction, QuickButton> = {
    call: { label: phone ? t('action_call') : t('qa.add_short'), listLabel: t('action_call'), emoji: '\u{1F4DE}', muted: !phone, onClick: () => (phone ? go(`tel:${dial(phone)}`) : setNoPhone('menu')) },
    message: { label: phone ? t('action_message') : t('qa.add_short'), listLabel: t('action_message'), emoji: '\u{1F4AC}', muted: !phone, onClick: () => void message() },
    email: { label: email ? t('action_email') : t('qa.add_short'), listLabel: t('action_email'), emoji: '\u{2709}\u{FE0F}', muted: !email, onClick: () => (email ? go(`mailto:${email}`) : setAddEmail(true)) },
    place: {
      label: target ? t('nlink.location_label') : t('qa.add_short'),
      listLabel: t('nlink.location_label'),
      emoji: '\u{1F4CD}',
      muted: !target,
      onClick: () => (target ? go(mapsUrl(target, Capacitor.getPlatform(), t.locale)) : linked.on ? setPlacePicking(true) : setAddPlace(newLocation())),
    },
    tags: { label: t('field.tags'), emoji: '\u{1F3F7}\u{FE0F}', onClick: () => setTagging(true) },
    share: { label: t('action_share'), emoji: '\u{1F4E4}', onClick: () => void share() },
    remind: { label: t('rem.add'), emoji: '\u{1F514}', onClick: onRemind },
    copy: {
      label: t('notes.copy'),
      emoji: '\u{1F4CB}',
      onClick: () => void copyText(contactText(contact)).then((ok) => say(ok ? t('share_copied') : t('export.copy_failed'))),
    },
    pin: {
      label: pinned ? t('more.unpin') : t('more.pin'),
      emoji: '\u{1F4CC}',
      pressed: pinned,
      onClick: () => void setPinned(contact.id, !pinned),
    },
    colour: { label: t('tint.title'), emoji: '\u{1F3A8}', onClick: () => setTinting(true) },
    family: { label: inFamily ? t('fam.label') : t('qa.add_short'), listLabel: t('fam.label'), emoji: '\u{1F46A}', muted: !inFamily, onClick: () => setFamilyPicking(true) },
    photo: photo.button,
    format: formatButton,
  }

  return (
    <>
      <QuickActions buttons={buttons} all={CONTACT_ACTIONS} order={order} onChange={(contactActions) => setSettings({ contactActions })} label={t('actions_label')} footer />
      {tagging && (
        <TagSheet
          value={contact.tagIds}
          onChange={(tagIds) => void patch(contact.id, { tagIds })}
          onClose={() => setTagging(false)}
          backLabel={contact.name || t('c.unnamed')}
        />
      )}
      {tinting && (
        <TintSheet
          value={contact.tint}
          tags={contact.tagIds.map((id) => allTags.find((x) => x.id === id)).filter((x) => x !== undefined)}
          onChange={(tint) => void patch(contact.id, { tint })}
          onClose={() => setTinting(false)}
        />
      )}
      {chats && (
        <Sheet title={t('action_message')} onClose={() => setChats(null)}>
          <SheetRow icon={<span className="text-[20px] leading-none">{'\u{1F4AC}'}</span>} onClick={() => {
            setChats(null)
            go(`sms:${dial(phone)}`)
          }}>
            {t('msg_text')}
          </SheetRow>
          {chats.map((app) => (
            <SheetRow key={app} icon={<span className="text-[20px] leading-none">{app === 'business' ? '\u{1F4BC}' : '\u{1F7E2}'}</span>} onClick={() => void chat(app)}>
              {t(app === 'business' ? 'msg_business' : 'msg_whatsapp')}
            </SheetRow>
          ))}
        </Sheet>
      )}
      {noPhone === 'menu' && (
        <Sheet title={t('more.no_phone_title')} onClose={() => setNoPhone(null)}>
          <SheetRow icon={<IconPlus />} onClick={() => setNoPhone('add')}>
            {t('more.add_phone')}
          </SheetRow>
          {canPick && (
            <SheetRow icon={<IconContactsBook />} onClick={() => void importPhone()}>
              {t('more.import_phone')}
            </SheetRow>
          )}
        </Sheet>
      )}
      {noPhone === 'add' && (
        <Sheet title={t('more.add_phone')} onClose={() => setNoPhone(null)}>
          <AddField
            label={t('field.phone')}
            type="tel"
            onCancel={() => setNoPhone(null)}
            onSave={(v) => {
              setNoPhone(null)
              void patch(contact.id, { phone: v })
            }}
          />
        </Sheet>
      )}
      {addPlace && (
        <Sheet title={t('field.address')} onClose={() => setAddPlace(null)}>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault()
              setAddPlace(null)
              void patch(contact.id, { location: addPlace, address: locationText(addPlace, t.locale) || undefined })
            }}
          >
            <LocationFields withPlace={false} value={addPlace} onChange={setAddPlace} />
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" className={btnGhost} onClick={() => setAddPlace(null)}>
                {t('c.cancel')}
              </button>
              <button type="submit" className={btnPrimary} disabled={!hasLocation(addPlace)}>
                {t('c.save')}
              </button>
            </div>
          </form>
        </Sheet>
      )}
      {addEmail && (
        <Sheet title={t('more.add_email')} onClose={() => setAddEmail(false)}>
          <AddField
            label={t('field.email')}
            type="email"
            onCancel={() => setAddEmail(false)}
            onSave={(v) => {
              setAddEmail(false)
              void patch(contact.id, { email: v })
            }}
          />
        </Sheet>
      )}
      {photo.ui}
      {placePicking && <PersonPlacePicker contactId={contact.id} name={contact.name || t('c.unnamed')} onClose={() => setPlacePicking(false)} />}
      {familyPicking && <FamilyPicker contactId={contact.id} name={contact.name || t('c.unnamed')} onClose={() => setFamilyPicking(false)} />}
    </>
  )
}
