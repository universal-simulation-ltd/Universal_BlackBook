import { describe, expect, it } from 'vitest'
import { makeTranslator } from '../i18n'
import { matrixLabels, normaliseMatrixNames } from './matrixNames'
import { parseTuning } from './tuning'

const en = makeTranslator('en')

describe('matrix names', () => {
  it('with nothing renamed, every word is the usual translated one', () => {
    const m = matrixLabels(en, {})
    expect(m.box('delegate')).toBe('Do later')
    expect(m.note('later')).toBe('Neither urgent nor important')
    expect([m.urgent, m.notUrgent, m.important, m.notImportant]).toEqual(['Urgent', 'Not urgent', 'Important', 'Not important'])
  })

  it('renamed boxes show as typed, tidied; a blank one is the usual name', () => {
    const m = matrixLabels(en, { do: '  Today   now ', plan: '   ' })
    expect(m.box('do')).toBe('Today now')
    expect(m.box('plan')).toBe('Plan')
  })

  it('renamed axes build the notes and the picker headings', () => {
    const m = matrixLabels(en, { urgent: 'client', important: 'money' })
    expect(m.note('do')).toBe('Client and money')
    expect(m.note('plan')).toBe('Money, not client')
    expect(m.note('delegate')).toBe('Client, not money')
    expect(m.note('later')).toBe('Neither client nor money')
    expect([m.urgent, m.notUrgent, m.important, m.notImportant]).toEqual(['Client', 'Not client', 'Money', 'Not money'])
  })

  it('one axis renamed keeps the other usual name, lower-cased mid-sentence', () => {
    const m = matrixLabels(en, { important: 'Revenue' })
    expect(m.note('later')).toBe('Neither urgent nor Revenue')
    expect(m.note('do')).toBe('Urgent and Revenue')
  })

  it('works in another language', () => {
    const m = matrixLabels(makeTranslator('de'), { urgent: 'Kunde' })
    expect(m.note('later')).toBe('Weder Kunde noch wichtig')
    expect(m.box('delegate')).toBe('Später erledigen')
  })

  it('reads only usable names from storage and from another device', () => {
    expect(normaliseMatrixNames({ do: 'A', plan: 3, later: ' ', x: 'y', urgent: 'u'.repeat(60) })).toEqual({ do: 'A', urgent: 'u'.repeat(40) })
    expect(normaliseMatrixNames(['do'])).toEqual({})
    expect(parseTuning({ at: 5, matrixNames: { plan: 'Soon' } })?.matrixNames).toEqual({ plan: 'Soon' })
    expect(parseTuning({ at: 5 })).not.toHaveProperty('matrixNames')
  })
})
