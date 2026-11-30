import { useEffect } from 'react'
import { useNativeNav } from '../native/nav'

/**
 * The website's short message at the foot of the screen, from the same store
 * the phone app's toast reads (native/nav.ts ▸ say): "Set as the default:
 * collapsed" after a long press on a fold (components/longPress.tsx), and
 * anything else a shared component says that way.
 */
export function WebToast() {
  const toast = useNativeNav((s) => s.toast)
  const say = useNativeNav((s) => s.say)
  useEffect(() => {
    if (!toast) return
    const id = window.setTimeout(() => say(null), 2800)
    return () => window.clearTimeout(id)
  }, [toast, say])
  if (!toast) return null
  return (
    <div
      role="status"
      onClick={() => say(null)}
      className="fixed bottom-[calc(1.5rem+var(--u-dock-space,0px)+env(safe-area-inset-bottom))] left-1/2 z-[300] max-w-[min(340px,calc(100vw-32px))] -translate-x-1/2 rounded-2xl bg-slate-100 px-4 py-2.5 text-center text-sm text-slate-950 shadow-xl"
    >
      {toast}
    </div>
  )
}
