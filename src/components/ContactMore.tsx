import { useId, useState } from 'react'
import type { Contact } from '../lib/types'
import { useBookStore } from '../stores/bookStore'
import { useT } from '../i18n'
import { Modal } from './Modal'
import { btnDanger, btnGhost, btnPrimary, label, fieldInput, fieldWrap } from './ui'

/**
 * "Delete Sam?", from the "…" in a person's quick actions on the website. The
 * page's own "⋯" menu, which used to live here, went on 2026-12-28 (James:
 * two "…" buttons; everything belongs in the one).
 */
export function DeleteContact({ contact, onClose }: { contact: Contact; onClose: () => void }) {
  const t = useT()
  const removeContact = useBookStore((s) => s.removeContact)
  return (
    <Modal phone="sheet" title={t('del.title')} onClose={onClose}>
      <p className="text-sm text-slate-300">
        {t('del.ask_before')}
        <span className="font-semibold text-slate-100">{contact.name || t('c.unnamed')}</span>
        {t('del.ask_after')}
      </p>
      <p className="mt-2 text-sm text-slate-500">{t('del.body')}</p>
      <div className="mt-5 flex justify-end gap-2">
        <button type="button" className={btnGhost} onClick={onClose}>
          {t('c.keep')}
        </button>
        <button
          type="button"
          className={btnDanger}
          onClick={() => {
            void removeContact(contact.id)
            onClose()
          }}
        >
          {t('c.delete')}
        </button>
      </div>
    </Modal>
  )
}

/** One box and Save: an email address, a phone number or a website added from the view. */
export function AddField({
  label: name,
  type,
  start = '',
  onSave,
  onCancel,
}: {
  label: string
  type: 'email' | 'tel' | 'url'
  /** What is there already but cannot be used (a website that is not an address), to put right. */
  start?: string
  onSave: (value: string) => void
  onCancel: () => void
}) {
  const t = useT()
  const id = useId()
  const [value, setValue] = useState(start)
  const ok = value.trim() !== ''
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (ok) onSave(value.trim())
      }}
    >
      <label htmlFor={id} className={label}>
        {name}
      </label>
      <span className={fieldWrap}>
        <input
          id={id}
          className={fieldInput}
          // A url box refuses "example.com" without its https://, which websiteUrl adds itself.
          type={type === 'url' ? 'text' : type}
          inputMode={type}
          autoComplete={type === 'url' ? 'off' : type}
          autoCapitalize={type === 'url' ? 'none' : undefined}
          spellCheck={type === 'url' ? false : undefined}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          autoFocus
        />
      </span>
      <div className="mt-4 flex justify-end gap-2">
        <button type="button" className={btnGhost} onClick={onCancel}>
          {t('c.cancel')}
        </button>
        <button type="submit" className={btnPrimary} disabled={!ok}>
          {t('c.save')}
        </button>
      </div>
    </form>
  )
}
