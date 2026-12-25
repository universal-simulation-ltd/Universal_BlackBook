import { useRef, useState } from 'react'
import { fromCsv } from '../lib/csv'
import { fromVcf, isVcf } from '../lib/vcard'
import {
  contactsAvailability,
  ContactsPermissionError,
  planBulkImport,
  readAllContacts,
} from '../lib/deviceContacts'
import { useBookStore } from '../stores/bookStore'
import { BookTotals } from './BookTotals'
import { BackupSection } from './BackupSection'
import { Modal } from './Modal'
import { btnGhost, label } from './ui'
import { useT } from '../i18n'
import { PickChip } from './SuiteChips'

/**
 * Contacts in, or the book out — the two halves of what was one "Backup,
 * import & export" screen until Import became its own door (James,
 * 2026-10-26; ImportPanel):
 *
 *   • `contacts` — Import ▸ Contacts: a CSV from any other address book, and
 *     on the phone everybody in its own contacts.
 *   • `export` — Backup & export: save the backup file (BackupSection), the
 *     whole book, to-dos and notes included, for moving or keeping a copy
 *     without an account. The people CSV left this screen on 2026-12-09 (James);
 *     the list's own Export CSV is the way out to another address book.
 *     Signing in to sync with a Universal ID (Online backup, CloudPanel) is
 *     the other way across devices.
 */
export function ImportExport({ part, onClose, onBack }: { part: 'contacts' | 'export'; onClose: () => void; onBack?: () => void }) {
  const t = useT()
  const contacts = useBookStore((s) => s.contacts)
  const tags = useBookStore((s) => s.tags)
  const importBook = useBookStore((s) => s.importBook)
  const fileRef = useRef<HTMLInputElement>(null)
  const [mode, setMode] = useState<'merge' | 'replace'>('merge')
  const [error, setError] = useState<string | null>(null)
  // Read once: a device does not grow an address book while the panel is open.
  const [where] = useState(contactsAvailability)
  const [reading, setReading] = useState(false)

  /**
   * Everybody on the phone, minus everybody already here.
   *
   * Always a merge, and never offered as a replace — see `planBulkImport`. The
   * CSV section above keeps both modes because a CSV is usually somebody
   * moving a whole book between devices, which is exactly when "replace what's
   * here" is the right answer; pulling in the phone's contacts never is.
   */
  const importFromPhone = async () => {
    setError(null)
    setReading(true)
    try {
      const picked = await readAllContacts()
      const { contacts: fresh, duplicates } = planBulkImport(picked, contacts)
      if (fresh.length === 0) {
        setError(
          duplicates > 0
            ? t('io.phone_nothing_new', { count: duplicates })
            : t('io.phone_none'),
        )
        return
      }
      const bits = [t.plural('io.phone_added', fresh.length)]
      if (duplicates > 0) bits.push(t('io.phone_skipped', { count: duplicates }))
      // `tags` unchanged: nothing on a phone maps to a BlackBook tag, and
      // inventing "Imported" as one would be the app filing somebody's friends
      // for them — which is the same call the empty tag list makes.
      await importBook(fresh, tags, 'merge', t('io.sentence', { text: bits.join(', ') }))
      onClose()
    } catch (e) {
      setError(
        e instanceof ContactsPermissionError
          ? t('io.phone_denied')
          : t('io.phone_failed'),
      )
    } finally {
      setReading(false)
    }
  }

  const onFile = async (file: File) => {
    setError(null)
    try {
      const text = await file.text()
      const result = isVcf(text) ? fromVcf(text, tags) : fromCsv(text, tags)
      if (result.contacts.length === 0) {
        setError(t('io.csv_none'))
        return
      }
      const bits = [t.plural('io.csv_imported', result.contacts.length)]
      if (result.created.length > 0) bits.push(t.plural('io.csv_created', result.created.length))
      if (result.skipped > 0) bits.push(t.plural('io.csv_skipped', result.skipped))
      await importBook(result.contacts, result.tags, mode, t('io.sentence', { text: bits.join(', ') }))
      onClose()
    } catch {
      setError(t('io.csv_failed'))
    }
  }

  if (part === 'export') {
    return (
      <Modal title={t('io.title')} onClose={onClose}>
        <div className="space-y-5">
          <BookTotals />
          <BackupSection part="save" onDone={onClose} />
        </div>
      </Modal>
    )
  }

  return (
    <Modal title={t('io.contacts_title')} onClose={onBack ?? onClose}>
      <div className="space-y-5">
        <section className="space-y-2">
          <h3 className="text-sm font-semibold text-slate-100">{t('io.import_title')}</h3>
          <p className="text-sm text-slate-400">
            {t('io.import_body')} {t('io.vcf_also')}
          </p>
          <div>
            <span className={label}>{t('io.mode')}</span>
            <div className="flex flex-wrap gap-2">
              {(['merge', 'replace'] as const).map((m) => (
                <PickChip key={m} selected={mode === m} onClick={() => setMode(m)}>
                  {m === 'merge' ? t('io.merge') : t('io.replace')}
                </PickChip>
              ))}
            </div>
            {mode === 'replace' && contacts.length > 0 && (
              <p className="mt-1.5 text-xs text-rose-300">
                {t('io.replace_warning', { count: contacts.length })}
              </p>
            )}
          </div>
          <input
            ref={fileRef}
            type="file"
            accept=".csv,.vcf,text/csv,text/vcard,text/x-vcard"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0]
              // Reset the input, or choosing the SAME file twice in a row fires
              // no change event and the second import silently does nothing.
              e.target.value = ''
              if (file) void onFile(file)
            }}
          />
          <button type="button" className={btnGhost} onClick={() => fileRef.current?.click()}>
            {t('io.choose')}
          </button>
          {error && <p className="text-sm text-rose-300">{error}</p>}
        </section>

        {/* Native only. The web Contact Picker API behind "From my contacts" on
            the main page hands over ONE person at a time by design — there is
            no bulk read in any browser, and there should not be. */}
        {where === 'native' && (
          <section className="space-y-2 border-t border-slate-800 pt-4">
            <h3 className="text-sm font-semibold text-slate-100">{t('io.phone_title')}</h3>
            <p className="text-sm text-slate-400">{t('io.phone_body')}</p>
            <button type="button" className={btnGhost} onClick={() => void importFromPhone()} disabled={reading}>
              {reading ? t('io.phone_reading') : t('io.phone_import')}
            </button>
          </section>
        )}
      </div>
    </Modal>
  )
}
