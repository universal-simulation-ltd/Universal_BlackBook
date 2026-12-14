import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { listenForShake } from './shake'

let now = 0
const move = (x: number, at: number) => {
  now = at
  window.dispatchEvent(Object.assign(new Event('devicemotion'), { acceleration: { x, y: 0, z: 0 } }))
}

describe('listenForShake', () => {
  beforeEach(() => {
    ;(globalThis as { DeviceMotionEvent?: unknown }).DeviceMotionEvent = class {}
    ;(globalThis as { window?: unknown }).window = new EventTarget()
    vi.spyOn(performance, 'now').mockImplementation(() => now)
  })
  afterEach(() => {
    vi.restoreAllMocks()
    delete (globalThis as { window?: unknown }).window
    delete (globalThis as { DeviceMotionEvent?: unknown }).DeviceMotionEvent
  })

  it('three jolts within 1.2 s is a shake', () => {
    const hit = vi.fn()
    const stop = listenForShake(hit)
    move(16, 1000); move(-15, 1150); move(17, 1300)
    expect(hit).toHaveBeenCalledTimes(1)
    stop()
  })

  it('gentle movement, readings in one jolt, or jolts too far apart are not', () => {
    const hit = vi.fn()
    const stop = listenForShake(hit)
    move(6, 1000); move(8, 1100); move(7, 1200)
    move(16, 2000); move(16, 2016); move(16, 2032)
    move(16, 5000); move(16, 6000); move(16, 7000)
    expect(hit).not.toHaveBeenCalled()
    stop()
  })
})
