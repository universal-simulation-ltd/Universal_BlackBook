import { useContext, useEffect, useRef, useState } from 'react'
import { NavView } from './navButton'
import { useDefaultView } from '@unisim/sdk'

/**
 * An "Order by" row of chips (To-do, Notes). A tap orders the list for now; a
 * double tap makes that order the one the tab opens on (James, 2026-12-10:
 * "Like the navigation have a way of setting the default order … double tap
 * like navigation tabs"), the SDK's useDefaultView, so it syncs with Tune and
 * Reset to defaults forgets it. The default carries a dot, as on the layout
 * buttons. `after` draws something beside the chosen chip (a direction switch).
 *
 * `legacyKey`: where the order used to be kept, every tap remembered. Read
 * once as the default when none is set, then dropped.
 */
export function useOrder<T extends string>(id: string, fallback: T, views: readonly T[], legacyKey?: string) {
  const dv = useDefaultView<T>(id, fallback, { views })
  // Seeded from the old key straight away, so the first paint is right.
  const [legacy] = useState<T | null>(() => {
    if (!legacyKey || dv.isSet) return null
    try {
      const old = localStorage.getItem(legacyKey)
      return old && (views as readonly string[]).includes(old) ? (old as T) : null
    } catch {
      return null
    }
  })
  useEffect(() => {
    if (!legacyKey) return
    if (legacy && legacy !== fallback) dv.setDefaultView(legacy)
    try {
      localStorage.removeItem(legacyKey)
    } catch {
      /* private mode */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on mount
  }, [])
  // Opened by one of your own nav buttons (navButton.tsx): on that button's
  // view. The tab's default is the plain tab's, so nothing here changes it.
  const nav = useContext(NavView)
  const preset = nav?.id === id && (views as readonly string[]).includes(nav.view) ? (nav.view as T) : null
  const [order, setOrder] = useState<T>(preset ?? legacy ?? dv.defaultView)
  // The default arriving from another device (Tune sync) moves the list,
  // until somebody picks an order here.
  const picked = useRef(preset !== null)
  const seen = useRef(dv.defaultView)
  useEffect(() => {
    if (seen.current === dv.defaultView) return
    seen.current = dv.defaultView
    if (!picked.current) setOrder(dv.defaultView)
  }, [dv.defaultView])
  /** Order by `o`; true when this tap was the second of a double tap and made it the default. */
  const pick = (o: T): boolean => {
    picked.current = true
    const madeDefault = preset === null && dv.tap(o)
    setOrder(o)
    return madeDefault
  }
  return { order, pick, dv }
}

/** A direction kept on this device (localStorage), flipped by DirectionSwitch. */
export function useStoredFlag(key: string): [boolean, () => void] {
  const [on, setOn] = useState(() => {
    try {
      return localStorage.getItem(key) === '1'
    } catch {
      return false
    }
  })
  const flip = () =>
    setOn((v) => {
      try {
        localStorage.setItem(key, v ? '0' : '1')
      } catch {
        /* private mode: just this visit */
      }
      return !v
    })
  return [on, flip]
}
