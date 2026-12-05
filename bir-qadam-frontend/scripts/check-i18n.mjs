// Проверка словарей: одинаковые ключи в ru/uz и наличие каждого ключа, который использует код.
// Запуск: npm run check-i18n
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import ru from '../src/i18n/ru.js'
import uz from '../src/i18n/uz.js'

const dicts = { ru, uz }
let errors = 0
const fail = (msg) => { errors++; console.error('✗', msg) }

for (const [a, b] of [['ru', 'uz'], ['uz', 'ru']]) {
  for (const k of Object.keys(dicts[a])) if (!(k in dicts[b])) fail(`${b}.js: нет ключа "${k}" (есть в ${a}.js)`)
}

const files = []
const walk = (d) => readdirSync(d).forEach((f) => {
  const p = join(d, f)
  if (statSync(p).isDirectory()) { if (f !== 'i18n') walk(p) } else if (/\.(jsx?|mjs)$/.test(f)) files.push(p)
})
walk(new URL('../src', import.meta.url).pathname)

const prefixes = new Set(Object.keys(ru).map((k) => k.split('.')[0]))
const used = new Set()
const patterns = new Set()
for (const f of files) {
  const s = readFileSync(f, 'utf8')
  for (const m of s.matchAll(/\bt\(\s*'([^']+)'/g)) used.add(m[1])
  for (const m of s.matchAll(/\bt\(\s*`([^`]+)`/g)) patterns.add(m[1])
  // ключи, которые передаются строками (анализ, ошибки файлов, причины Score)
  for (const m of s.matchAll(/'([a-z][A-Za-z0-9]*(?:\.[A-Za-z0-9_]+)+)'/g)) {
    if (prefixes.has(m[1].split('.')[0]) && !/\.(js|jsx|css|jpg|png|svg)$/.test(m[1])) used.add(m[1])
  }
}
// ключи причин Score приходят без префикса reason.
const reasonLike = /^(level|gpa|english|work|age|research)\.(ok|no|missing|none|expired|has|notFound)$/
for (const k of used) {
  const key = reasonLike.test(k) ? `reason.${k}` : k
  for (const [name, d] of Object.entries(dicts)) if (!(key in d)) fail(`${name}.js: нет ключа "${key}"`)
}
for (const p of patterns) {
  const re = new RegExp('^' + p.replace(/[.*+?^()|[\]\\]/g, '\\$&').replace(/\\?\$\{[^}]+\}/g, '[\\w.]+') + '$')
  for (const [name, d] of Object.entries(dicts)) if (!Object.keys(d).some((k) => re.test(k))) fail(`${name}.js: нет ключей по шаблону \`${p}\``)
}
// перечисления, которые подставляются динамически
const { PROGRAMS, YEARS } = await import('../src/data/programs.js')
const need = [
  ...PROGRAMS.flatMap((p) => [`type.${p.type}`, ...p.categories.map((c) => `cat.${c}`), ...p.documents.map((d) => `doc.${d.key}`),
    ...p.requirements.flatMap((r) => [`req.${r.kind}`, `req.${r.kind}.short`, ...(r.note ? [`reason.notVerified.${r.note}`] : [])]),
    ...(p.docLanguage?.langs || []).map((l) => `dl.${l}`)]),
  ...YEARS.map((y) => `year.${y}`),
  ...['requirements', 'profile', 'checklist', 'documents', 'review', 'completion'].flatMap((s) => [`stage.${s}`, `ai.nextFor.${s}`]),
  ...['todo', 'draft', 'ready', 'uploaded', 'received'].map((s) => `docStatus.${s}`),
  ...['preparing', 'ready', 'submitted'].map((s) => `appStatus.${s}`),
  ...['submitted', 'interview_prep', 'interview', 'extra_q', 'extra', 'decision', 'offer', 'visa', 'enrolled', 'decline', 'rejected', 'final'].map((s) => `post.step.${s}`),
  ...['original', 'improved', 'aiDraft', 'manual'].map((s) => `ver.${s}`),
  ...['pending', 'accepted', 'rejected'].map((s) => `sug.${s}`),
  ...['meets', 'fails', 'unknown'].map((s) => `status.${s}`),
  ...['free', 'premium', 'pro'].map((s) => `plan.${s}`),
  ...['UZ', 'KZ', 'KG', 'TJ', 'TM', 'OTHER'].map((s) => `country.${s}`),
  ...['en', 'ru', 'uz', 'de', 'fr', 'ko', 'ja', 'tr', 'hu'].map((s) => `dl.${s}`),
  ...['structure', 'education', 'achievements', 'experience', 'activities', 'languages', 'relevance', 'clarity', 'fit', 'motivation', 'experienceLink', 'logic', 'style'].map((s) => `an.cat.${s}`),
  ...['education', 'experience', 'skills'].map((s) => `an.sec.${s}`),
  ...['register', 'login', 'recover'].flatMap((s) => [`auth.title.${s}`, `auth.sub.${s}`]),
  ...['stages', 'main', 'ai'].map((s) => `coach.pane.${s}`),
  ...['short', 'long', 'numbers', 'star', 'program'].map((s) => `iv.note.${s}`),
  ...[1, 2, 3, 4, 5, 6, 7, 8].map((n) => `visa.${n}`), ...[1, 2, 3].flatMap((n) => [`post.ivTip.${n}`, `post.rejectTip.${n}`]),
  ...[1, 2, 3, 4, 5, 6, 7].map((n) => `pricing.f.${n}`), ...[1, 2, 3, 4, 5].map((n) => `pricing.rule.${n}`),
  ...['cv', 'motivation', 'sop', 'essay'].flatMap((d) => [1, 2, 3, 4].map((n) => `create.need.${d}.${n}`)),
]
const { QUESTIONS } = await import('../src/lib/drafts.js')
for (const [type, qs] of Object.entries(QUESTIONS)) for (const q of qs) need.push(`q.${type}.${q.id}`, `q.${type}.${q.id}.hint`)
for (const k of new Set(need)) for (const [name, d] of Object.entries(dicts)) if (!(k in d)) fail(`${name}.js: нет ключа "${k}"`)

console.log(errors ? `\nОшибок: ${errors}` : `OK: ${Object.keys(ru).length} ключей, ru и uz совпадают, все ключи из кода найдены.`)
process.exit(errors ? 1 : 0)
