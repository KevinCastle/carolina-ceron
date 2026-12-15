/**
 * El contenido que el sitio tenía en ../src/i18n/es.json, para cargarlo en una base vacía
 * (`pnpm seed`, o `pnpm seed --remote` en producción). Si la base ya tiene contenido, no hace nada.
 */
import site from '../src/i18n/es.json' with { type: 'json' }

const lines = (list: string[]) => list.join('\n')
const image = (url: string | null, alt = '') => (url ? { url, key: '', alt, width: null, height: null } : null)

export default {
  portada: {
    etiqueta: site.hero.badge,
    titulo: lines(site.hero.titleLines),
    bajada: site.hero.lead,
    bajada_movil: site.hero.leadMobile ?? '',
    nota: site.hero.handNote,
    cinta: lines(site.marquee),
  },
  proceso: {
    titulo: site.process.title,
    pasos: site.process.steps.map((s) => ({ titulo: s.title, texto: s.text })),
  },
  sobre_mi: {
    titulo: lines(site.about.titleLines),
    texto: site.about.paragraphs.join('\n\n'),
    foto: image(site.about.photo.src, site.about.photo.alt),
    datos: site.about.facts.map((f) => ({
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
  servicios: site.services.items.map((s) => ({
    titulo: s.title,
    texto: s.text,
    texto_movil: s.textMobile ?? '',
    precio: s.price,
    nota: s.note ?? '',
    icono: s.icon,
  })),
  trabajos: site.works.items.map((w) => ({
    titulo: w.title,
    categoria: w.category,
    comuna: w.location,
    antes: image(w.before),
    despues: image(w.after),
  })),
}
