// Проверка и чтение файлов в браузере: PDF (pdf.js) и DOCX (mammoth). Библиотеки грузятся только при первой загрузке файла.
export const MAX_MB = 5
const OK_EXT = /\.(pdf|docx)$/i

export function validateFile(file) {
  if (!file) return 'file.none'
  if (!OK_EXT.test(file.name)) return 'file.format'
  if (file.size > MAX_MB * 1024 * 1024) return 'file.size'
  if (file.size === 0) return 'file.empty'
  return null
}

export async function extractText(file) {
  const buf = await file.arrayBuffer()
  let text = ''
  if (/\.docx$/i.test(file.name)) {
    const mammoth = await import('mammoth/mammoth.browser.js')
    const res = await (mammoth.default || mammoth).extractRawText({ arrayBuffer: buf })
    text = res.value
  } else {
    const pdfjs = await import('pdfjs-dist')
    const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url')
    pdfjs.GlobalWorkerOptions.workerSrc = worker.default
    const pdf = await pdfjs.getDocument({ data: new Uint8Array(buf) }).promise
    const pages = []
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i)
      const content = await page.getTextContent()
      let line = ''
      let lastY = null
      const out = []
      for (const item of content.items) {
        const y = item.transform?.[5]
        if (lastY !== null && Math.abs(y - lastY) > 2) { out.push(line); line = '' }
        line += item.str
        lastY = y
        if (item.hasEOL) { out.push(line); line = ''; lastY = null }
      }
      out.push(line)
      pages.push(out.join('\n'))
    }
    text = pages.join('\n')
  }
  text = text.replace(/ /g, ' ').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim()
  if (text.length < 60) throw new Error(/\.pdf$/i.test(file.name) ? 'file.scan' : 'file.tooLittle')
  return text
}

export function download(name, content, type = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

// Word открывает HTML-файл с расширением .doc — простой экспорт без лишних библиотек
export function downloadDoc(name, title, text) {
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')
  const body = text.split('\n').map((l) => (l.trim() ? `<p>${esc(l)}</p>` : '<p>&nbsp;</p>')).join('')
  const html = `<html><head><meta charset="utf-8"><title>${esc(title)}</title></head><body style="font-family:Calibri,Arial;font-size:11pt">${body}</body></html>`
  download(name, html, 'application/msword')
}
