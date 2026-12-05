// Скачивает фото программ в public/img, чтобы приложение работало и без доступа к images.unsplash.com.
// Запуск: npm run fetch-images   (нужен Node 18+ и интернет)
import { mkdirSync, writeFileSync, existsSync } from 'node:fs'
import { PROGRAMS } from '../src/data/programs.js'

const HERO = 'https://images.unsplash.com/photo-1664720301018-5a6154b25e84'
const dir = new URL('../public/img/', import.meta.url)
mkdirSync(dir, { recursive: true })

const jobs = [['hero', HERO, 1600], ...PROGRAMS.map((p) => [p.id, p.image, 900])]
let ok = 0
for (const [name, base, w] of jobs) {
  const file = new URL(`${name}.jpg`, dir)
  if (existsSync(file)) { ok++; continue }
  try {
    const res = await fetch(`${base}?w=${w}&q=75&auto=format&fit=crop&fm=jpg`)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    writeFileSync(file, Buffer.from(await res.arrayBuffer()))
    ok++
    console.log('✓', name)
  } catch (e) {
    console.warn('✗', name, e.message)
  }
}
console.log(`Готово: ${ok} из ${jobs.length}. Фото без копии покажутся цветной заглушкой.`)
