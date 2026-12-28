import { useMemo } from 'react'
import { currentAge, todayParts } from '../lib/birthday'
import type { Contact } from '../lib/types'
import { useBookStore } from '../stores/bookStore'
import { useT } from '../i18n'
import { IconPerson } from '../native/icons'
import { ContactRow } from './ContactList'
import { LinkedRows } from './Links'

/**
 * The people linked to a place or in a family, each as their card from the
 * People list (James, 2026-12-28: "go into a place and then see a list of
 * people in their overview cards"). Swipe, hold and Undo are LinkedRows'. A
 * person opens over the page they are on, so going back lands on it.
 */
export function PeopleCards({ heading, ids, onLink }: { heading: string; ids: string[]; onLink: (id: string, on: boolean) => void }) {
  const t = useT()
  const contacts = useBookStore((s) => s.contacts)
  const tags = useBookStore((s) => s.tags)
  const view = useBookStore((s) => s.view)
  const byId = useMemo(() => new Map(tags.map((x) => [x.id, x])), [tags])
  const today = useMemo(() => todayParts(), [])
  const people = useMemo(() => {
    const all = new Map(contacts.map((c) => [c.id, c]))
    return ids.map((id) => all.get(id)).filter((c): c is Contact => c !== undefined)
  }, [contacts, ids])
  return (
    <LinkedRows
      heading={heading}
      icon={<IconPerson />}
      items={people.map((c) => ({
        id: c.id,
        title: c.name || t('c.unnamed'),
        card: <ContactRow contact={c} byId={byId} onOpen={() => view(c.id)} countdown={null} age={currentAge(c.birthdate, today)} />,
      }))}
      onOpen={view}
      onLink={onLink}
    />
  )
}
