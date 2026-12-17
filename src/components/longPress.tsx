/* eslint-disable react-refresh/only-export-components -- the hook and its button belong together */
import { useEffect, useRef, type ButtonHTMLAttributes, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react'
import { currentT } from '../i18n'
import { useNativeNav } from '../native/nav'
import { setFoldDefault, type FoldKind } from '../lib/folds'

/** How long a press is held before it counts as long, and how far it may wander. */
export const LONG_PRESS_MS = 500
const SLOP_PX = 10

/**
 * A long press on a button, by finger or mouse (James, 2026-11-30: "Allow a
 * long tap on collapse / open then set that as the default"). Spread the
 * result on the button: a short press is still its ordinary click, a long
 * one calls `onLong` instead and the click that ends it is swallowed. The
 * phone's own hold menus (iOS's callout, the context menu) are kept off it.
 */
export function useLongPress(onLong: () => void) {
  const longRef = useRef(onLong)
  longRef.current = onLong
  const press = useRef<{ x: number; y: number; timer: ReturnType<typeof setTimeout>; fired: boolean } | null>(null)
  const swallow = useRef(false)
  useEffect(() => () => clearTimeout(press.current?.timer), [])

  const cancel = () => {
    if (press.current) clearTimeout(press.current.timer)
    press.current = null
  }
  return {
    onPointerDown: (e: ReactPointerEvent) => {
      if (e.button !== 0) return
      cancel()
      swallow.current = false
      const p = {
        x: e.clientX,
        y: e.clientY,
        fired: false,
        timer: setTimeout(() => {
          p.fired = true
          swallow.current = true
          navigator.vibrate?.(12)
          longRef.current()
        }, LONG_PRESS_MS),
      }
      press.current = p
    },
    onPointerMove: (e: ReactPointerEvent) => {
      const p = press.current
      if (p && !p.fired && Math.hypot(e.clientX - p.x, e.clientY - p.y) > SLOP_PX) cancel()
    },
    onPointerUp: cancel,
    onPointerCancel: cancel,
    onPointerLeave: cancel,
    onClickCapture: (e: React.MouseEvent) => {
      if (!swallow.current) return
      swallow.current = false
      e.preventDefault()
      e.stopPropagation()
    },
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
    style: { WebkitTouchCallout: 'none', WebkitUserSelect: 'none', userSelect: 'none' } as CSSProperties,
  }
}

/**
 * A fold's long press: make the state it is in now the default for its kind,
 * without turning it, and say so in a toast (the phone's, or the website's:
 * App's WebToast). James, 2026-12-17: "On holding a collapsible down to change
 * the default don't action it … sets the current state eg open as default".
 * Until then a hold turned the fold first and saved that, so an open one shut.
 * Pass `shut` as it is now (a `show…` flag: `!show…`).
 */
export function foldAsDefault(kinds: readonly FoldKind[], shut: boolean) {
  setFoldDefault(kinds, shut)
  const t = currentT()
  useNativeNav.getState().say(t(shut ? 'fold.default_shut' : 'fold.default_open'))
}

/** A button with a long press of its own (a fold's: see foldAsDefault). */
export function LongPressButton({ onLong, style, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { onLong: () => void }) {
  const lp = useLongPress(onLong)
  return <button type="button" {...props} {...lp} style={{ ...style, ...lp.style }} />
}
