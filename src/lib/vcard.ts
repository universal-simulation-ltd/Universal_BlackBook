// vCard (.vcf) in and out: what every phone and mail program uses to hand
// contacts to another. Written as 3.0, the version iPhone, Android, Google and
// Outlook all read; 2.1, 3.0 and 4.0 are read.

import { parseBirthday, parseBirthdayInput } from './birthday'
import { tagger, type ImportResult } from './csv'
import { newId } from './id'
import type { Contact, Tag } from './types'

// ─────────────────────────────────────────────────────────────── write

const escapeText = (v: string) =>
  v.replace(/\\/g, '\\\\').replace(/\r\n|\r|\n/g, '\\n').replace(/;/g, '\\;').replace(/,/g, '\\,')

const bytes = new TextEncoder()

/** Lines are folded at 75 bytes, never inside a character (RFC 6350 §3.2). Shared with calendar files. */
export function foldLine(line: string): string {
  let out = ''
  let used = 0
  for (const ch of line) {
    const size = bytes.encode(ch).length
    if (used + size > 75) {
      out += '\r\n '
      used = 1
    }
    out += ch
    used += size
  }
  return out
}

/** What Apple writes for a birthday with no year, which 3.0 has no shape for. */
const NO_YEAR = 1604

function birthdayLine(value: string | undefined): string[] {
  const parts = parseBirthday(value)
  if (!parts) return []
  const md = `${String(parts.month).padStart(2, '0')}-${String(parts.day).padStart(2, '0')}`
  return [parts.year === null ? `BDAY;X-APPLE-OMIT-YEAR=${NO_YEAR}:${NO_YEAR}-${md}` : `BDAY:${parts.year}-${md}`]
}

export function toVcf(contacts: Contact[], tags: Tag[]): string {
  const nameById = new Map(tags.filter((t) => t.kind !== 'list').map((t) => [t.id, t.name]))
  return contacts
    .map((c) => {
      const name = c.name || c.email || c.phone
      const words = name.trim().split(/\s+/)
      const family = words.length > 1 ? words.pop()! : ''
      const categories = c.tagIds.map((id) => nameById.get(id)).filter((n): n is string => Boolean(n))
      return [
        'BEGIN:VCARD',
        'VERSION:3.0',
        `FN:${escapeText(name)}`,
        `N:${escapeText(family)};${escapeText(words.join(' '))};;;`,
        ...(c.email ? [`EMAIL;TYPE=INTERNET:${escapeText(c.email)}`] : []),
        ...(c.phone ? [`TEL:${escapeText(c.phone)}`] : []),
        ...(c.company ? [`ORG:${escapeText(c.company)}`] : []),
        // The whole address as the street: BlackBook keeps it as written, and
        // every country lays one out differently.
        ...(c.address ? [`ADR:;;${escapeText(c.address)};;;;`] : []),
        ...birthdayLine(c.birthdate),
        ...(categories.length ? [`CATEGORIES:${categories.map(escapeText).join(',')}`] : []),
        ...(c.notes ? [`NOTE:${escapeText(c.notes)}`] : []),
        'END:VCARD',
      ]
        .map(foldLine)
        .join('\r\n')
    })
    .map((card) => `${card}\r\n`)
    .join('')
}

// ─────────────────────────────────────────────────────────────── read

export const isVcf = (text: string) => /^\uFEFF?\s*BEGIN:VCARD/i.test(text)

interface Prop {
  name: string
  params: string
  value: string
}

/** Logical lines: folded lines joined, and 2.1's quoted-printable soft breaks. */
function lines(text: string): string[] {
  const out: string[] = []
  let soft = false
  for (const raw of text.replace(/^\uFEFF/, '').split(/\r\n|\r|\n/)) {
    const last = out.length - 1
    if (soft) out[last] = out[last].slice(0, -1) + raw
    else if (last >= 0 && /^[ \t]/.test(raw)) out[last] += raw.slice(1)
    else out.push(raw)
    const line = out[out.length - 1]
    soft = /QUOTED-PRINTABLE/i.test(line.split(':')[0]) && line.endsWith('=')
  }
  return out
}

function prop(line: string): Prop | null {
  // The first colon outside a quoted parameter.
  let quoted = false
  for (let i = 0; i < line.length; i++) {
    if (line[i] === '"') quoted = !quoted
    else if (line[i] === ':' && !quoted) {
      const [head, ...params] = line.slice(0, i).split(';')
      // "item1.EMAIL" is EMAIL in a group.
      return { name: head.slice(head.indexOf('.') + 1).toUpperCase(), params: params.join(';').toUpperCase(), value: line.slice(i + 1) }
    }
  }
  return null
}

function decode(p: Prop): string {
  if (!p.params.includes('QUOTED-PRINTABLE')) return p.value
  const out: number[] = []
  for (let i = 0; i < p.value.length; i++) {
    const hex = p.value[i] === '=' ? p.value.slice(i + 1, i + 3) : ''
    if (/^[0-9a-f]{2}$/i.test(hex)) {
      out.push(parseInt(hex, 16))
      i += 2
    } else out.push(...bytes.encode(p.value[i]))
  }
  const charset = /CHARSET=([\w-]+)/.exec(p.params)?.[1] ?? 'UTF-8'
  try {
    return new TextDecoder(charset).decode(new Uint8Array(out))
  } catch {
    return new TextDecoder().decode(new Uint8Array(out))
  }
}

/** Split on an unescaped separator, then unescape each part. */
function parts(value: string, sep: ';' | ','): string[] {
  const out = ['']
  for (let i = 0; i < value.length; i++) {
    const ch = value[i]
    if (ch === '\\' && i + 1 < value.length) {
      const next = value[++i]
      out[out.length - 1] += next === 'n' || next === 'N' ? '\n' : next
    } else if (ch === sep) out.push('')
    else out[out.length - 1] += ch
  }
  return out
}

const text = (p: Prop | undefined) =>
  p
    ? decode(p)
        .replace(/\\([nN\\;,:])/g, (_, c: string) => (c === 'n' || c === 'N' ? '\n' : c))
        .trim()
    : ''

function birthday(p: Prop | undefined): string | undefined {
  if (!p) return undefined
  const value = p.value.trim()
  const m = /^(\d{4}|--)-?(\d{2})-?(\d{2})(?:T.*)?$/.exec(value)
  if (!m) return parseBirthdayInput(value)
  const noYear = m[1] === '--' || p.params.includes('X-APPLE-OMIT-YEAR') || Number(m[1]) === NO_YEAR
  return parseBirthdayInput(`${noYear ? '-' : m[1]}-${m[2]}-${m[3]}`)
}

export function fromVcf(source: string, existing: Tag[]): ImportResult {
  const { tags, created, ensureTag } = tagger(existing)
  const contacts: Contact[] = []
  let skipped = 0
  let card: Prop[] | null = null
  const now = Date.now()

  for (const line of lines(source)) {
    const p = prop(line)
    if (!p) continue
    if (p.name === 'BEGIN' && p.value.trim().toUpperCase() === 'VCARD') card = []
    else if (p.name === 'END' && card) {
      const all = card
      card = null
      // The preferred one where a card has several, else the first.
      const one = (name: string) => {
        const found = all.filter((x) => x.name === name)
        return found.find((x) => /PREF/.test(x.params)) ?? found[0]
      }
      const n = one('N')
      const nParts = n ? parts(decode(n), ';') : []
      const spelled = [nParts[3], nParts[1], nParts[2], nParts[0], nParts[4]].filter(Boolean).join(' ').trim()
      const email = text(one('EMAIL'))
      const phone = text(one('TEL')).replace(/^tel:/i, '')
      const org = one('ORG')
      const company = org ? parts(decode(org), ';')[0].trim() : ''
      const name = text(one('FN')) || spelled || email || company
      if (!name) {
        skipped++
        continue
      }
      const adr = one('ADR')
      const birthdate = birthday(one('BDAY'))
      const categories = all.filter((x) => x.name === 'CATEGORIES').flatMap((x) => parts(decode(x), ','))
      contacts.push({
        id: newId(),
        name,
        email,
        phone,
        company: company || undefined,
        address: (adr && parts(decode(adr), ';').map((s) => s.trim()).filter(Boolean).join('\n')) || undefined,
        birthdate,
        tagIds: [...new Set(categories.map((s) => s.trim()).filter((s) => s && s !== 'myContacts').map(ensureTag))],
        notes: text(one('NOTE')),
        createdAt: now,
        updatedAt: now,
      })
    } else card?.push(p)
  }

  return { contacts, tags, created, skipped }
}
