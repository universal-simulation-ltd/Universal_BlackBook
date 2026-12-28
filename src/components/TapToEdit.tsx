import type { ReactNode } from 'react'

/**
 * Something shown on a page that a tap opens for changing, as the note's text
 * does (James, 2026-12-28: "when you click [a location], it should go into the
 * edit mode of the location, the same as the notes main entry body does"). A
 * div and not a button, as there: the text may hold links, and a tap on one of
 * those follows it.
 */
export function TapToEdit({ onEdit, title, className = '', children }: { onEdit: () => void; title: string; className?: string; children: ReactNode }) {
  return (
    <div
      role="button"
      tabIndex={0}
      title={title}
      onClick={(e) => {
        if ((e.target as HTMLElement).closest('a, button')) return
        onEdit()
      }}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget) return
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onEdit()
        }
      }}
      className={`cursor-pointer rounded-lg hover:bg-slate-800/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400/60 ${className}`}
    >
      {children}
    </div>
  )
}
