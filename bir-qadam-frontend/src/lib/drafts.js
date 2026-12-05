// Create with AI: вопросы AI-интервью и сборка первого черновика.
// Черновик собирается только из ответов студента и его профиля — недостающее помечается [в скобках].

export const DRAFT_LANGS = ['en', 'ru', 'uz']

export const QUESTIONS = {
  cv: [
    { id: 'education', required: true }, { id: 'experience' }, { id: 'projects' },
    { id: 'achievements' }, { id: 'skills', required: true }, { id: 'activities' },
  ],
  motivation: [
    { id: 'why', required: true }, { id: 'background', required: true }, { id: 'experience' },
    { id: 'whyCountry' }, { id: 'goals', required: true },
  ],
  sop: [
    { id: 'why', required: true }, { id: 'background', required: true }, { id: 'experience' },
    { id: 'goals', required: true },
  ],
  essay: [
    { id: 'story', required: true }, { id: 'action', required: true }, { id: 'result', required: true }, { id: 'lesson' },
  ],
}

const H = {
  en: { summary: 'SUMMARY', education: 'EDUCATION', experience: 'EXPERIENCE', projects: 'PROJECTS', achievements: 'ACHIEVEMENTS', skills: 'SKILLS', languages: 'LANGUAGES', activities: 'LEADERSHIP AND VOLUNTEERING' },
  ru: { summary: 'О СЕБЕ', education: 'ОБРАЗОВАНИЕ', experience: 'ОПЫТ РАБОТЫ', projects: 'ПРОЕКТЫ', achievements: 'ДОСТИЖЕНИЯ', skills: 'НАВЫКИ', languages: 'ЯЗЫКИ', activities: 'ЛИДЕРСТВО И ВОЛОНТЁРСТВО' },
  uz: { summary: 'MEN HAQIMDA', education: "TA'LIM", experience: 'ISH TAJRIBASI', projects: 'LOYIHALAR', achievements: 'YUTUQLAR', skills: "KO'NIKMALAR", languages: 'TILLAR', activities: "YETAKCHILIK VA KO'NGILLILIK" },
}
const PH = {
  en: { email: '[Email]', phone: '[Phone]', summary: '[2–3 sentences: who you are, your strongest result and your goal]', missing: '[add details]' },
  ru: { email: '[E-mail]', phone: '[Телефон]', summary: '[2–3 предложения: кто вы, главный результат и ваша цель]', missing: '[добавьте подробности]' },
  uz: { email: '[E-mail]', phone: '[Telefon]', summary: "[2–3 gap: kimsiz, eng katta natijangiz va maqsadingiz]", missing: "[tafsilot qo'shing]" },
}
const v = (a, lang) => (a && a.trim() ? a.trim() : PH[lang].missing)

function cvDraft(ans, profile, program, lang, contact) {
  const h = H[lang]
  const name = profile?.fullName || '[Full name]'
  const email = contact?.includes('@') ? contact : PH[lang].email
  const phone = contact && !contact.includes('@') ? contact : PH[lang].phone
  const langs = (profile?.certs || []).map((c) => `${c.type} ${c.score}${c.date ? ` (${c.date.slice(0, 4)})` : ''}`).join('; ')
  const block = (title, text) => (text && text.trim() ? `\n${title}\n${text.trim()}\n` : '')
  return [
    name.toUpperCase(),
    `${profile?.country || ''} | ${email} | ${phone}`,
    `\n${h.summary}\n${PH[lang].summary}\n`,
    `${h.education}\n${v(ans.education, lang)}${profile?.gpa ? `\nGPA ${profile.gpa}/${profile.scale}` : ''}\n`,
    block(h.experience, ans.experience),
    block(h.projects, ans.projects),
    block(h.achievements, ans.achievements),
    block(h.activities, ans.activities),
    `${h.skills}\n${v(ans.skills, lang)}\n`,
    langs ? `${h.languages}\n${langs}` : '',
  ].filter(Boolean).join('\n').replace(/\n{3,}/g, '\n\n').trim()
}

const L = {
  en: {
    greet: 'Dear Members of the Selection Committee,',
    open: (t, why) => `I am applying to ${t}. ${why}`,
    back: (b) => `My academic background has prepared me for this step. ${b}`,
    exp: (e) => `Beyond my studies, I have gained practical experience: ${e}`,
    country: (c) => `Why this programme and country: ${c}`,
    goals: (g) => `My plans after graduation: ${g}`,
    close: 'Thank you for considering my application.',
    sign: 'Sincerely,',
  },
  ru: {
    greet: 'Уважаемая приёмная комиссия!',
    open: (t, why) => `Я подаю заявку на программу ${t}. ${why}`,
    back: (b) => `Моя академическая подготовка позволяет мне сделать этот шаг. ${b}`,
    exp: (e) => `Помимо учёбы, у меня есть практический опыт: ${e}`,
    country: (c) => `Почему эта программа и страна: ${c}`,
    goals: (g) => `Мои планы после окончания обучения: ${g}`,
    close: 'Благодарю за рассмотрение моей заявки.',
    sign: 'С уважением,',
  },
  uz: {
    greet: "Hurmatli qabul komissiyasi a'zolari!",
    open: (t, why) => `Men ${t} dasturiga ariza topshiryapman. ${why}`,
    back: (b) => `Akademik tayyorgarligim meni bu qadamga tayyorladi. ${b}`,
    exp: (e) => `O'qishdan tashqari amaliy tajribaga egaman: ${e}`,
    country: (c) => `Bu dastur va mamlakatni tanlaganimning sababi: ${c}`,
    goals: (g) => `Bitirgandan keyingi rejalarim: ${g}`,
    close: "Arizamni ko'rib chiqqaningiz uchun rahmat.",
    sign: 'Hurmat bilan,',
  },
}

function letterDraft(ans, profile, program, lang) {
  const l = L[lang]
  const parts = [
    l.greet,
    l.open(program.title, v(ans.why, lang)),
    l.back(v(ans.background, lang)),
    ans.experience?.trim() ? l.exp(ans.experience.trim()) : '',
    ans.whyCountry?.trim() ? l.country(ans.whyCountry.trim()) : '',
    l.goals(v(ans.goals, lang)),
    l.close,
    `${l.sign}\n${profile?.fullName || '[Full name]'}`,
  ]
  return parts.filter(Boolean).join('\n\n')
}

function essayDraft(ans, profile, program, lang) {
  return [v(ans.story, lang), v(ans.action, lang), v(ans.result, lang), ans.lesson?.trim() || ''].filter(Boolean).join('\n\n')
}

export function generateDraft(docType, answers, profile, program, lang, contact) {
  if (docType === 'cv') return cvDraft(answers, profile, program, lang, contact)
  if (docType === 'essay') return essayDraft(answers, profile, program, lang)
  return letterDraft(answers, profile, program, lang)
}

// Ответ на дополнительный запрос вуза и вежливый отказ от предложения (Pro)
export function responseLetter(kind, { program, profile, request, lang }) {
  const name = profile?.fullName || '[Full name]'
  const T = {
    extra: {
      en: `Dear Admissions Office,\n\nThank you for your message regarding my application to ${program.title}. ${request ? `In response to your request ("${request.slice(0, 160)}"), ` : ''}please find attached [list the documents or information you are sending].\n\n[Answer each point of the request briefly and factually.]\n\nPlease let me know if anything else is needed.\n\nKind regards,\n${name}`,
      ru: `Уважаемая приёмная комиссия!\n\nБлагодарю за письмо по моей заявке на программу ${program.title}. ${request ? `В ответ на ваш запрос («${request.slice(0, 160)}») ` : ''}направляю [перечислите документы или информацию].\n\n[Кратко и по фактам ответьте на каждый пункт запроса.]\n\nЕсли понадобится что-то ещё, пожалуйста, сообщите.\n\nС уважением,\n${name}`,
      uz: `Hurmatli qabul bo'limi!\n\n${program.title} dasturiga arizam bo'yicha xatingiz uchun rahmat. ${request ? `So'rovingizga («${request.slice(0, 160)}») javoban ` : ''}[yuborilayotgan hujjatlar yoki ma'lumotlarni sanab o'ting] ilova qilaman.\n\n[So'rovning har bir bandiga qisqa va aniq javob bering.]\n\nYana biror narsa kerak bo'lsa, xabar bering.\n\nHurmat bilan,\n${name}`,
    },
    decline: {
      en: `Dear Admissions Office,\n\nThank you very much for offering me a place in ${program.title}. After careful consideration, I have decided to decline the offer [optional: brief reason, e.g. I have accepted another programme].\n\nI am grateful for your time and the opportunity, and I hope our paths cross again.\n\nKind regards,\n${name}`,
      ru: `Уважаемая приёмная комиссия!\n\nБлагодарю вас за предложение места в программе ${program.title}. Хорошо всё обдумав, я решил(а) отказаться от предложения [по желанию: короткая причина, например, я принял(а) предложение другой программы].\n\nСпасибо за ваше время и предоставленную возможность.\n\nС уважением,\n${name}`,
      uz: `Hurmatli qabul bo'limi!\n\n${program.title} dasturida o'rin taklif qilganingiz uchun katta rahmat. Yaxshilab o'ylab, taklifdan voz kechishga qaror qildim [ixtiyoriy: qisqa sabab, masalan, boshqa dastur taklifini qabul qildim].\n\nVaqtingiz va imkoniyat uchun minnatdorman.\n\nHurmat bilan,\n${name}`,
    },
  }
  return T[kind][lang] || T[kind].en
}

// Разбор ответов пробного интервью: длина, конкретика, структура STAR, связь с программой
export function interviewFeedback(answer, program, lang) {
  const words = (answer.match(/[\p{L}\d]+/gu) || []).length
  const hasNumbers = /\d/.test(answer)
  const star = /(when|situation|task|result|когда|ситуац|задач|результат|qachon|vaziyat|vazifa|natija)/i.test(answer)
  const mentions = new RegExp(program.title.split(/[\s:(]/)[0], 'i').test(answer) || /program|программ|dastur/i.test(answer)
  const notes = []
  if (words < 40) notes.push('short')
  if (words > 220) notes.push('long')
  if (!hasNumbers) notes.push('numbers')
  if (!star) notes.push('star')
  if (!mentions) notes.push('program')
  const score = Math.max(20, 100 - notes.length * 16)
  return { score, notes, words }
}
