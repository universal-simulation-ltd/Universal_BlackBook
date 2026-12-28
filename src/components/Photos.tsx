/* eslint-disable react-refresh/only-export-components -- useAddPhotos lives beside the components that use it (a quick action adds photos too) */
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { usePhoneLayer } from '@unisim/sdk'
import { phoneScreens } from '../native/shell'
import { isPortrait, listPhotos, photoCap, type Photo } from '../lib/photos'
import { pickPhotos, usePhotoStore } from '../stores/photoStore'
import { useT } from '../i18n'
import type { QuickButton } from './QuickActions'
import { useUndo } from './SwipeActions'

// Photos on a to-do, a line, a place or a note, kept on this device only
// (lib/photos.ts). James, 2026-11-29: "keep it discrete as a camera icon" —
// so until a photo is added the only trace is a small, faint camera button;
// once there are photos, small thumbnails (or, in a tight row, the camera
// and a count). A tap on a photo opens it full screen: swipe (or ← →)
// between them, Delete with Undo, + to add, swipe down or Escape to close.

export function CameraIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2l1.4-2h6.2l1.4 2h2A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5v-9Z" />
      <circle cx="12" cy="13" r="3.4" />
    </svg>
  )
}

interface Shown {
  photo: Photo
  url: string
}

/** An owner's photos as object URLs, read again whenever any photo changes. */
function usePhotos(owner: string): Shown[] {
  const version = usePhotoStore((s) => s.version)
  const has = usePhotoStore((s) => (s.counts[owner] ?? 0) > 0)
  const [shown, setShown] = useState<Shown[]>([])
  useEffect(() => {
    if (!has) {
      setShown([])
      return
    }
    let live = true
    let urls: string[] = []
    void listPhotos(owner)
      .then((photos) => {
        if (!live) return
        urls = photos.map((p) => URL.createObjectURL(p.blob))
        setShown(photos.map((photo, i) => ({ photo, url: urls[i] })))
      })
      .catch(() => live && setShown([]))
    return () => {
      live = false
      for (const u of urls) URL.revokeObjectURL(u)
    }
  }, [owner, version, has])
  return shown
}

/** Pick photos for an owner and keep them; says so if some did not fit. */
export function useAddPhotos(owner: string) {
  const add = usePhotoStore((s) => s.add)
  const t = useT()
  return useCallback(async () => {
    const one = isPortrait(owner)
    const files = await pickPhotos(!one)
    if (!files.length) return
    const skipped = await add(owner, one ? files.slice(0, 1) : files)
    if (skipped) window.alert(one ? t('photo.failed') : t('photo.full', { count: photoCap(owner) }))
  }, [add, owner, t])
}

/**
 * The picture a record is recalled by, on its card or row (James,
 * 2026-12-28): a person's or a family's one photo, a place's first. The
 * `fallback` (or nothing) until there is one. Decoration: the name is beside it.
 */
export function PhotoAvatar({ owner, className = 'h-12 w-12 rounded-full', fallback = null }: { owner: string; className?: string; fallback?: ReactNode }) {
  // Asked before anything is read, so a long list without photos costs nothing.
  const has = usePhotoStore((s) => (s.counts[owner] ?? 0) > 0)
  return has ? <AvatarImage owner={owner} className={className} /> : fallback
}

function AvatarImage({ owner, className }: { owner: string; className: string }) {
  const shown = usePhotos(owner)
  // Two devices can each have given a person one: the newest.
  const pick = isPortrait(owner) ? shown[shown.length - 1] : shown[0]
  return (
    <span aria-hidden className={`block shrink-0 overflow-hidden bg-slate-800 ${className}`}>
      {pick && <img src={pick.url} alt="" decoding="async" draggable={false} className="h-full w-full object-cover" />}
    </span>
  )
}

/** The 📷 quick action for a person's one photo: adds it, or shows it (where it is changed or deleted). */
export function usePortraitAction(owner: string, name: string): { button: QuickButton; ui: ReactNode } {
  const t = useT()
  const has = usePhotoStore((s) => (s.counts[owner] ?? 0) > 0)
  const add = useAddPhotos(owner)
  const [open, setOpen] = useState(false)
  const mark = useRef<HTMLSpanElement>(null)
  return {
    button: {
      emoji: '\u{1F4F7}',
      label: has ? t('photo.short') : t('qa.add_short'),
      listLabel: t('photo.short'),
      muted: !has,
      onClick: () => (has ? setOpen(true) : void add()),
    },
    ui: (
      <>
        <span ref={mark} hidden />
        {open && <PhotoViewer owner={owner} name={name} start={0} onClose={() => setOpen(false)} from={mark.current} />}
      </>
    ),
  }
}

const quiet =
  'inline-flex shrink-0 items-center justify-center gap-1 rounded-lg text-slate-500 transition-colors hover:bg-slate-800 hover:text-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400'

/**
 * A record's photos where there is room for a row of them (a note's page, a
 * place's page, a to-do's form and detail): thumbnails, then the quiet camera
 * button to add another (until the cap). On a page with quick actions the
 * camera is one of them instead (James, 2026-11-30: "Move the camera icon so
 * it's on the quick actions list"), so the strip is the photos alone
 * (`addable={false}`) and nothing at all until there is one. A person's or a
 * family's one photo is drawn larger.
 */
export function PhotoStrip({ owner, name, className = '', addable = true }: { owner: string; name: string; className?: string; addable?: boolean }) {
  const t = useT()
  const shown = usePhotos(owner)
  const addPhotos = useAddPhotos(owner)
  const [open, setOpen] = useState<number | null>(null)
  const box = useRef<HTMLDivElement>(null)
  if (!addable && shown.length === 0) return null
  return (
    <div ref={box} data-photos className={`flex flex-wrap items-center gap-2 ${className}`}>
      {shown.map((s, i) => (
        <button
          key={s.photo.id}
          type="button"
          onClick={() => setOpen(i)}
          aria-label={t('photo.open', { n: i + 1, count: shown.length, name })}
          className={`${isPortrait(owner) ? 'h-28 w-28 rounded-2xl' : 'h-14 w-14 rounded-lg'} shrink-0 overflow-hidden border border-slate-800 bg-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400`}
        >
          <img src={s.url} alt="" className="h-full w-full object-cover" draggable={false} />
        </button>
      ))}
      {addable && shown.length < photoCap(owner) && (
        <button type="button" onClick={() => void addPhotos()} aria-label={t('photo.add_to', { name })} title={t('photo.add')} className={`${quiet} h-9 w-9`}>
          <CameraIcon />
        </button>
      )}
      {open !== null && shown.length > 0 && <PhotoViewer owner={owner} name={name} start={Math.min(open, shown.length - 1)} onClose={() => setOpen(null)} from={box.current} />}
    </div>
  )
}

/**
 * A record's photos where a row has no room (a to-do's card, a line in a
 * group): with none, the faint camera that adds one (`addable`); with some,
 * the camera and how many, which opens them.
 */
export function PhotoMark({
  owner,
  name,
  addable = false,
  hoverOnly = false,
  className = '',
}: {
  owner: string
  name: string
  addable?: boolean
  /** With no photos, the camera shows only on hover or focus where there is a mouse (a line in a group). */
  hoverOnly?: boolean
  className?: string
}) {
  const t = useT()
  const count = usePhotoStore((s) => s.counts[owner] ?? 0)
  const addPhotos = useAddPhotos(owner)
  const [open, setOpen] = useState(false)
  const btn = useRef<HTMLButtonElement>(null)
  if (!count && !addable) return null
  return (
    <>
      <button
        ref={btn}
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          if (count) setOpen(true)
          else void addPhotos()
        }}
        onTouchStart={(e) => e.stopPropagation()}
        aria-label={count ? t('photo.show', { count, name }) : t('photo.add_to', { name })}
        title={count ? undefined : t('photo.add')}
        className={`${quiet} h-8 min-w-8 px-1 text-xs tabular-nums ${count ? '' : `opacity-60 ${hoverOnly ? 'bb-quiet-cam' : ''}`} ${className}`}
      >
        <CameraIcon className="h-3.5 w-3.5" />
        {count > 0 && <span>{count}</span>}
      </button>
      {open && count > 0 && <PhotoViewer owner={owner} name={name} start={0} onClose={() => setOpen(false)} from={btn.current} />}
    </>
  )
}

/** Full screen: one photo at a time, swipe or arrows between them, Delete with Undo, + to add. */
export function PhotoViewer({
  owner,
  name,
  start,
  onClose,
  from,
}: {
  owner: string
  name: string
  start: number
  onClose: () => void
  /** What opened it: inside a website dialog (a native <dialog>, in the top layer) the viewer has to be drawn in that dialog to show over it. */
  from?: Element | null
}) {
  const t = useT()
  const shown = usePhotos(owner)
  const remove = usePhotoStore((s) => s.remove)
  const restore = usePhotoStore((s) => s.restore)
  const addPhotos = useAddPhotos(owner)
  const online = usePhotoStore((s) => s.online)
  const [at, setAt] = useState(start)
  const undo = useUndo<Photo>((p) => restore(p))
  const closeRef = useRef<HTMLButtonElement>(null)
  const touch = useRef<{ x: number; y: number } | null>(null)
  const [dx, setDx] = useState(0)
  const [dy, setDy] = useState(0)
  const count = shown.length
  const index = Math.min(at, Math.max(0, count - 1))
  const current = shown[index]

  // On the phone, a layer of its own: Back and Escape close the photo, not the page under it.
  usePhoneLayer('sheet', onClose, { open: phoneScreens() })

  const go = useCallback((step: number) => setAt((i) => Math.max(0, Math.min(count - 1, i + step))), [count])

  useEffect(() => {
    closeRef.current?.focus()
  }, [])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        // Not the dialog under it too (a <dialog> closes on Escape by itself).
        e.preventDefault()
        e.stopPropagation()
        onClose()
      } else if (e.key === 'ArrowRight') go(1)
      else if (e.key === 'ArrowLeft') go(-1)
    }
    document.addEventListener('keydown', onKey, true)
    return () => document.removeEventListener('keydown', onKey, true)
  }, [go, onClose])
  // The last one deleted and its Undo gone: nothing left to show.
  useEffect(() => {
    if (count === 0 && !undo.item && usePhotoStore.getState().counts[owner] === undefined) onClose()
  }, [count, undo.item, owner, onClose])

  const del = async () => {
    if (!current) return
    const was = await remove(current.photo.id)
    if (was) undo.deleted(was)
  }

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('photo.viewer', { name })}
      className="fixed inset-0 flex flex-col bg-black text-white"
      style={{ zIndex: 2000 }}
      onTouchStart={(e) => {
        if (e.touches.length !== 1) return
        touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }
      }}
      onTouchMove={(e) => {
        const s = touch.current
        if (!s) return
        const mx = e.touches[0].clientX - s.x
        const my = e.touches[0].clientY - s.y
        if (Math.abs(mx) > Math.abs(my)) setDx(mx)
        else if (my > 0) setDy(my)
      }}
      onTouchEnd={() => {
        touch.current = null
        if (dy > 120) onClose()
        else if (dx < -60) go(1)
        else if (dx > 60) go(-1)
        setDx(0)
        setDy(0)
      }}
    >
      <div className="flex items-center gap-2 px-3 pb-2" style={{ paddingTop: 'calc(env(safe-area-inset-top, 0px) + 8px)' }}>
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label={t('c.close')}
          className="flex h-11 w-11 items-center justify-center rounded-full text-2xl leading-none hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400"
        >
          ×
        </button>
        <p className="min-w-0 flex-1 truncate text-center text-sm tabular-nums text-white/80" aria-live="polite">
          {count > 0 ? t('photo.counter', { n: index + 1, count }) : ''}
        </p>
        {(count < photoCap(owner) || isPortrait(owner)) && (
          <button
            type="button"
            onClick={() => void addPhotos()}
            aria-label={count && isPortrait(owner) ? t('photo.change') : t('photo.add_to', { name })}
            title={count && isPortrait(owner) ? t('photo.change') : undefined}
            className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400"
          >
            <CameraIcon className="h-5 w-5" />
          </button>
        )}
        <button
          type="button"
          onClick={() => void del()}
          disabled={!current}
          className="h-11 rounded-full px-3 text-sm font-semibold text-rose-300 hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-400 disabled:opacity-40"
        >
          {t('c.delete')}
        </button>
      </div>
      <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden">
        {current && (
          <img
            key={current.photo.id}
            src={current.url}
            alt={t('photo.alt', { n: index + 1, count, name })}
            draggable={false}
            className="max-h-full max-w-full select-none object-contain"
            style={{ transform: dx || dy ? `translate(${dx}px, ${dy}px)` : undefined, opacity: dy ? Math.max(0.3, 1 - dy / 400) : undefined }}
          />
        )}
        {index > 0 && (
          <button
            type="button"
            onClick={() => go(-1)}
            aria-label={t('photo.prev')}
            className="absolute left-2 top-1/2 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/40 text-2xl hover:bg-black/60 sm:flex"
          >
            ‹
          </button>
        )}
        {index < count - 1 && (
          <button
            type="button"
            onClick={() => go(1)}
            aria-label={t('photo.next')}
            className="absolute right-2 top-1/2 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/40 text-2xl hover:bg-black/60 sm:flex"
          >
            ›
          </button>
        )}
      </div>
      <p className="px-4 pt-2 text-center text-xs text-white/50" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 10px)' }}>
        {t(online ? 'photo.synced' : 'photo.local')}
      </p>
      {undo.item && (
        <div role="status" className="fixed bottom-16 left-1/2 flex -translate-x-1/2 items-center gap-3 rounded-2xl bg-white px-4 py-2.5 text-sm text-black shadow-xl" style={{ zIndex: 2001 }}>
          <span>{t('photo.deleted')}</span>
          <button type="button" onClick={() => void undo.undo()} className="font-semibold text-orange-600">
            {t('todo.undo')}
          </button>
        </div>
      )}
    </div>,
    from?.closest('dialog') ?? document.body,
  )
}
