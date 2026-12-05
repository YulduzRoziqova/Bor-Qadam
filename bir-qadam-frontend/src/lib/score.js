// Application Score — насколько профиль соответствует ОПУБЛИКОВАННЫМ требованиям программы.
// Не вероятность поступления. Требование со статусом unknown (нет данных или не проверено)
// не считается несоответствием; если известна меньше чем половина веса требований — процент не выводится.
import { programById } from '../data/programs.js'

const YEAR_ORDER = { school: 0, b1: 1, b2: 2, b3: 3, b4: 4, bgrad: 5, m1: 6, m2: 7, mgrad: 8, phd: 9 }
export const yearRank = (y) => YEAR_ORDER[y] ?? -1

export function gpaPercent(profile) {
  if (!profile || profile.gpa === '' || profile.gpa == null) return null
  const g = Number(profile.gpa)
  const s = Number(profile.scale)
  if (!Number.isFinite(g) || !Number.isFinite(s) || s <= 0) return null
  return Math.round((s === 100 ? g : (g / s) * 100) * 10) / 10
}

const TOEFL = [[115, 9], [110, 8], [102, 7.5], [94, 7], [79, 6.5], [60, 6], [46, 5.5], [35, 5], [0, 4]]
const DUOLINGO = [[155, 8], [145, 7.5], [135, 7], [125, 6.5], [115, 6], [105, 5.5], [95, 5], [0, 4]]
const CEFR = { C2: 8.5, C1: 7, B2: 6, B1: 4.5, A2: 3.5, A1: 2.5 }
export const ENGLISH_TESTS = ['IELTS', 'TOEFL', 'Duolingo', 'CEFR']

export function ieltsEquivalent(type, score) {
  if (!type || score === '' || score == null) return null
  if (type === 'CEFR') return CEFR[String(score).trim().toUpperCase()] ?? null
  const v = Number(String(score).replace(',', '.'))
  if (!Number.isFinite(v)) return null
  if (type === 'IELTS') return v > 0 && v <= 9 ? v : null
  const table = type === 'TOEFL' ? TOEFL : type === 'Duolingo' ? DUOLINGO : null
  return table ? table.find(([t]) => v >= t)[1] : null
}

function isExpired(cert) {
  if (!cert?.date || !['IELTS', 'TOEFL', 'Duolingo'].includes(cert.type)) return false
  const d = new Date(cert.date)
  const limit = new Date()
  limit.setFullYear(limit.getFullYear() - 2)
  return d < limit
}

export function englishStatus(profile, facts = {}) {
  const certs = (profile?.certs || []).filter((c) => ENGLISH_TESTS.includes(c.type))
  const fromProfile = certs.map((c) => ({ band: ieltsEquivalent(c.type, c.score), expired: isExpired(c), cert: c })).filter((x) => x.band)
  const fromCv = (facts.englishTests || []).map((c) => ({ band: ieltsEquivalent(c.type, c.score), expired: false, cert: c, cv: true })).filter((x) => x.band)
  const all = [...fromProfile, ...fromCv].sort((a, b) => b.band - a.band)
  if (all.length) return { known: true, ...all[0] }
  if (profile?.noCert) return { known: true, none: true }
  return { known: false }
}

function evalItem(item, profile, facts) {
  const base = { kind: item.kind, w: item.w, verified: item.verified, vars: {} }
  if (!item.verified) return { ...base, status: 'unknown', reason: `notVerified.${item.note || 'generic'}`, vars: { min: item.min } }
  switch (item.kind) {
    case 'level': {
      const ok = item.allowed.includes(profile.year)
      return { ...base, status: ok ? 'meets' : 'fails', reason: ok ? 'level.ok' : 'level.no', vars: { allowed: item.allowed } }
    }
    case 'gpa': {
      const g = gpaPercent(profile)
      if (g == null) return { ...base, status: 'unknown', reason: 'gpa.missing', vars: { min: item.min } }
      return { ...base, status: g >= item.min ? 'meets' : 'fails', reason: g >= item.min ? 'gpa.ok' : 'gpa.no', vars: { min: item.min, value: Math.round(g) } }
    }
    case 'english': {
      const e = englishStatus(profile, facts)
      if (!e.known) return { ...base, status: 'unknown', reason: 'english.missing', vars: { min: item.min } }
      if (e.none) return { ...base, status: 'fails', reason: 'english.none', vars: { min: item.min } }
      if (e.expired) return { ...base, status: 'unknown', reason: 'english.expired', vars: { type: e.cert.type } }
      if (item.min == null) return { ...base, status: 'meets', reason: 'english.has', vars: { type: e.cert.type, score: e.cert.score } }
      return { ...base, status: e.band >= item.min ? 'meets' : 'fails', reason: e.band >= item.min ? 'english.ok' : 'english.no', vars: { min: item.min, band: e.band, type: e.cert.type, score: e.cert.score } }
    }
    case 'work': {
      if (facts.workMonths == null) return { ...base, status: 'unknown', reason: 'work.missing', vars: { months: item.months } }
      const ok = facts.workMonths >= item.months
      return { ...base, status: ok ? 'meets' : 'fails', reason: ok ? 'work.ok' : 'work.no', vars: { months: item.months, value: facts.workMonths } }
    }
    case 'age': {
      if (facts.age == null) return { ...base, status: 'unknown', reason: 'age.missing', vars: { max: item.max + 1 } }
      const ok = facts.age <= item.max
      return { ...base, status: ok ? 'meets' : 'fails', reason: ok ? 'age.ok' : 'age.no', vars: { max: item.max + 1, value: facts.age } }
    }
    case 'research': {
      if (facts.research == null) return { ...base, status: 'unknown', reason: 'research.missing' }
      return { ...base, status: facts.research ? 'meets' : 'unknown', reason: facts.research ? 'research.ok' : 'research.notFound' }
    }
    default:
      return { ...base, status: 'unknown', reason: 'generic' }
  }
}

export function evaluate(program, profile, facts = {}) {
  const p = typeof program === 'string' ? programById(program) : program
  const items = p.requirements.map((r) => evalItem(r, profile || {}, facts))
  const sum = (s) => items.filter((i) => i.status === s).reduce((a, i) => a + i.w, 0)
  const total = items.reduce((a, i) => a + i.w, 0)
  const meets = sum('meets')
  const fails = sum('fails')
  const known = meets + fails
  const score = known / total >= 0.5 ? Math.round((meets / known) * 100) : null
  return {
    items, score, total, known,
    meets: items.filter((i) => i.status === 'meets'),
    fails: items.filter((i) => i.status === 'fails'),
    unknown: items.filter((i) => i.status === 'unknown'),
  }
}

// Факты из последней проверки CV по этой программе (опыт, возраст, исследования, сертификаты)
export function factsFor(user, programId) {
  const all = Object.values(user?.checks || {}).flat().sort((a, b) => (a.date < b.date ? 1 : -1))
  const own = (user?.checks?.[programId] || [])[0]
  return (own || all[0])?.analysis?.facts || {}
}

export function scoreTone(score) {
  if (score == null) return 'none'
  if (score < 50) return 'low'
  if (score < 70) return 'mid'
  if (score < 85) return 'good'
  return 'top'
}

// Сегмент студента и подбор 3–5 программ для Dashboard
export function segmentOf(profile) {
  const r = yearRank(profile?.year)
  if (r <= 0) return 'prospective'
  if (r === 5 || r === 8 || r === 9) return 'graduate'
  return 'student'
}

const SEGMENT_TYPES = {
  prospective: ['bachelor'],
  student: ['exchange', 'summer_school', 'internship', 'masters'],
  graduate: ['masters', 'research', 'internship'],
}

export function recommend(user, programs, limit = 5) {
  const seg = segmentOf(user.profile)
  return programs
    .map((p) => {
      const ev = evaluate(p, user.profile, factsFor(user, p.id))
      const levelOk = ev.items.find((i) => i.kind === 'level')?.status === 'meets'
      const typeFit = SEGMENT_TYPES[seg].includes(p.type) || p.categories.some((c) => SEGMENT_TYPES[seg].includes(c))
      const rank = (levelOk ? 100 : 0) + (typeFit ? 40 : 0) + (ev.score ?? 50) / 2 - ev.fails.length * 15
      return { program: p, ev, rank, levelOk }
    })
    .filter((x) => x.levelOk)
    .sort((a, b) => b.rank - a.rank)
    .slice(0, limit)
}
