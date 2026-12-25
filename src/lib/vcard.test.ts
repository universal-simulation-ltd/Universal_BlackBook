import { describe, expect, it } from 'vitest'
import { fromVcf, isVcf, toVcf } from './vcard'
import type { Contact, Tag } from './types'

const tags: Tag[] = [{ id: 't1', name: 'Book club, Tuesdays', colour: 'sky' }]
const person: Contact = {
  id: 'c1',
  name: 'Ada Example Lovelace',
  email: 'ada@example.com',
  phone: '+44 7700 900123',
  company: 'Engines; and co',
  address: '1 Example Street\nSampletown',
  birthdate: '--02-29',
  tagIds: ['t1'],
  notes: 'Line one\nLine two, with a \\ and a ; in it. ' + 'Zażółć gęślą jaźń 漢字 '.repeat(6),
  createdAt: 1,
  updatedAt: 1,
}

describe('vCard', () => {
  it('writes folded 3.0 cards that read back the same', () => {
    const vcf = toVcf([person, { ...person, id: 'c2', name: 'Cher', birthdate: '1980-05-04' }], tags)
    expect(isVcf(vcf)).toBe(true)
    const bytes = new TextEncoder()
    for (const line of vcf.split('\r\n')) expect(bytes.encode(line).length).toBeLessThanOrEqual(75)
    expect(vcf).toContain('N:Lovelace;Ada Example;;;')
    const back = fromVcf(vcf, tags)
    expect(back.created).toEqual([])
    expect(back.contacts).toHaveLength(2)
    expect(back.contacts[0]).toMatchObject({
      name: person.name,
      email: person.email,
      phone: person.phone,
      company: person.company,
      address: person.address,
      birthdate: person.birthdate,
      tagIds: ['t1'],
      notes: person.notes.trim(),
    })
    expect(back.contacts[1].birthdate).toBe('1980-05-04')
  })

  it('reads 2.1 quoted-printable, groups, preferred numbers and 4.0 birthdays', () => {
    const vcf = [
      'BEGIN:VCARD',
      'VERSION:2.1',
      'N;CHARSET=UTF-8;ENCODING=QUOTED-PRINTABLE:Nowak;Zo=C5=',
      '=BC;;;',
      'TEL;HOME:01632 960001',
      'TEL;CELL;PREF:07700 900456',
      'item1.EMAIL;TYPE=INTERNET:zo@example.com',
      'BDAY:--0604',
      'CATEGORIES:myContacts,Friends',
      'END:VCARD',
      'BEGIN:VCARD',
      'VERSION:3.0',
      'PHOTO;ENCODING=b:AAAA',
      'END:VCARD',
    ].join('\n')
    const got = fromVcf(vcf, [])
    expect(got.skipped).toBe(1)
    expect(got.created).toEqual(['Friends'])
    expect(got.contacts[0]).toMatchObject({ name: 'Zoż Nowak', phone: '07700 900456', email: 'zo@example.com', birthdate: '--06-04' })
  })
})
