/**
 * Carga en Atril el contenido que hoy tiene el sitio (../src/i18n/es.json), ya publicado,
 * para que Caro no parta con el panel vacío. Se usa una sola vez.
 *
 *   pnpm importar            → base local
 *   pnpm importar --remote   → producción
 *
 * Si la base ya tiene contenido no hace nada (para no pisar lo que Caro editó).
 */
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import config from '../atril.config.ts'
import type { Collection } from '../src/shared/config.ts'
import { normalize, slugify } from '../src/shared/validate.ts'

const { values } = parseArgs({ options: { remote: { type: 'boolean', default: false } } })
const where = values.remote ? '--remote' : '--local'

const site = JSON.parse(readFileSync(new URL('../../src/i18n/es.json', import.meta.url), 'utf8'))

const d1 = (args: string[]) =>
  execFileSync('npx', ['wrangler', 'd1', 'execute', 'DB', where, ...args], { encoding: 'utf8' })

const count = JSON.parse(d1(['--json', '--command', 'SELECT COUNT(*) AS n FROM entries']))[0].results[0].n
if (count > 0) {
  console.log(`La base ya tiene ${count} entradas: no se importa nada.`)
  process.exit(0)
}

const lines = (list: string[]) => list.join('\n')
const image = (url: string | null, alt = '') =>
  url ? { url, key: '', alt, width: null, height: null } : null

/** Lo que va en cada sección del panel, sacado de es.json. */
const singles: Record<string, unknown> = {
  portada: {
    etiqueta: site.hero.badge,
    titulo: lines(site.hero.titleLines),
    bajada: site.hero.lead,
    nota: site.hero.handNote,
    cinta: lines(site.marquee),
  },
  proceso: {
    titulo: site.process.title,
    pasos: site.process.steps.map((s: { title: string; text: string }) => ({ titulo: s.title, texto: s.text })),
  },
  sobre_mi: {
    titulo: lines(site.about.titleLines),
    texto: site.about.paragraphs.join('\n\n'),
    foto: image(site.about.photo.src, site.about.photo.alt),
    datos: site.about.facts.map((f: { label: string; value: string; italic?: boolean }) => ({
      etiqueta: f.label,
      valor: f.value,
      cursiva: Boolean(f.italic),
    })),
  },
  contacto: {
    whatsapp: site.contact.whatsapp,
    mensaje: site.contact.whatsappMessage,
    correo: site.contact.email,
    instagram: site.contact.instagramUser,
    comunas: site.contact.areas,
    titulo: lines(site.contactSection.titleLines),
    bajada: site.contactSection.lead,
  },
  datos_sitio: { titulo: site.meta.title, descripcion: site.meta.description },
}

const lists: Record<string, unknown[]> = {
  servicios: site.services.items.map((s: Record<string, string>) => ({
    titulo: s.title,
    texto: s.text,
    precio: s.price,
    nota: s.note ?? '',
    icono: s.icon,
  })),
  trabajos: site.works.items.map((w: Record<string, string | null>) => ({
    titulo: w.title,
    categoria: w.category,
    comuna: w.location,
    antes: image(w.before),
    despues: image(w.after),
  })),
}

const q = (s: string) => `'${s.replaceAll("'", "''")}'`
const now = new Date().toISOString()
const collections: Record<string, Collection> = config.collections
const sql: string[] = []

function insert(name: string, slug: string, position: number, input: unknown) {
  const data = JSON.stringify(normalize(collections[name].fields, input, (html) => html))
  sql.push(
    `INSERT INTO entries (id, collection, slug, position, draft, published, published_at, first_published_at, updated_at)
     VALUES (${q(crypto.randomUUID())}, ${q(name)}, ${q(slug)}, ${position}, ${q(data)}, ${q(data)}, ${q(now)}, ${q(now)}, ${q(now)});`,
  )
}

for (const [name, data] of Object.entries(singles)) insert(name, '_', 0, data)
for (const [name, items] of Object.entries(lists)) {
  const used = new Set<string>()
  items.forEach((item, i) => {
    const base = slugify(String((item as { titulo: string }).titulo)) || name
    let slug = base
    for (let n = 2; used.has(slug); n++) slug = `${base}-${n}`
    used.add(slug)
    insert(name, slug, i + 1, item)
  })
}

const file = join(mkdtempSync(join(tmpdir(), 'atril-')), 'importar.sql')
writeFileSync(file, sql.join('\n'))
d1(['--file', file])
console.log(`✔ ${sql.length} entradas importadas y publicadas (${values.remote ? 'producción' : 'local'}).`)
