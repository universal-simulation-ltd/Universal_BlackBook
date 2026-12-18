import { useState } from 'react'
import { Capacitor } from '@capacitor/core'
import { hasLocation, type Location } from '../lib/geo'
import { mapsUrl } from '../lib/notes'
import { CONTACT_ACTIONS, type ContactAction } from '../lib/quickActions'
import { copyText } from '../lib/clipboard'
import { shareText } from '../lib/share'
import { formatBirthday } from '../lib/birthday'
import type { Contact } from '../lib/types'
import { useBookStore } from '../stores/bookStore'
import { useSettingsStore } from '../stores/settingsStore'
import { useT } from '../i18n'
import { QuickActions, type QuickButton } from './QuickActions'
import { TagSheet } from './TagSheet'
import { TintSheet } from './Tint'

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
 * to use yet — a call with no number — opens Fine-tune to add it.
 */
export function WebContactActions({ contact, onRemind, onFineTune }: { contact: Contact; onRemind: () => void; onFineTune: () => void }) {
  const t = useT()
  const patch = useBookStore((s) => s.patchContact)
  const setPinned = useBookStore((s) => s.setPinned)
  const allTags = useBookStore((s) => s.tags)
  const order = useSettingsStore((s) => s.contactActions)
  const setSettings = useSettingsStore((s) => s.set)
  const [sheet, setSheet] = useState<'tags' | 'colour' | null>(null)
  const [status, setStatus] = useState<string | null>(null)
  const phone = contact.phone.trim()
  const dial = phone.replace(/[^\d+]/g, '')
  const email = contact.email.trim()
  const place: Location | undefined = contact.location ?? (contact.address?.trim() ? { street: contact.address.trim() } : undefined)
  const located = hasLocation(place)
  const pinned = contact.pinnedAt !== undefined
  const say = (message: string) => {
    setStatus(message)
    setTimeout(() => setStatus(null), 2000)
  }
  const go = (href: string, newTab = false) => {
    if (newTab) window.open(href, '_blank', 'noopener,noreferrer')
    else window.location.href = href
  }

  const buttons: Record<ContactAction, QuickButton> = {
    call: { label: phone ? t('action_call') : t('more.add_phone'), emoji: '\u{1F4DE}', muted: !phone, onClick: () => (phone ? go(`tel:${dial}`) : onFineTune()) },
    message: { label: phone ? t('action_message') : t('more.add_phone'), emoji: '\u{1F4AC}', muted: !phone, onClick: () => (phone ? go(`sms:${dial}`) : onFineTune()) },
    email: { label: email ? t('action_email') : t('more.add_email'), emoji: '\u{2709}\u{FE0F}', muted: !email, onClick: () => (email ? go(`mailto:${email}`) : onFineTune()) },
    place: {
      label: located ? t('nlink.location_label') : t('place.add_location'),
      emoji: '\u{1F4CD}',
      muted: !located,
      onClick: () => (located ? go(mapsUrl(place!, Capacitor.getPlatform(), t.locale), true) : onFineTune()),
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
  }

  return (
    <>
      <QuickActions buttons={buttons} all={CONTACT_ACTIONS} order={order} onChange={(contactActions) => setSettings({ contactActions })} label={t('actions_label')} status={status} />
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
    </>
  )
}
