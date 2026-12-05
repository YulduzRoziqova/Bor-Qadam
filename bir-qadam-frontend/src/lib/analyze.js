// AI Document Analysis (офлайн-движок в браузере). Ничего не придумывает: факты берутся только из текста
// и профиля, места для данных студента помечаются [в квадратных скобках].
// Тексты результатов — ключи i18n (an.*), чтобы интерфейс оставался на выбранном языке.

const SECTIONS = {
  summary: ['summary', 'profile', 'about me', 'objective', 'о себе', 'профиль', 'цель', "men haqimda", 'maqsad'],
  education: ['education', 'academic background', 'образование', "ta'lim", 'talim', "ma'lumoti"],
  experience: ['experience', 'work experience', 'professional experience', 'employment', 'internships?', 'опыт работы', 'опыт', 'стажировки', 'ish tajribasi', 'tajriba'],
  skills: ['skills', 'technical skills', 'key skills', 'навыки', 'ключевые навыки', "ko'nikmalar", 'malakalar'],
  languages: ['languages', 'language skills', 'языки', 'знание языков', 'tillar'],
  projects: ['projects', 'проекты', 'loyihalar'],
  achievements: ['achievements', 'awards', 'honou?rs', 'достижения', 'награды', 'yutuqlar'],
  research: ['research', 'publications', 'публикации', 'исследования', 'научная деятельность', 'ilmiy faoliyat'],
  activities: ['volunteering', 'leadership', 'extracurricular( activities)?', 'activities', 'leadership and volunteering', 'волонтерство', 'волонтёрство', 'общественная деятельность', "ko'ngillilik"],
}
const rx = (list) => new RegExp(`(?<![\\p{L}])(?:${list.join('|')})`, 'iu')
const ACTION = rx(['developed', 'led\\b', 'managed', 'organi[sz]ed', 'created', 'launched', 'designed', 'implemented', 'increased', 'reduced', 'improved', 'built', 'achieved', 'coordinated', 'analy[sz]ed', 'trained', 'mentored', 'won\\b', 'founded', 'conducted', 'automated', 'presented', 'published', 'collected', 'taught',
  'разработал', 'руководил', 'организовал', 'создал', 'запустил', 'внедрил', 'увеличил', 'сократил', 'улучшил', 'провел', 'провёл', 'подготовил', 'обучил', 'основал', 'опубликовал',
  'ishlab chiqdim', 'tashkil qildim', 'boshqardim'])
const WEAK = rx(['responsible for', 'worked on', 'helped', 'helping', 'assisted', 'duties included', 'participated in', 'was involved', 'отвечал', 'работал над', 'помогал', 'участвовал', 'занимал(ся|ась)'])
const RESEARCH = rx(['research', 'publication', 'published', 'conference', 'thesis', 'journal', 'исследова', 'публикац', 'конференц', 'диплом(ная|ной) работ', 'tadqiqot', 'maqola'])
const ACTIVITY = rx(['volunteer', 'leader', 'president', 'captain', 'founder', 'club', 'волонт', 'лидер', 'председател', 'староста', 'клуб', "ko'ngilli", 'sardor', 'klub'])
const AWARD = rx(['award', 'winner', 'prize', 'scholarship', 'olympiad', 'dean.?s list', 'грант', 'олимпиад', 'победител', 'при[зё]з[её]р', 'стипенди', "g'olib", 'stipendiya'])
const CLICHE = rx(['since (my )?childhood', 'hard-?working', 'dream(ed)? of', 'с детства', 'трудолюбив', 'мечтал', 'bolaligimdan', 'orzu qilardim'])
const MOTIVE = rx(['because', 'why', 'motivat', 'потому', 'почему', 'мотивир', 'sababi', 'chunki', 'nega'])
const FUTURE = rx(['after graduation', 'in the future', 'plan to', 'will', 'после (окончания|выпуска)', 'в будущем', 'планирую', 'bitirgandan keyin', 'kelajakda', 'rejalashtir'])
const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12, янв: 1, фев: 2, мар: 3, апр: 4, май: 5, мая: 5, июн: 6, июл: 7, авг: 8, сен: 9, окт: 10, ноя: 11, дек: 12 }
const MONTH_ALT = Object.keys(MONTHS).join('|')
const DATE = (p) => `(?:(?:(?<${p}m>${MONTH_ALT})[a-zа-яё.]*\\s*|(?<${p}n>\\d{1,2})[./])?(?<${p}y>(?:19|20)\\d\\d))`
const RANGE = new RegExp(`${DATE('s')}\\s*[-–—]+\\s*(?:${DATE('e')}|(?<now>present|now|current|по настоящее время|настоящее время|по н\\.?\\s?в\\.?|hozirgacha|hozir))`, 'giu')
const RANGE_T = new RegExp(RANGE.source, 'iu')
const YEAR = /\b(19[89]\d|20[0-4]\d)\b/g

export function detectLang(text) {
  const cyr = (text.match(/[а-яё]/gi) || []).length
  const lat = (text.match(/[a-z]/gi) || []).length
  if (cyr > lat) return 'ru'
  if (/\b(va|uchun|bilan|men|o'qish|yil)\b/i.test(text) && /[og]['ʻ’]/i.test(text)) return 'uz'
  return 'en'
}

function headingKey(line) {
  const clean = line.trim().replace(/[:\s]+$/, '').replace(/^[\W\d_]+/u, '').toLowerCase()
  if (!clean || clean.length > 45) return null
  for (const [key, variants] of Object.entries(SECTIONS)) {
    if (variants.some((v) => new RegExp(`^(?:${v})(\\s*(and|и|&|va)\\s*[\\p{L}\\s]+)?$`, 'iu').test(clean))) return key
  }
  return null
}

export function parseCv(text) {
  const sections = {}
  let cur = null
  for (const line of text.split('\n')) {
    const k = headingKey(line)
    if (k) { cur = k; sections[k] = sections[k] || []; continue }
    if (cur) sections[cur].push(line)
  }
  const sec = Object.fromEntries(Object.entries(sections).map(([k, v]) => [k, v.join('\n').trim()]))
  const lines = text.split('\n').map((l) => l.replace(/^[\s\-•●▪◦*–·]+/, '').trim()).filter((l) => l.length >= 25)
  const isQuant = (l) => /\d+\s*%|\$\s?\d|\b\d+\b/.test(l.replace(RANGE, '').replace(/\b\d{1,2}[./](19|20)?\d{2}\b/g, '').replace(YEAR, ''))
  const tests = []
  for (const m of text.matchAll(/ielts[^\d\n]{0,25}(\d(?:[.,]\d)?)/gi)) tests.push({ type: 'IELTS', score: m[1].replace(',', '.') })
  for (const m of text.matchAll(/toefl[^\d\n]{0,25}(\d{2,3})/gi)) tests.push({ type: 'TOEFL', score: m[1] })
  for (const m of text.matchAll(/duolingo[^\d\n]{0,25}(\d{2,3})/gi)) tests.push({ type: 'Duolingo', score: m[1] })

  let months = 0
  const today = new Date()
  for (const m of (sec.experience || '').matchAll(RANGE)) {
    const g = m.groups
    const sy = +g.sy
    const sm = MONTHS[(g.sm || '').slice(0, 3).toLowerCase()] || +(g.sn || 1)
    const ey = g.ey ? +g.ey : today.getFullYear()
    const em = g.ey ? MONTHS[(g.em || '').slice(0, 3).toLowerCase()] || +(g.en || 12) : today.getMonth() + 1
    const span = (ey - sy) * 12 + (em - sm) + 1
    if (span > 0) months += Math.min(span, 120)
  }
  const dob = text.match(/(date of birth|d\.o\.b\.?|born|дата рождения|tug['ʻ’]?ilgan sana)[:\s]*(?:(\d{1,2})[./-](\d{1,2})[./-])?((?:19|20)\d\d)/i)
  const age = dob ? today.getFullYear() - +dob[4] - (dob[3] && (+dob[3] > today.getMonth() + 1 || (+dob[3] === today.getMonth() + 1 && +dob[2] > today.getDate())) ? 1 : 0) : null

  return {
    sections: sec,
    found: Object.keys(sec),
    words: (text.match(/[\p{L}\d]+/gu) || []).length,
    contacts: {
      email: /[\w.+-]+@[\w-]+\.[\w.-]+/.test(text),
      phone: /\+?\d[\d\s().-]{7,}\d/.test(text),
      link: /linkedin|github/i.test(text),
    },
    tests,
    lines,
    quantified: lines.filter(isQuant),
    weak: lines.filter((l) => WEAK.test(l) && l.split(/\s+/).length >= 4),
    verbs: lines.filter((l) => ACTION.test(l)).length,
    dates: RANGE_T.test(text) || (text.match(YEAR) || []).length >= 2,
    gpa: /gpa|средний балл|o['ʻ’]rtacha ball/i.test(text),
    research: RESEARCH.test(text),
    activities: ACTIVITY.test(text),
    awards: AWARD.test(text),
    workMonths: sec.experience ? months : null,
    age: age && age > 10 && age < 80 ? age : null,
  }
}

const clamp = (v) => Math.max(0, Math.min(100, Math.round(v)))
const avg = (arr) => clamp(arr.reduce((a, [v, w]) => a + v * w, 0) / arr.reduce((a, [, w]) => a + w, 0))

const REWRITE = {
  en: [[/^.*?\b(responsible for)\s+/i, 'Managed '], [/^.*?\b(worked on)\s+/i, 'Developed '], [/^.*?\b(participated in)\s+/i, 'Contributed to '], [/^.*?\b(helped|helping|assisted)( to)?\s+/i, 'Supported ']],
  result: { en: ', resulting in [measurable result: %, number of people, time saved]', ru: ', что позволило [результат в цифрах: %, количество людей, сроки]', uz: ', natijada [raqamlardagi natija: %, odamlar soni, muddat]' },
}

function rewriteLine(line, lang) {
  let out = line.replace(/[.;]\s*$/, '')
  if (lang === 'en') {
    for (const [re, rep] of REWRITE.en) {
      if (re.test(out)) { out = out.replace(re, rep); break }
    }
  } else {
    out = out.replace(/^(.*?)(отвечал(а)? за|работал(а)? над|помогал(а)?|участвовал(а)? в|занимал(ся|ась))\s*/i, '[Глагол действия: организовал(а) / разработал(а)] ')
  }
  return out.charAt(0).toUpperCase() + out.slice(1) + REWRITE.result[lang]
}

const TPL = {
  contacts: { en: '[Email] | [Phone, e.g. +998 90 123 45 67] | [LinkedIn]', ru: '[E-mail] | [Телефон, например +998 90 123 45 67] | [LinkedIn]', uz: '[E-mail] | [Telefon, masalan +998 90 123 45 67] | [LinkedIn]' },
  summary: {
    en: (t) => `SUMMARY\n[2–3 sentences: who you are, your strongest result, and how ${t} fits your goal]`,
    ru: (t) => `О СЕБЕ\n[2–3 предложения: кто вы, главный результат и как программа ${t} связана с вашей целью]`,
    uz: (t) => `MEN HAQIMDA\n[2–3 gap: kimsiz, eng katta natijangiz va ${t} dasturi maqsadingiz bilan qanday bog'liq]`,
  },
  skills: { en: 'SKILLS\n[Tools and skills you really use, with level]', ru: 'НАВЫКИ\n[Инструменты и навыки, которыми вы реально владеете, с уровнем]', uz: "KO'NIKMALAR\n[Haqiqatan egallagan vositalar va ko'nikmalar, darajasi bilan]" },
  languages: {
    en: (c) => `LANGUAGES\nEnglish — ${c.type} ${c.score}${c.date ? ` (${c.date.slice(0, 4)})` : ''}`,
    ru: (c) => `ЯЗЫКИ\nАнглийский — ${c.type} ${c.score}${c.date ? ` (${c.date.slice(0, 4)})` : ''}`,
    uz: (c) => `TILLAR\nIngliz tili — ${c.type} ${c.score}${c.date ? ` (${c.date.slice(0, 4)})` : ''}`,
  },
  dates: { en: '[Add dates to each position, e.g. 09/2023 – 06/2024]', ru: '[Добавьте даты к каждой позиции, например 09/2023 – 06/2024]', uz: "[Har bir lavozimga sana qo'shing, masalan 09/2023 – 06/2024]" },
  programLine: {
    en: (t) => `I am applying to ${t} because [your main reason, linked to your experience].`,
    ru: (t) => `Я подаю заявку на программу ${t}, потому что [главная причина, связанная с вашим опытом].`,
    uz: (t) => `Men ${t} dasturiga ariza topshiryapman, chunki [tajribangiz bilan bog'liq asosiy sabab].`,
  },
  future: {
    en: 'After graduation, I plan to [concrete plan: role, organisation or project in your country] and use [skill from the programme] to [impact].',
    ru: 'После окончания я планирую [конкретный план: должность, организация или проект в вашей стране] и применить [навык из программы], чтобы [результат].',
    uz: "Bitirgandan keyin [aniq reja: lavozim, tashkilot yoki o'z mamlakatingizdagi loyiha] va [dasturdan olingan ko'nikma] orqali [natija]ga erishishni rejalashtiraman.",
  },
  cliche: { en: '[Replace with a concrete moment that started your interest: when, what happened, what you did]', ru: '[Замените конкретным эпизодом: когда, что произошло, что вы сделали]', uz: "[Aniq voqea bilan almashtiring: qachon, nima bo'ldi, siz nima qildingiz]" },
}

let sid = 0
const sug = (kind, find, replace, reason) => ({ id: `s${++sid}`, kind, find, replace, reason, state: 'pending' })

export function analyzeCv(text, program, profile) {
  const cv = parseCv(text)
  const lang = detectLang(text) === 'ru' ? 'ru' : detectLang(text) === 'uz' ? 'uz' : 'en'
  const s = cv.found
  const strengths = []
  const improvements = []
  const suggestions = []

  const structure = avg([[s.includes('education') ? 100 : 0, 2], [s.includes('experience') ? 100 : 0, 2], [s.includes('skills') ? 100 : 0, 1],
    [s.includes('languages') ? 100 : 0, 1], [s.includes('summary') ? 100 : 30, 1], [cv.contacts.email && cv.contacts.phone ? 100 : 20, 2], [cv.dates ? 100 : 20, 1]])
  const education = avg([[s.includes('education') ? 100 : 0, 3], [cv.gpa ? 100 : 40, 1], [cv.awards ? 100 : 50, 1]])
  const q = cv.quantified.length
  const achievements = clamp([15, 50, 65, 80][q] ?? 100)
  const experience = avg([[s.includes('experience') ? 100 : 20, 2], [Math.min(cv.verbs, 5) * 20, 2], [cv.workMonths ? Math.min(cv.workMonths * 8, 100) : 30, 1]])
  const activities = avg([[cv.activities ? 100 : 30, 2], [s.includes('projects') || s.includes('activities') ? 100 : 40, 1], [cv.research ? 100 : 50, 1]])
  const englishInProfile = (profile?.certs || []).find((c) => ['IELTS', 'TOEFL', 'Duolingo', 'CEFR'].includes(c.type))
  const languages = avg([[s.includes('languages') ? 100 : 20, 2], [cv.tests.length ? 100 : englishInProfile ? 30 : 60, 2]])
  const wantsResearch = program.type === 'research' || program.categories.includes('masters')
  const relevance = avg([[cv.research || !wantsResearch ? 100 : 40, 1], [cv.activities ? 100 : 50, 1], [cv.awards ? 100 : 50, 1],
    [text.toLowerCase().includes(program.title.toLowerCase().split(' ')[0]) ? 100 : 60, 1]])
  const clarity = avg([[cv.words >= 250 && cv.words <= 900 ? 100 : cv.words < 150 ? 20 : 60, 2], [Math.max(0, 100 - cv.weak.length * 25), 2]])
  const categories = [
    ['structure', structure], ['education', education], ['achievements', achievements], ['experience', experience],
    ['activities', activities], ['languages', languages], ['relevance', relevance], ['clarity', clarity],
  ].map(([key, score]) => ({ key, score }))
  const score = avg(categories.map((c) => [c.score, ['achievements', 'relevance', 'structure'].includes(c.key) ? 1.5 : 1]))

  if (q >= 3) strengths.push({ key: 'an.s.quantified', vars: { n: q } })
  if (cv.verbs >= 4) strengths.push({ key: 'an.s.verbs' })
  if (s.includes('education') && cv.gpa) strengths.push({ key: 'an.s.education' })
  if (cv.research) strengths.push({ key: 'an.s.research' })
  if (cv.activities) strengths.push({ key: 'an.s.activities' })
  if (cv.contacts.email && cv.contacts.phone) strengths.push({ key: 'an.s.contacts' })
  if (cv.tests.length) strengths.push({ key: 'an.s.languageCert' })

  const missing = ['education', 'experience', 'skills'].filter((k) => !s.includes(k))
  if (missing.length) improvements.push({ key: 'an.i.sections', vars: { list: missing }, severity: 'high' })
  if (!cv.contacts.email || !cv.contacts.phone) {
    improvements.push({ key: 'an.i.contacts', severity: 'high' })
    suggestions.push(sug('prepend', null, TPL.contacts[lang], 'an.r.contacts'))
  }
  if (!s.includes('summary')) suggestions.push(sug('prepend', null, TPL.summary[lang](program.title), 'an.r.summary'))
  if (q === 0) improvements.push({ key: 'an.i.noNumbers', severity: 'high' })
  else if (q < 3) improvements.push({ key: 'an.i.fewNumbers', vars: { n: q }, severity: 'medium' })
  if (cv.weak.length) improvements.push({ key: 'an.i.weak', vars: { n: cv.weak.length }, severity: 'medium' })
  for (const line of cv.weak.slice(0, 4)) suggestions.push(sug('replace', line, rewriteLine(line, lang), 'an.r.weak'))
  const plain = cv.lines.filter((l) => !cv.quantified.includes(l) && !cv.weak.includes(l) && ACTION.test(l)).slice(0, 3)
  for (const line of plain) suggestions.push(sug('replace', line, line.replace(/[.;]\s*$/, '') + REWRITE.result[lang], 'an.r.numbers'))
  if (!s.includes('skills')) suggestions.push(sug('append', null, TPL.skills[lang], 'an.r.skills'))
  if (englishInProfile && !cv.tests.length) {
    improvements.push({ key: 'an.i.certNotInCv', vars: { type: englishInProfile.type, score: englishInProfile.score }, severity: 'medium' })
    suggestions.push(sug('append', null, TPL.languages[lang](englishInProfile), 'an.r.languages'))
  }
  if (!cv.dates) {
    improvements.push({ key: 'an.i.dates', severity: 'medium' })
    suggestions.push(sug('append', null, TPL.dates[lang], 'an.r.dates'))
  }
  if (cv.words < 250) improvements.push({ key: 'an.i.short', vars: { n: cv.words }, severity: cv.words < 150 ? 'high' : 'medium' })
  if (cv.words > 1100) improvements.push({ key: 'an.i.long', vars: { n: cv.words }, severity: 'medium' })
  if (wantsResearch && !cv.research) improvements.push({ key: 'an.i.research', severity: program.type === 'research' ? 'high' : 'low' })
  if (!cv.activities) improvements.push({ key: 'an.i.activities', severity: 'low' })

  return {
    docType: 'cv', lang, score, categories, strengths, improvements, suggestions,
    facts: { workMonths: cv.workMonths, age: cv.age, research: cv.research, englishTests: cv.tests, words: cv.words },
  }
}

export function analyzeLetter(text, program, docType) {
  const lang = detectLang(text) === 'ru' ? 'ru' : detectLang(text) === 'uz' ? 'uz' : 'en'
  const words = (text.match(/[\p{L}\d]+/gu) || []).length
  const paragraphs = text.split(/\n\s*\n|\n(?=\s{0,3}\S)/).map((p) => p.trim()).filter((p) => p.split(/\s+/).length > 12)
  const sentences = text.split(/(?<=[.!?])\s+/).filter(Boolean)
  const longSent = sentences.filter((x) => x.split(/\s+/).length > 35)
  const mentionsProgram = new RegExp(program.title.split(/[\s:(]/)[0], 'i').test(text) || /programme|program|программ|dastur/i.test(text)
  const motive = MOTIVE.test(text)
  const future = FUTURE.test(text)
  const experienceLink = /\d/.test(text) && /(experience|project|intern|опыт|проект|стажир|tajriba|loyiha)/i.test(text)
  const cliches = sentences.filter((x) => CLICHE.test(x))
  const [lo, hi] = docType === 'essay' ? [250, 700] : [400, 900]

  const categories = [
    ['fit', mentionsProgram ? 100 : 35], ['motivation', motive ? 90 : 40], ['experienceLink', experienceLink ? 95 : 40],
    ['logic', paragraphs.length >= 4 ? 95 : paragraphs.length >= 3 ? 70 : 40], ['structure', words >= lo && words <= hi ? 100 : words < lo ? 45 : 70],
    ['style', Math.max(20, 100 - cliches.length * 25 - longSent.length * 15)],
  ].map(([key, score]) => ({ key, score: clamp(score) }))
  const score = avg(categories.map((c) => [c.score, 1]))

  const strengths = []
  const improvements = []
  const suggestions = []
  if (mentionsProgram) strengths.push({ key: 'an.s.fit' })
  if (experienceLink) strengths.push({ key: 'an.s.experienceLink' })
  if (future) strengths.push({ key: 'an.s.future' })
  if (paragraphs.length >= 4) strengths.push({ key: 'an.s.structure' })
  if (!mentionsProgram) {
    improvements.push({ key: 'an.i.fit', severity: 'high' })
    suggestions.push(sug('prepend', null, TPL.programLine[lang](program.title), 'an.r.fit'))
  }
  if (!experienceLink) improvements.push({ key: 'an.i.experienceLink', severity: 'high' })
  if (!future) {
    improvements.push({ key: 'an.i.future', severity: 'medium' })
    suggestions.push(sug('append', null, TPL.future[lang], 'an.r.future'))
  }
  for (const c of cliches.slice(0, 2)) {
    improvements.push({ key: 'an.i.cliche', vars: { text: c.slice(0, 80) }, severity: 'medium' })
    suggestions.push(sug('replace', c.trim(), TPL.cliche[lang], 'an.r.cliche'))
  }
  if (words < lo) improvements.push({ key: 'an.i.letterShort', vars: { n: words, min: lo }, severity: 'medium' })
  if (words > hi) improvements.push({ key: 'an.i.letterLong', vars: { n: words, max: hi }, severity: 'medium' })
  if (longSent.length) improvements.push({ key: 'an.i.longSentences', vars: { n: longSent.length }, severity: 'low' })
  if (paragraphs.length < 4) improvements.push({ key: 'an.i.paragraphs', vars: { n: paragraphs.length }, severity: 'medium' })
  return { docType, lang, score, categories, strengths, improvements, suggestions, facts: { words } }
}

export function analyzeDocument(text, docType, program, profile) {
  return docType === 'cv' ? analyzeCv(text, program, profile) : analyzeLetter(text, program, docType)
}

export function applySuggestion(text, s) {
  if (s.kind === 'prepend') return `${s.replace}\n\n${text}`
  if (s.kind === 'append') return `${text.trimEnd()}\n\n${s.replace}`
  if (s.find && text.includes(s.find)) return text.replace(s.find, s.replace)
  return text
}
