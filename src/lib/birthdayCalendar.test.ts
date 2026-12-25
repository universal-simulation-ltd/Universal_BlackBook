import { describe, expect, it } from 'vitest'
import { birthdaysIcs } from './birthdayCalendar'
import type { Contact } from './types'

const person = (id: string, birthdate?: string, hideBirthday?: boolean): Contact => ({
  id,
  name: `Person ${id}; one`,
  email: '',
  phone: '',
  tagIds: [],
  notes: '',
  birthdate,
  hideBirthday,
  createdAt: 1,
  updatedAt: 1,
})

describe('birthdaysIcs', () => {
  it('writes one yearly all-day event each, leaving out hidden and undated people', () => {
    const ics = birthdaysIcs([person('a', '1990-06-04'), person('b'), person('c', '--01-01', true)], (n) => `${n}: birthday`, new Date(Date.UTC(2027, 2, 1)))
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(1)
    expect(ics).toContain('DTSTART;VALUE=DATE:20270604\r\nDTEND;VALUE=DATE:20270605\r\nRRULE:FREQ=YEARLY\r\n')
    expect(ics).toContain('SUMMARY:Person a\\; one: birthday')
  })

  it('repeats 29 February on the last day of February', () => {
    const ics = birthdaysIcs([person('a', '--02-29')], String, new Date(Date.UTC(2027, 0, 5)))
    expect(ics).toContain('DTSTART;VALUE=DATE:20270228')
    expect(ics).toContain('RRULE:FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=-1')
  })
})
