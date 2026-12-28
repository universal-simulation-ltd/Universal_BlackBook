import { useEffect, useId, useRef, type ReactNode } from 'react'
import { usePageScrollLock } from '../lib/scrollLock'
import { isSaveKey } from '../lib/saveKey'
import { usePhoneKit, type PhonePageProps } from '../native/kit'
import { useT } from '../i18n'
import { CloseGlyph } from './Modal'
import { btnPrimary } from './ui'

/**
 * A to-do's or a place's page, full screen (James, 2026-11-30: "When opening a
 * to-do item, show it full screen and add the quick action buttons" — "Do
 * same for places"), the way a note and a person open: on the phone a page
 * with the quick actions pinned at the bottom in thumb reach and Fine-tune in
 * the bar; on the website the whole window, a bar with the title, Fine-tune
 * and ✕, the quick actions across the top of a centred column.
 */
export function FullPage({
  title,
  editTitle,
  backLabel,
  onClose,
  onFineTune,
  actions,
  children,
  layers,
}: {
  title: string
  /** The phone's bar: a tap on the title types into it. */
  editTitle?: PhonePageProps['editTitle']
  backLabel: string
  onClose: () => void
  /** Left out: nothing more to change than what is on the page. */
  onFineTune?: () => void
  /** The quick actions row (QuickActions). */
  actions?: ReactNode
  children: ReactNode
  /** Sheets opened from the page, drawn over it. */
  layers?: ReactNode
}) {
  const kit = usePhoneKit()
  if (kit) {
    return (
      <kit.Page
        title={title}
        editTitle={editTitle}
        backLabel={backLabel}
        onBack={onClose}
        footer={actions && <div className="mx-auto w-full max-w-2xl">{actions}</div>}
        actions={
          onFineTune && (
            <button type="button" className="min-h-[44px] px-2 text-[16px] font-semibold text-orange-400" onClick={onFineTune}>
              {kit.t('fine_tune')}
            </button>
          )
        }
      >
        <div className="mx-auto w-full max-w-2xl space-y-5">{children}</div>
        {layers}
      </kit.Page>
    )
  }
  return (
    <WebPage title={title} onClose={onClose} onFineTune={onFineTune} layers={layers}>
      <div className="mx-auto w-full max-w-2xl space-y-5">
        {actions}
        {children}
      </div>
    </WebPage>
  )
}

function WebPage({ title, onClose, onFineTune, children, layers }: { title: string; onClose: () => void; onFineTune?: () => void; children: ReactNode; layers?: ReactNode }) {
  const t = useT()
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  usePageScrollLock()
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (!el.open) el.showModal()
    const onCancel = (e: Event) => {
      e.preventDefault()
      closeRef.current()
    }
    el.addEventListener('cancel', onCancel)
    return () => {
      el.removeEventListener('cancel', onCancel)
      if (el.open) el.close()
    }
  }, [])
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onKeyDown={(e) => {
        // Ctrl/⌘+Enter: the page closes (everything on it saves as it changes).
        if (!isSaveKey(e) || e.target !== e.currentTarget) return
        e.preventDefault()
        closeRef.current()
      }}
      className="m-0 flex h-[100dvh] max-h-none w-screen max-w-none flex-col rounded-none border-0 bg-slate-950 p-0 text-slate-200 backdrop:bg-slate-950"
    >
      <div
        className="shrink-0 border-b border-slate-800 px-4 py-3"
        style={{
          paddingLeft: 'max(1rem, env(safe-area-inset-left))',
          paddingRight: 'max(1rem, env(safe-area-inset-right))',
          paddingTop: 'calc(0.75rem + env(safe-area-inset-top))',
        }}
      >
        <div className="mx-auto flex w-full max-w-2xl items-center gap-3">
          <h2 id={titleId} className="min-w-0 flex-1 truncate text-base font-semibold text-slate-100">
            {title}
          </h2>
          {onFineTune && (
            <button type="button" className={`${btnPrimary} shrink-0`} onClick={onFineTune}>
              {t('row.fine_tune')}
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label={t('c.close')}
            className="shrink-0 rounded-md px-2 py-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400"
          >
            <CloseGlyph />
          </button>
        </div>
      </div>
      {/* flex-auto, never flex-1 (Modal says why). */}
      <div
        className="min-h-0 flex-auto overflow-y-auto overscroll-contain px-4 py-5"
        style={{
          paddingLeft: 'max(1rem, env(safe-area-inset-left))',
          paddingRight: 'max(1rem, env(safe-area-inset-right))',
          paddingBottom: 'calc(1.25rem + env(safe-area-inset-bottom))',
        }}
      >
        {children}
      </div>
      {layers}
    </dialog>
  )
}
