import { useEffect, useId, useState } from 'react'
import type { Family } from '../lib/families'
import { useBookStore } from '../stores/bookStore'
import { useFamilyStore } from '../stores/familyStore'
import { useT } from '../i18n'
import { autoFocusOK } from '../native/kit'
import { FullPage } from './FullPage'
import { LinkPicker } from './Links'
import { Modal } from './Modal'
import { PeopleCards } from './PeopleCards'
import { PhotoAvatar, PhotoStrip, useAddPhotos } from './Photos'
import { photoOwner } from '../lib/photos'
import { usePhotoStore } from '../stores/photoStore'
import { btnDanger, btnGhost, btnSubtle, fieldInput, fieldWrap, label } from './ui'

/** Who else is in it, for the line under a family's name. */
function useNames(): (f: Family, but?: string) => string {
  const t = useT()
  const contacts = useBookStore((s) => s.contacts)
  const byId = new Map(contacts.map((c) => [c.id, c.name || t('c.unnamed')]))
  return (f, but) =>
    f.contactIds
      .filter((id) => id !== but)
      .map((id) => byId.get(id))
      .filter(Boolean)
      .join(', ')
}

/** A person's 👪: tick the families they are in, or start one with them in it. */
export function FamilyPicker({ contactId, name, onClose }: { contactId: string; name: string; onClose: () => void }) {
  const t = useT()
  const families = useFamilyStore((s) => s.families)
  const setContact = useFamilyStore((s) => s.setContact)
  const names = useNames()
  return (
    <LinkPicker
      title={t('fam.add')}
      backLabel={name}
      items={families.map((f) => ({ id: f.id, title: f.name || t('c.unnamed'), sub: names(f) }))}
      linked={new Set(families.filter((f) => f.contactIds.includes(contactId)).map((f) => f.id))}
      onToggle={(id, on) => void setContact(id, contactId, on)}
      onClose={onClose}
      searchLabel={t('fam.search')}
      emptyText=""
      newLabel={t('fam.new')}
      onNew={(typed) => {
        onClose()
        void useFamilyStore
          .getState()
          .create(typed, [contactId])
          .then((id) => openFamily(id))
      }}
    />
  )
}

/** The person's page closes first; anybody opened from the family's page then opens over it. */
function openFamily(id: string) {
  useBookStore.getState().view(null)
  useFamilyStore.getState().view(id)
}

/** The families a person is in. */
export function usePersonFamilies(contactId: string): Family[] {
  const families = useFamilyStore((s) => s.families)
  return families.filter((f) => f.contactIds.includes(contactId))
}

/**
 * On a person's page, among their details under the address (James,
 * 2026-12-28: "Show if linked to family at top of entry like location"): each
 * family with who else is in it. A tap opens it; the Family quick action
 * takes them out.
 */
export function FamilyFacts({ families, contactId }: { families: Family[]; contactId: string }) {
  const t = useT()
  const names = useNames()
  return (
    <ul className="space-y-1">
      {families.map((f) => (
        <li key={f.id}>
          <button
            type="button"
            onClick={() => openFamily(f.id)}
            className="-mx-2 flex min-h-[44px] w-[calc(100%+1rem)] items-center gap-3 rounded-lg px-2 py-1 text-left hover:bg-slate-800/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400/60"
          >
            <PhotoAvatar owner={photoOwner('family', f.id)} className="h-10 w-10 rounded-xl" fallback={<span className="shrink-0 text-orange-400 [&>svg]:h-5 [&>svg]:w-5"><IconFamily /></span>} />
            <span className="min-w-0 flex-1">
              <span className="block break-words text-base text-slate-200">{f.name || t('c.unnamed')}</span>
              {names(f, contactId) && <span className="block truncate text-sm text-slate-500">{names(f, contactId)}</span>}
            </span>
          </button>
        </li>
      ))}
    </ul>
  )
}

/** The family's page, under the person's: mounted once beside it, in App and NativeApp. */
export function FamilyLayer() {
  const viewing = useFamilyStore((s) => s.viewing)
  return viewing ? <FamilyDetail key={viewing} id={viewing} /> : null
}

function FamilyDetail({ id }: { id: string }) {
  const t = useT()
  const family = useFamilyStore((s) => s.families.find((f) => f.id === id))
  const view = useFamilyStore((s) => s.view)
  const closePage = useFamilyStore((s) => s.closePage)
  const rename = useFamilyStore((s) => s.rename)
  const setContact = useFamilyStore((s) => s.setContact)
  const remove = useFamilyStore((s) => s.remove)
  const contacts = useBookStore((s) => s.contacts)
  const [layer, setLayer] = useState<'people' | 'delete' | null>(null)
  const [fresh] = useState(() => !family?.name)
  const nameId = useId()
  const owner = photoOwner('family', id)
  const addPhoto = useAddPhotos(owner)
  const hasPhoto = usePhotoStore((s) => (s.counts[owner] ?? 0) > 0)
  // Deleted (here or by another device's sync): nothing to show.
  useEffect(() => {
    if (!family) view(null)
  }, [family, view])
  if (!family) return null
  const name = family.name.trim() || t('fam.new')
  return (
    <FullPage
      title={name}
      backLabel={t('tab_contacts')}
      onClose={() => void closePage()}
      layers={
        <>
          {layer === 'people' && (
            <LinkPicker
              title={t('fam.add_people')}
              backLabel={name}
              items={contacts
                .filter((c) => !c.listOnly || family.contactIds.includes(c.id))
                .map((c) => ({ id: c.id, title: c.name || t('c.unnamed'), sub: c.company || c.email }))}
              linked={new Set(family.contactIds)}
              onToggle={(cid, on) => void setContact(id, cid, on)}
              onClose={() => setLayer(null)}
              searchLabel={t('nlink.search')}
              emptyText={t('nlink.none')}
            />
          )}
          {layer === 'delete' && (
            <Modal phone="sheet" title={t('fam.delete')} onClose={() => setLayer(null)}>
              <p className="text-sm text-slate-300">{t('fam.delete_body', { name })}</p>
              <div className="mt-5 flex justify-end gap-2">
                <button type="button" className={btnGhost} onClick={() => setLayer(null)}>
                  {t('c.cancel')}
                </button>
                <button type="button" className={btnDanger} onClick={() => void remove(id)}>
                  {t('c.delete')}
                </button>
              </div>
            </Modal>
          )}
        </>
      }
    >
      <PhotoStrip owner={owner} name={name} addable={false} />
      <div>
        <label htmlFor={nameId} className={label}>
          {t('form.name')}
        </label>
        <span className={fieldWrap}>
          <input
            id={nameId}
            className={`${fieldInput} text-lg font-semibold`}
            value={family.name}
            placeholder={t('fam.placeholder')}
            autoComplete="off"
            autoFocus={fresh && autoFocusOK()}
            onChange={(e) => void rename(id, e.target.value)}
            onBlur={(e) => {
              const v = e.target.value.trim()
              if (v !== e.target.value) void rename(id, v)
            }}
          />
        </span>
      </div>
      <PeopleCards heading={t('tab_contacts')} ids={family.contactIds} onLink={(cid, on) => void setContact(id, cid, on)} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          <button type="button" className={btnGhost} onClick={() => setLayer('people')}>
            {t('fam.add_people')}
          </button>
          {/* Once there is one, it is changed or deleted by opening it. */}
          {!hasPhoto && (
            <button type="button" className={btnGhost} onClick={() => void addPhoto()}>
              {t('photo.add')}
            </button>
          )}
        </div>
        <button type="button" className={btnSubtle} onClick={() => setLayer('delete')}>
          {t('fam.delete')}
        </button>
      </div>
    </FullPage>
  )
}

/** Two grown-ups and a child, in the line style of native/icons. */
function IconFamily() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="7" cy="6.5" r="2.5" />
      <circle cx="17" cy="6.5" r="2.5" />
      <circle cx="12" cy="13" r="1.9" />
      <path d="M2.5 19v-3.5A4 4 0 0 1 8 11.8M21.5 19v-3.5a4 4 0 0 0-5.5-3.7M8.5 20v-.8a3.5 3.5 0 0 1 7 0v.8" />
    </svg>
  )
}
