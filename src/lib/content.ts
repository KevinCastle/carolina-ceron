import es from '../i18n/es.json';
import type { ServiceIcon, ServiceVariant, SiteContent } from './types';

const locales = { es: es as SiteContent } satisfies Record<string, SiteContent>;

export type Locale = keyof typeof locales;

/**
 * Contenido del sitio.
 *
 * Con ATRIL_URL definido (por ejemplo https://cms.carolinaceron.cl), lo que Caro edita en el
 * panel se lee de Atril y se monta sobre es.json, que sigue aportando los textos de la interfaz
 * (menú, "desliza →", "Antes / Después"…). Sin ATRIL_URL se usa es.json tal cual, útil para
 * trabajar en el diseño sin el CMS.
 *
 * Si Atril no responde, el build falla a propósito: así queda en línea la última versión buena
 * en vez de publicar contenido viejo sin que nadie se entere.
 */
export async function getContent(locale: Locale = 'es'): Promise<SiteContent> {
  const base = locales[locale];
  const url = import.meta.env.ATRIL_URL;
  const content = url ? withAtril(base, await fetchAtril(url)) : base;
  return numberSections(import.meta.env.MOSTRAR_PENDIENTES === '1' ? content : hidePending(content));
}

/**
 * Las secciones se numeran como fichas (N° 01 — Servicios…) según las que se muestran: si
 * Trabajos no aparece, Sobre mí pasa a ser la N° 03 y no queda un salto en la numeración.
 */
function numberSections(content: SiteContent): SiteContent {
  const showWorks = content.works.items.length > 0;
  type Section = 'services' | 'process' | 'works' | 'about' | 'contactSection';
  const order: Section[] = ['services', 'process', ...(showWorks ? (['works'] as const) : []), 'about', 'contactSection'];
  const renumber = (eyebrow: string, n: number) => eyebrow.replace(/^N° \d+/, `N° ${String(n).padStart(2, '0')}`);
  const next = { ...content };
  order.forEach((key, i) => {
    (next as Record<string, unknown>)[key] = { ...content[key], eyebrow: renumber(content[key].eyebrow, i + 1) };
  });
  return next;
}

// ---------------------------------------------------------------------------
// Pendientes
// ---------------------------------------------------------------------------

/** Un dato por completar se escribe entre corchetes: "[Comuna]", "Desde $[PRECIO]". */
export const isPending = (text: string | null | undefined) => !text || /\[[^\]]*\]/.test(text);

/**
 * En el sitio publicado no se muestran datos por completar: un precio pendiente se cambia por
 * "Cotiza por WhatsApp", una comuna o un dato pendiente desaparece, y de los trabajos solo quedan
 * los que tienen foto de antes y de después (si no queda ninguno, la sección no aparece).
 * En el panel y en el diseño siguen visibles. Para verlos en local: MOSTRAR_PENDIENTES=1.
 */
function hidePending(content: SiteContent): SiteContent {
  const keep = <T>(list: T[], value: (item: T) => string) => list.filter((item) => !isPending(value(item)));
  return {
    ...content,
    contact: {
      ...content.contact,
      email: isPending(content.contact.email) ? '' : content.contact.email,
      areas: isPending(content.contact.areas) ? '' : content.contact.areas,
    },
    hero: { ...content.hero, card: { ...content.hero.card, rows: keep(content.hero.card.rows, (r) => r.value) } },
    services: {
      ...content.services,
      items: content.services.items.map((s) => (isPending(s.price) ? { ...s, price: content.services.pricePending } : s)),
    },
    works: {
      ...content.works,
      items: content.works.items
        .filter((w) => w.before && w.after)
        .map((w) => ({
          ...w,
          location: isPending(w.location) ? '' : w.location,
          title: isPending(w.title) ? '' : w.title,
        })),
    },
    about: {
      ...content.about,
      paragraphs: keep(content.about.paragraphs, (p) => p),
      facts: keep(content.about.facts, (f) => f.value),
      photo: { ...content.about.photo, placeholder: '' },
    },
  };
}

// ---------------------------------------------------------------------------
// Atril
// ---------------------------------------------------------------------------

interface Image {
  url: string;
  alt: string;
}

interface AtrilContent {
  portada: { etiqueta: string; titulo: string; bajada: string; bajada_movil?: string; nota: string; cinta: string };
  proceso: { titulo: string; pasos: { titulo: string; texto: string }[] };
  sobre_mi: {
    titulo: string;
    texto: string;
    foto: Image | null;
    datos: { etiqueta: string; valor: string; cursiva: boolean }[];
  };
  contacto: {
    whatsapp: string;
    mensaje: string;
    correo: string;
    instagram: string;
    comunas: string;
    titulo: string;
    bajada: string;
  };
  datos_sitio: { titulo: string; descripcion: string };
  /** Opcional: un CMS anterior a esta colección no la tiene. */
  plano: { mostrar: boolean; titulo: string; texto: string; nota: string; boton: string; mensaje: string } | null;
  servicios: { titulo: string; texto: string; texto_movil?: string; precio: string; nota: string; icono: ServiceIcon | null }[];
  trabajos: { titulo: string; categoria: string; comuna: string; antes: Image | null; despues: Image | null }[];
}

const SINGLES = ['portada', 'proceso', 'sobre_mi', 'contacto', 'datos_sitio'] as const;
const LISTS = ['servicios', 'trabajos'] as const;

async function get<T>(base: string, collection: string): Promise<T> {
  const res = await fetch(`${base.replace(/\/$/, '')}/api/content/${collection}`);
  if (!res.ok) throw new Error(`Atril respondió ${res.status} al pedir "${collection}" (${base})`);
  return res.json() as Promise<T>;
}

/** Una colección nueva que el CMS desplegado quizá aún no tiene: si no está, null. */
async function getOptional<T>(base: string, collection: string): Promise<T | null> {
  const res = await fetch(`${base.replace(/\/$/, '')}/api/content/${collection}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Atril respondió ${res.status} al pedir "${collection}" (${base})`);
  return res.json() as Promise<T>;
}

async function fetchAtril(base: string): Promise<AtrilContent> {
  const [plano, singles, lists] = await Promise.all([
    getOptional<{ data: AtrilContent['plano'] }>(base, 'plano').then((e) => e?.data ?? null),
    Promise.all(SINGLES.map((c) => get<{ data: unknown }>(base, c).then((e) => [c, e.data] as const))),
    Promise.all(LISTS.map((c) => get<{ data: unknown }[]>(base, c).then((all) => [c, all.map((e) => e.data)] as const))),
  ]);
  return { ...Object.fromEntries([...singles, ...lists]), plano } as unknown as AtrilContent;
}

/** "Tus plantas,\nen {buenas}\n{manos.}" → ["Tus plantas,", "en {buenas}", "{manos.}"] */
/**
 * En el panel, el tipo de trabajo se elige de la lista de servicios; en la polaroid se muestra
 * su nombre corto. Un valor que no esté en la lista (contenido antiguo) se muestra tal cual.
 */
export const WORK_CATEGORIES: Record<string, string> = {
  diagnostico: 'Rescate de plantas',
  plagas: 'Control de plagas',
  trasplantes: 'Trasplantes',
  mantencion: 'Jardines',
  huertos: 'Hortalizas',
  nutricion: 'Nutrición',
  asesoria: 'Asesoría',
};

const toLines = (text: string) => text.split('\n').map((l) => l.trim()).filter(Boolean);
const paragraphs = (text: string) =>
  text.split(/\n\s*\n/).map((p) => p.replace(/\s*\n\s*/g, ' ').trim()).filter(Boolean);

/**
 * El estilo de cada tarjeta de servicio depende de su posición, no lo elige Caro: así el diseño
 * se mantiene aunque agregue, quite o reordene servicios. Va de la mano con serviceSpan().
 * La primera fila es la oscura grande y la lima; luego filas de tres (blanca, arena, verde) y,
 * si sobran, una franja ancha sola o una lima junto a la franja ancha.
 */
export function variantAt(i: number, total: number): ServiceVariant {
  if (i === 0) return 'dark';
  if (i === 1) return 'lime';
  const rest = total - 2;
  const j = i - 2;
  if (rest % 3 === 1 && j === rest - 1) return 'wide';
  if (rest % 3 === 2 && j === rest - 1) return 'wide';
  if (rest % 3 === 2 && j === rest - 2) return 'lime';
  return (['outline', 'sand', 'leaf'] as const)[j % 3];
}

/** Columnas (de 12) que ocupa cada tarjeta del bento en escritorio. */
export function serviceSpan(i: number, total: number): number {
  if (total === 1) return 12;
  if (i === 0) return 7;
  if (i === 1) return 5;
  const rest = total - 2;
  const j = i - 2;
  if (rest % 3 === 1 && j === rest - 1) return 12;
  if (rest % 3 === 2 && j === rest - 2) return 5;
  if (rest % 3 === 2 && j === rest - 1) return 7;
  return 4;
}

function withAtril(base: SiteContent, cms: AtrilContent): SiteContent {
  const { portada, proceso, sobre_mi, contacto, datos_sitio } = cms;
  return {
    ...base,
    meta: { ...base.meta, title: datos_sitio.titulo, description: datos_sitio.descripcion },
    contact: {
      ...base.contact,
      whatsapp: contacto.whatsapp,
      whatsappMessage: contacto.mensaje,
      email: contacto.correo,
      instagramUser: contacto.instagram,
      instagramUrl: `https://instagram.com/${contacto.instagram.replace(/^@/, '')}`,
      areas: contacto.comunas,
    },
    hero: {
      ...base.hero,
      badge: portada.etiqueta,
      titleLines: toLines(portada.titulo),
      lead: portada.bajada,
      ...(portada.bajada_movil ? { leadMobile: portada.bajada_movil } : {}),
      handNote: portada.nota,
    },
    marquee: toLines(portada.cinta),
    services: {
      ...base.services,
      items: cms.servicios.map((s, i, all) => ({
        icon: s.icono ?? 'asesoria',
        variant: variantAt(i, all.length),
        title: s.titulo,
        text: s.texto,
        ...(s.texto_movil ? { textMobile: s.texto_movil } : {}),
        price: s.precio,
        ...(s.nota ? { note: s.nota } : {}),
      })),
    },
    plan: cms.plano
      ? {
          ...base.plan,
          show: cms.plano.mostrar,
          title: cms.plano.titulo,
          text: cms.plano.texto,
          note: cms.plano.nota,
          cta: cms.plano.boton,
          message: cms.plano.mensaje,
        }
      : base.plan,
    process: {
      ...base.process,
      title: proceso.titulo,
      steps: proceso.pasos.map((p) => ({ title: p.titulo, text: p.texto })),
    },
    works: {
      ...base.works,
      items: cms.trabajos.map((w) => ({
        category: WORK_CATEGORIES[w.categoria] ?? w.categoria,
        location: w.comuna,
        title: w.titulo,
        before: w.antes?.url ?? null,
        after: w.despues?.url ?? null,
      })),
    },
    about: {
      ...base.about,
      titleLines: toLines(sobre_mi.titulo),
      paragraphs: paragraphs(sobre_mi.texto),
      photo: {
        ...base.about.photo,
        src: sobre_mi.foto?.url ?? null,
        alt: sobre_mi.foto?.alt || base.about.photo.alt,
      },
      facts: sobre_mi.datos.map((d) => ({ label: d.etiqueta, value: d.valor, ...(d.cursiva ? { italic: true } : {}) })),
    },
    contactSection: { ...base.contactSection, titleLines: toLines(contacto.titulo), lead: contacto.bajada },
  };
}

// ---------------------------------------------------------------------------
// Utilidades de presentación
// ---------------------------------------------------------------------------

export function whatsappUrl(contact: SiteContent['contact'], withMessage: boolean | string = true): string {
  const base = `https://wa.me/${contact.whatsapp.replace(/\D/g, '')}`;
  const message = typeof withMessage === 'string' ? withMessage : withMessage ? contact.whatsappMessage : '';
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}

export interface TextPart {
  text: string;
  accent: boolean;
}

// "en {buenas}" -> [{text: "en ", accent: false}, {text: "buenas", accent: true}]
export function splitAccent(line: string): TextPart[] {
  return line
    .split(/(\{[^}]*\})/)
    .filter(Boolean)
    .map((chunk) =>
      chunk.startsWith('{') && chunk.endsWith('}')
        ? { text: chunk.slice(1, -1), accent: true }
        : { text: chunk, accent: false },
    );
}
