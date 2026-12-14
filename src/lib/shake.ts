// Shake to clear the done to-dos (James, 2026-11-18). The browser's
// devicemotion events, read on the device; nothing is kept or sent.
//
// iOS asks before a page may read motion, and only from inside a tap
// (`DeviceMotionEvent.requestPermission`). Tune's switch asks as it is turned
// on; after that, each launch asks again quietly on the first tap anywhere —
// already allowed, it answers at once with no prompt — because the web view
// does not always remember from one launch to the next.

type MotionPermission = { requestPermission?: () => Promise<'granted' | 'denied'> }

const motion = () => (typeof DeviceMotionEvent === 'undefined' ? null : (DeviceMotionEvent as unknown as MotionPermission))

/** Ask to read motion (inside a tap). True where nothing needs asking. */
export async function askForMotion(): Promise<boolean> {
  const m = motion()
  if (!m) return false
  if (!m.requestPermission) return true
  try {
    return (await m.requestPermission()) === 'granted'
  } catch {
    return false
  }
}

/**
 * A good shake: three jolts within 1.2 s. A jolt is the phone moving with
 * more than ~1.3 g of its own (gravity taken out), at least 90 ms after the
 * last one. (Until 2026-12-14 it compared each reading with the one 16 ms
 * before; those barely differ, so even a hard shake seldom counted.)
 */
const JOLT = 13 // m/s², the phone's own acceleration
const GAP = 90 // ms between jolts
const JOLTS = 3
const WINDOW = 1200
const REST = 1500
const G = 9.81

/** The phone's own acceleration, gravity left out where the browser can. */
function own(e: DeviceMotionEvent): number | null {
  const a = e.acceleration
  if (a && a.x != null && a.y != null && a.z != null) return Math.hypot(a.x, a.y, a.z)
  const g = e.accelerationIncludingGravity
  if (g && g.x != null && g.y != null && g.z != null) return Math.abs(Math.hypot(g.x, g.y, g.z) - G)
  return null
}

/** Call `onShake` on each shake until the returned function is called. */
export function listenForShake(onShake: () => void): () => void {
  if (!motion()) return () => {}
  let jolts: number[] = []
  let quietUntil = 0
  const onMotion = (e: DeviceMotionEvent) => {
    const m = own(e)
    if (m == null) return
    const now = performance.now()
    if (now < quietUntil || m < JOLT) return
    const lastJolt = jolts[jolts.length - 1]
    if (lastJolt !== undefined && now - lastJolt < GAP) return
    jolts = [...jolts.filter((t) => now - t < WINDOW), now]
    if (jolts.length >= JOLTS) {
      jolts = []
      quietUntil = now + REST
      onShake()
    }
  }
  // Listening costs nothing until motion is allowed: no events come.
  window.addEventListener('devicemotion', onMotion)
  // Where it has to be asked, the first tap asks (quietly, if already allowed).
  const onTap = motion()?.requestPermission ? () => void askForMotion() : null
  if (onTap) document.addEventListener('touchend', onTap, { once: true, capture: true })
  return () => {
    window.removeEventListener('devicemotion', onMotion)
    if (onTap) document.removeEventListener('touchend', onTap, { capture: true })
  }
}
