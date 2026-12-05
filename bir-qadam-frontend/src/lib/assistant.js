// Контекстный AI Assistant (офлайн-правила). Отвечает только на основе данных программы, профиля и заявки.
// Если данных нет — прямо говорит об этом. Чтобы подключить LLM, замените reply() вызовом API с тем же контекстом.
import { formatDate } from './date.js'
import { evaluate, factsFor } from './score.js'

const W = {
  ru: {
    reqTitle: (t) => `Требования ${t} по официальному источнику:`,
    meets: 'выполнено', fails: 'не выполнено', unknown: 'не проверено',
    noDeadline: 'Дедлайн в официальном источнике не указан — вакансии и сроки публикуются отдельно.',
    deadline: (d, n, approx) => `Дедлайн: ${d}${approx ? ' (ожидаемый, уточните на официальном сайте)' : ''}. Осталось дней: ${n}.`,
    langRec: (l, note) => `Рекомендую язык документов: ${l}. Основание: ${note} Язык можно выбрать другой для каждого документа.`,
    langUnknown: 'Официальный источник не указывает язык документов — проверить требование не удалось. Выберите язык самостоятельно.',
    docsMissing: (l) => `Осталось подготовить: ${l}.`,
    docsReady: 'Все обязательные документы отмечены как готовые. Переходите к финальной проверке.',
    score: (s) => (s == null ? 'Процент не показываю: проверено меньше половины требований. Загрузите CV или уточните данные профиля.' : `Application Score ${s}% — это доля выполненных опубликованных требований. Это не вероятность поступления.`),
    cv: (top) => (top ? `По последнему анализу CV главное: ${top}. Откройте «Подготовка документов» → CV → «Загрузить и улучшить».` : 'CV ещё не анализировалось. Откройте «Подготовка документов» → CV и загрузите файл PDF или DOCX до 5 МБ.'),
    letter: 'Структура мотивационного письма: зачем вам программа → академическая база → опыт с результатами → почему эта программа и страна → планы после выпуска. Я не придумываю факты — опирайтесь на свой реальный опыт.',
    reference: 'Рекомендательное письмо пишет сам рекомендатель — я не создаю его от его имени. Попросите преподавателя за 3–4 недели, передайте ему CV и описание программы, затем отметьте письмо как полученное.',
    next: (s) => `Следующий шаг: ${s}.`,
    fallback: 'Я могу подсказать по требованиям, дедлайну, документам, языку документов, Application Score и следующему шагу. О чём рассказать?',
  },
  uz: {
    reqTitle: (t) => `${t} talablari rasmiy manba bo'yicha:`,
    meets: 'bajarilgan', fails: 'bajarilmagan', unknown: 'tekshirilmagan',
    noDeadline: "Rasmiy manbada muddat ko'rsatilmagan — vakansiyalar va muddatlar alohida e'lon qilinadi.",
    deadline: (d, n, approx) => `Muddat: ${d}${approx ? " (taxminiy, rasmiy saytda aniqlang)" : ''}. Qolgan kunlar: ${n}.`,
    langRec: (l, note) => `Hujjatlar tili sifatida ${l} tavsiya etiladi. Asos: ${note} Har bir hujjat uchun boshqa tilni tanlash mumkin.`,
    langUnknown: "Rasmiy manba hujjatlar tilini ko'rsatmaydi — talabni tekshirib bo'lmadi. Tilni o'zingiz tanlang.",
    docsMissing: (l) => `Tayyorlash kerak: ${l}.`,
    docsReady: "Barcha majburiy hujjatlar tayyor deb belgilangan. Yakuniy tekshiruvga o'ting.",
    score: (s) => (s == null ? "Foizni ko'rsatmayman: talablarning yarmidan kami tekshirildi. CV yuklang yoki profil ma'lumotlarini aniqlang." : `Application Score ${s}% — e'lon qilingan talablarning bajarilgan ulushi. Bu qabul qilinish ehtimoli emas.`),
    cv: (top) => (top ? `CV ning oxirgi tahlili bo'yicha asosiysi: ${top}. «Hujjatlarni tayyorlash» → CV → «Yuklash va yaxshilash» ni oching.` : "CV hali tahlil qilinmagan. «Hujjatlarni tayyorlash» → CV ni oching va 5 MB gacha PDF yoki DOCX faylini yuklang."),
    letter: "Motivatsion xat tuzilishi: dastur sizga nima uchun kerak → akademik tayyorgarlik → natijali tajriba → nima uchun aynan shu dastur va mamlakat → bitirgandan keyingi rejalar. Men faktlarni o'ylab topmayman — haqiqiy tajribangizga tayaning.",
    reference: "Tavsiya xatini tavsiya beruvchining o'zi yozadi — men uni uning nomidan yaratmayman. O'qituvchidan 3–4 hafta oldin so'rang, unga CV va dastur tavsifini bering, keyin xatni olingan deb belgilang.",
    next: (s) => `Keyingi qadam: ${s}.`,
    fallback: "Talablar, muddat, hujjatlar, hujjatlar tili, Application Score va keyingi qadam bo'yicha yordam bera olaman. Nima haqida gapirib beray?",
  },
}

const has = (m, words) => words.some((w) => m.includes(w))

export function reply(message, { lang, program, user, app, t, L, docLabel, langLabel, nextStepLabel }) {
  const w = W[lang] || W.ru
  const m = message.toLowerCase()
  const ev = evaluate(program, user.profile, factsFor(user, program.id))
  if (has(m, ['требован', 'talab', 'require', 'подхож', 'mos'])) {
    const lines = ev.items.map((i) => `• ${t(`req.${i.kind}`, { ...i.vars, allowed: (i.vars.allowed || []).map((y) => t(`year.${y}`)).join(', ') })} — ${w[i.status]}`)
    return `${w.reqTitle(program.title)}\n${lines.join('\n')}`
  }
  if (has(m, ['дедлайн', 'срок', 'muddat', 'deadline', 'когда'])) {
    if (!program.deadline.date) return w.noDeadline
    const days = Math.ceil((new Date(program.deadline.date) - new Date()) / 864e5)
    return w.deadline(formatDate(lang, program.deadline.date), days, program.deadline.approx)
  }
  if (has(m, ['язык', 'til', 'language'])) {
    return program.docLanguage ? w.langRec(program.docLanguage.langs.map(langLabel).join(' / '), L(program.docLanguage.note)) : w.langUnknown
  }
  if (has(m, ['рекоменд', 'tavsiya', 'reference'])) return w.reference
  if (has(m, ['score', 'балл', 'оценк', 'процент', 'ball', 'foiz'])) return w.score(ev.score)
  if (has(m, ['cv', 'резюме', 'rezyume'])) {
    const last = Object.values(user.checks || {}).flat()[0] || null
    const top = last?.analysis?.improvements?.[0]
    return w.cv(top ? t(top.key, top.vars) : null)
  }
  if (has(m, ['мотивац', 'письм', 'эссе', 'motivats', 'xat', 'esse', 'essay'])) return w.letter
  if (has(m, ['документ', 'hujjat', 'document', 'checklist', 'чек'])) {
    const missing = program.documents.filter((d) => !['ready', 'uploaded', 'received'].includes(app?.docs?.[d.key]?.status))
    return missing.length ? w.docsMissing(missing.map((d) => docLabel(d)).join(', ')) : w.docsReady
  }
  if (has(m, ['дальше', 'след', 'keyingi', 'next', 'что делать', 'nima qilish'])) return w.next(nextStepLabel)
  return w.fallback
}
