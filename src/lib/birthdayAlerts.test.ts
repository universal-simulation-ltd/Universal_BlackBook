import { describe, expect, it } from 'vitest'
import { birthdayAlerts } from './birthdayAlerts'
import type { Contact } from './types'

const person = (id: string, birthdate: string, hideBirthday?: boolean): Contact => ({
  id,
  name: id,
  email: '',
  phone: '',
  tagIds: [],
  notes: '',
  birthdate,
  hideBirthday,
  createdAt: 1,
  updatedAt: 1,
})

describe('birthdayAlerts', () => {
  const people = [person('Ann', '--06-04'), person('Bob', '1990-06-04'), person('Cy', '--06-03'), person('Dee', '--06-05', true)]

  it('groups a day, soonest first, and leaves hidden people out', () => {
    const got = birthdayAlerts(people, new Date(2027, 5, 3, 8, 0), '09:00', '?')
    expect(got.map((a) => a.people.map((p) => p.name))).toEqual([['Cy'], ['Ann', 'Bob']])
    expect(got[0].when).toBe(new Date(2027, 5, 3, 9, 0).getTime())
  })

  it('moves today to next year once the time has passed', () => {
    const got = birthdayAlerts(people, new Date(2027, 5, 3, 10, 0), '09:00', '?')
    expect(got.map((a) => a.when)).toEqual([new Date(2027, 5, 4, 9, 0).getTime(), new Date(2028, 5, 3, 9, 0).getTime()])
  })
})
