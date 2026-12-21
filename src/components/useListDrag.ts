import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type TouchEvent as ReactTouchEvent } from 'react'

// Hold and drag to reorder, lifted from TodoView.tsx (2026-12-10) so Notes'
// Order by ▸ Your order drags the same way.

/** How far a held finger must travel before the hold is a drag, not a select. */
export const MOVE_PX = 14

export type Drag = { id: string; dx: number; dy: number; target: { id: string; after: boolean; across?: boolean } | null }

/** The orange line where a dragged to-do will land. */
export function dropClass(drag: Drag | null, id: string): string {
  if (!drag || drag.target?.id !== id) return ''
  if (drag.target.across) return drag.target.after ? 'bb-drop-right' : 'bb-drop-left'
  return drag.target.after ? 'bb-drop-after' : 'bb-drop-before'
}

/**
 * Tap, hold and drag a row (a to-do, a note: `li[data-<attr>]`) into a new order (James, 2026-10-25). On a touch
 * screen a hold of 0.4 s lifts the row and the finger moves it; on the website
 * the grip at the row's edge does the same with the mouse. Where it lands is
 * the row under the pointer: its top half puts it before, its bottom half
 * after (left and right halves where the cards sit side by side). The order is saved on the to-dos (lib/todos.ts ▸ moveTodo), so it
 * syncs and goes in the backup file. Move up / Move down on each row (for
 * VoiceOver, TalkBack and the keyboard, Alt+↑ / Alt+↓) do the same.
 */
export function useListDrag(
  attr: string,
  onDrop: (id: string, targetId: string, after: boolean) => void,
  onHold?: (id: string) => void,
  /** Somewhere else a drag can land (the To-do matrix's boxes): checked when no row is under the pointer. */
  extraTarget?: (x: number, y: number) => Drag['target'],
) {
  const [drag, setDrag] = useState<Drag | null>(null)
  const st = useRef<{ id: string; x0: number; y0: number; active: boolean; timer?: ReturnType<typeof setTimeout> } | null>(null)
  const dragRef = useRef<Drag | null>(null)
  dragRef.current = drag
  const dropRef = useRef(onDrop)
  dropRef.current = onDrop
  const holdRef = useRef(onHold)
  holdRef.current = onHold
  const extraRef = useRef(extraTarget)
  extraRef.current = extraTarget
  const attrRef = useRef(attr)
  attrRef.current = attr
  const moved = useRef(false)
  // Near the top or foot of the screen a lifted row scrolls the page (the
  // matrix's boxes and Routines' blocks are stacked on a phone, so the box to
  // drop in is often off screen). The finger's last place, and the scrolling
  // when the drag began, so the row stays under the finger as the page moves.
  const finger = useRef<{ x: number; y: number } | null>(null)
  const scroll0 = useRef(0)
  const raf = useRef(0)

  const targetAt = (x: number, y: number, id: string): Drag['target'] => {
    for (const el of document.querySelectorAll<HTMLElement>(`li[data-${attrRef.current}]`)) {
      const key = el.getAttribute(`data-${attrRef.current}`)
      if (!key || key === id) continue
      const r = el.getBoundingClientRect()
      // Cards side by side (the phone app's grid on a tablet) go before or
      // after by the half the pointer is in across; everything else, the
      // website's column layouts included, runs down, so by the half down.
      const across = el.parentElement?.dataset.across !== undefined && (el.parentElement?.clientWidth ?? r.width) > r.width * 1.5
      if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom)
        return { id: key, across, after: across ? x > r.left + r.width / 2 : y > r.top + r.height / 2 }
    }
    return extraRef.current?.(x, y) ?? dragRef.current?.target ?? null
  }

  const finish = useCallback(() => {
    cancelAnimationFrame(raf.current)
    raf.current = 0
    finger.current = null
    const d = dragRef.current
    if (st.current?.timer) clearTimeout(st.current.timer)
    const wasActive = st.current?.active
    st.current = null
    setDrag(null)
    if (wasActive) {
      // The click that ends a drag must not open the to-do.
      const swallow = (e: Event) => {
        e.stopPropagation()
        e.preventDefault()
      }
      document.addEventListener('click', swallow, { capture: true, once: true })
      setTimeout(() => document.removeEventListener('click', swallow, { capture: true }), 400)
    }
    if (d?.target && moved.current) dropRef.current(d.id, d.target.id, d.target.after)
    else if (d && wasActive && !moved.current) holdRef.current?.(d.id)
    moved.current = false
  }, [])

  useEffect(() => {
    const move = (e: TouchEvent) => {
      const s = st.current
      if (!s) return
      const t = e.touches[0]
      if (!s.active) {
        if (Math.hypot(t.clientX - s.x0, t.clientY - s.y0) > 8) {
          clearTimeout(s.timer)
          st.current = null
        }
        return
      }
      // Lifted: the finger is ours — no scrolling, and the row's swipe is
      // not told (capture on the document, ahead of React's listeners).
      e.preventDefault()
      e.stopPropagation()
      // ⚠️ A held finger drifts. At 6 px (until 2026-12-11) a still hold
      // counted as a move, the card followed the finger and letting go did not
      // select, so a hold "moved the card" (James: "People tap and hold
      // selects, notes moves the card"). The rule is the suite's: hold and let
      // go selects, hold and MOVE drags. The card stays put until it is a move.
      if (!moved.current && Math.hypot(t.clientX - s.x0, t.clientY - s.y0) <= MOVE_PX) return
      moved.current = true
      finger.current = { x: t.clientX, y: t.clientY }
      setDrag({ id: s.id, dx: t.clientX - s.x0, dy: t.clientY - s.y0 + window.scrollY - scroll0.current, target: targetAt(t.clientX, t.clientY, s.id) })
      if (!raf.current) raf.current = requestAnimationFrame(edgeScroll)
    }
    // While the finger rests near an edge: scroll a little each frame, and
    // move the row and its landing place with the page.
    const edgeScroll = () => {
      raf.current = 0
      const s = st.current
      const f = finger.current
      if (!s?.active || !f) return
      const edge = 80
      const foot = window.innerHeight - 140
      const step = f.y < edge ? -Math.ceil((edge - f.y) / 6) : f.y > foot ? Math.ceil((f.y - foot) / 6) : 0
      if (!step) return
      const before = window.scrollY
      window.scrollBy(0, step)
      if (window.scrollY !== before)
        setDrag({ id: s.id, dx: f.x - s.x0, dy: f.y - s.y0 + window.scrollY - scroll0.current, target: targetAt(f.x, f.y, s.id) })
      raf.current = requestAnimationFrame(edgeScroll)
    }
    const end = (e: TouchEvent) => {
      if (st.current?.active) e.stopPropagation()
      finish()
    }
    document.addEventListener('touchmove', move, { passive: false, capture: true })
    document.addEventListener('touchend', end, { capture: true })
    document.addEventListener('touchcancel', end, { capture: true })
    return () => {
      document.removeEventListener('touchmove', move, { capture: true })
      document.removeEventListener('touchend', end, { capture: true })
      document.removeEventListener('touchcancel', end, { capture: true })
    }
  }, [finish])

  const dragStart = (id: string) => (e: ReactTouchEvent) => {
    if (e.touches.length !== 1) return
    const t = e.touches[0]
    const s = { id, x0: t.clientX, y0: t.clientY, active: false } as NonNullable<typeof st.current>
    s.timer = setTimeout(() => {
      s.active = true
      scroll0.current = window.scrollY
      navigator.vibrate?.(12)
      setDrag({ id, dx: 0, dy: 0, target: null })
    }, 400)
    st.current = s
  }

  const gripDown = (id: string) => (e: ReactPointerEvent) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return
    e.preventDefault()
    const x0 = e.clientX
    const y0 = e.clientY
    st.current = { id, x0, y0, active: true }
    setDrag({ id, dx: 0, dy: 0, target: null })
    const onMove = (m: PointerEvent) => {
      moved.current = true
      setDrag({ id, dx: m.clientX - x0, dy: m.clientY - y0, target: targetAt(m.clientX, m.clientY, id) })
    }
    const onUp = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      finish()
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
  }

  /**
   * Lift a row now, from where the finger went down, when something else's
   * hold already ran its clock (a sub-task's hold, which also opens it for
   * typing): moving then drags it, letting go unmoved is the hold.
   */
  const lift = (id: string, x0: number, y0: number) => {
    if (st.current?.timer) clearTimeout(st.current.timer)
    st.current = { id, x0, y0, active: true }
    scroll0.current = window.scrollY
    moved.current = false
    setDrag({ id, dx: 0, dy: 0, target: null })
  }

  return { drag, dragStart, gripDown, lift }
}

