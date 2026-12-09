import { useEffect } from 'react'
import { useBookStore } from '../stores/bookStore'
import { useTodoStore } from '../stores/todoStore'
import { useNoteStore } from '../stores/noteStore'
import { usePlaceStore } from '../stores/placeStore'
import { useT } from '../i18n'

/**
 * What is in the book, in boxes across the top of Backup & export (James,
 * 2026-12-09: "show the totals in boxes at the top of the page for all
 * options; 16 people | 36 to-dos etc"), so the backup file (all of it) and the
 * CSV (people only) can be weighed against the same numbers. A kind with
 * nothing in it is left out.
 */
export function BookTotals() {
  const t = useT()
  // A tab that was never opened may not have loaded its store yet (the same
  // calls BackupSection makes before it packs the file).
  useEffect(() => {
    void Promise.all([useTodoStore.getState().init(), useNoteStore.getState().init(), usePlaceStore.getState().init()])
  }, [])
  const contacts = useBookStore((s) => s.contacts.length)
  const tags = useBookStore((s) => s.tags.length)
  const todos = useTodoStore((s) => s.todos.length)
  const notes = useNoteStore((s) => s.notes.length)
  const places = usePlaceStore((s) => s.places.length)
  const boxes = (
    [
      ['c.people', contacts],
      ['c.todos', todos],
      ['c.notes', notes],
      ['c.places', places],
      ['c.tags', tags],
    ] as const
  ).filter(([, n]) => n > 0)
  if (!boxes.length) return null
  return (
    <ul className="grid grid-cols-[repeat(auto-fit,minmax(4.25rem,1fr))] gap-2" data-testid="book-totals">
      {boxes.map(([key, n]) => {
        const text = t.plural(key, n)
        const at = text.indexOf(String(n))
        return (
          <li key={key} className="rounded-xl border border-slate-800 px-3 py-2 text-center text-xs text-slate-400">
            {at < 0 ? (
              text
            ) : (
              <>
                {text.slice(0, at)}
                <span className="block text-lg font-semibold leading-tight text-slate-100">{n}</span>
                {text.slice(at + String(n).length).trim()}
              </>
            )}
          </li>
        )
      })}
    </ul>
  )
}
