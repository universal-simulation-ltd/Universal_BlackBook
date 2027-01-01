import { describe, expect, it } from 'vitest'
import { isOwnColour, isTagColour, MULTI_SWATCHES, nextSwatch, swatch, SWATCHES } from './palette'
import { parseBackup } from './backup'

describe('a colour of the person\'s own (2026-11-18)', () => {
  it('is drawn in that colour, and kept', () => {
    expect(swatch('#12ab9f').dot).toBe('#12ab9f')
    expect(swatch('#12ab9f').bg).toBe('rgba(18,171,159,0.14)')
    expect(isTagColour('#12ab9f')).toBe(true)
    expect(isTagColour('sky')).toBe(true)
  })

  it('is never anything but six hex digits', () => {
    expect(isTagColour('#12ab9')).toBe(false)
    expect(isTagColour('red')).toBe(false)
    expect(isTagColour('url(x)')).toBe(false)
    expect(swatch('#zzzzzz').key).toBe('amber')
  })

  it('survives a backup file', () => {
    const data = parseBackup({ contacts: [], tags: [{ id: 't1', name: 'Work', colour: '#12ab9f' }] })!
    expect(data.tags[0].colour).toBe('#12ab9f')
  })
})

describe('multi-coloured tags (2027-01-01)', () => {
  it('are stored as a plain hex, so an older build keeps and draws them', () => {
    for (const m of MULTI_SWATCHES) {
      expect(m.key).toMatch(/^#[0-9a-f]{6}$/)
      expect(swatch(m.key).stops?.length).toBeGreaterThan(1)
      expect(isTagColour(m.key)).toBe(true)
      expect(isOwnColour(m.key)).toBe(false)
      expect(SWATCHES.some((s) => s.key === m.key)).toBe(false)
    }
    const data = parseBackup({ contacts: [], tags: [{ id: 't1', name: 'Fun', colour: MULTI_SWATCHES[0].key }] })!
    expect(swatch(data.tags[0].colour).name).toBe('rainbow')
  })

  it('are never handed out by themselves', () => {
    const used: string[] = []
    for (let i = 0; i < 40; i++) used.push(nextSwatch(used))
    expect(used.some((k) => swatch(k).stops)).toBe(false)
    expect(used.slice(0, 3)).toEqual(['amber', 'rose', 'violet'])
  })
})
