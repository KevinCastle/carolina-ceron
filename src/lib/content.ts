import es from '../i18n/es.json';
import snapshot from '../content/atril.json';
import type { ServiceIcon, ServiceVariant, SiteContent, UiContent } from './types';

const locales = { es: es as UiContent } satisfies Record<string, UiContent>;

export type Locale = keyof typeof locales;

/**
 * Contenido del sitio.
 *
 * Todo lo que Caro ve en la página se edita en el panel (Atril). Con ATRIL_URL definido (por
 * ejemplo https://atril.carolinaceron.cl) se lee lo publicado ahí; sin ATRIL_URL se usa
 * src/content/atril.json, una copia de lo publicado que se actualiza con `npm run contenido`.
 * src/i18n/es.json aporta solo los textos de interfaz (menú, "desliza →", "Antes / Después"…).
 *
 * Si Atril no responde, el build falla a propósito: así queda en línea la última versión buena
 * en vez de publicar contenido viejo sin que nadie se entere.
 */
export async function getContent(locale: Locale = 'es'): Promise<SiteContent> {
  const url = import.meta.env.ATRIL_URL;
  const cms = url ? await fetchAtril(url) : (snapshot as unknown as AtrilContent);
  const content = buildContent(locales[locale], cms);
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

export interface AtrilContent {
  portada: {
    etiqueta: string;
    titulo: string;
    bajada: string;
    bajada_movil?: string;
    nota: string;
    boton: string;
    boton_secundario: string;
    cinta: string;
    sello: string;
    ficha_titulo: string;
    ficha: { etiqueta: string; valor: string }[];
  };
  secciones: { servicios_titulo: string; servicios_nota: string; servicios_bajada: string; trabajos_titulo: string };
  plano: { mostrar: boolean; titulo: string; texto: string; nota: string; boton: string; mensaje: string };
  proceso: { titulo: string; pasos: { titulo: string; texto: string }[] };
  sobre_mi: {
    titulo: string;
    texto: string;
    foto: Image | null;
    saludo: string;
    datos: { etiqueta: string; valor: string; cursiva: boolean }[];
    firma: string;
  };
  contacto: {
    whatsapp: string;
    mensaje: string;
    correo: string;
    comunas: string;
    titulo: string;
    bajada: string;
    boton: string;
    nota: string;
    chat_nombre: string;
    chat_respuesta: string;
  };
  datos_sitio: { titulo: string; descripcion: string };
  marca: { nombre: string; profesion: string; pie: string; pie_nota: string };
  servicios: { titulo: string; texto: string; texto_movil?: string; precio: string; nota: string; icono: ServiceIcon | null }[];
  trabajos: { titulo: string; categoria: string; comuna: string; antes: Image | null; despues: Image | null }[];
}

export const SINGLES = ['portada', 'secciones', 'plano', 'proceso', 'sobre_mi', 'contacto', 'datos_sitio', 'marca'] as const;
export const LISTS = ['servicios', 'trabajos'] as const;

async function get<T>(base: string, collection: string): Promise<T | null> {
  const res = await fetch(`${base.replace(/\/$/, '')}/api/content/${collection}`);
  // Una colección nueva que el CMS desplegado aún no tiene publicada.
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Atril respondió ${res.status} al pedir "${collection}" (${base})`);
  return res.json() as Promise<T>;
}

/**
 * Lo publicado en Atril. Un campo o una colección que aún no existe allá (recién agregada al
 * panel y no publicada) se completa con la copia local, para que el build no se rompa.
 */
async function fetchAtril(base: string): Promise<AtrilContent> {
  const local = snapshot as unknown as Record<string, unknown>;
  const [singles, lists] = await Promise.all([
    Promise.all(
      SINGLES.map(async (c) => {
        const entry = await get<{ data: Record<string, unknown> }>(base, c);
        return [c, { ...(local[c] as object), ...(entry?.data ?? {}) }] as const;
      }),
    ),
    Promise.all(
      LISTS.map(async (c) => {
        const all = await get<{ data: unknown }[]>(base, c);
        return [c, all ? all.map((e) => e.data) : local[c]] as const;
      }),
    ),
  ]);
  return Object.fromEntries([...singles, ...lists]) as unknown as AtrilContent;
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

/** Junta lo publicado en el panel con los textos de interfaz en la forma que usan los componentes. */
function buildContent(ui: UiContent, cms: AtrilContent): SiteContent {
  const { portada, secciones, plano, proceso, sobre_mi, contacto, datos_sitio, marca } = cms;
  return {
    meta: { ...ui.meta, title: datos_sitio.titulo, description: datos_sitio.descripcion },
    brand: { name: marca.nombre, tagline: marca.profesion },
    contact: {
      ...ui.contact,
      whatsapp: contacto.whatsapp,
      whatsappMessage: contacto.mensaje,
      email: contacto.correo,
      areas: contacto.comunas,
    },
    nav: ui.nav,
    hero: {
      badge: portada.etiqueta,
      titleLines: toLines(portada.titulo),
      lead: portada.bajada,
      ...(portada.bajada_movil ? { leadMobile: portada.bajada_movil } : {}),
      primaryCta: portada.boton,
      secondaryCta: portada.boton_secundario,
      handNote: portada.nota,
      // El sello es circular: el texto se repite y se separa con ✺ para que cierre el círculo.
      stamp: `${toLines(portada.sello).join(' ✺ ').toUpperCase()} ✺ `,
      card: { title: portada.ficha_titulo, rows: portada.ficha.map((r) => ({ label: r.etiqueta, value: r.valor })) },
    },
    marquee: toLines(portada.cinta),
    services: {
      ...ui.services,
      title: secciones.servicios_titulo,
      titleNote: secciones.servicios_nota,
      lead: secciones.servicios_bajada,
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
    plan: {
      ...ui.plan,
      show: plano.mostrar,
      title: plano.titulo,
      text: plano.texto,
      note: plano.nota,
      cta: plano.boton,
      message: plano.mensaje,
    },
    process: {
      ...ui.process,
      title: proceso.titulo,
      steps: proceso.pasos.map((p) => ({ title: p.titulo, text: p.texto })),
    },
    works: {
      ...ui.works,
      title: secciones.trabajos_titulo,
      items: cms.trabajos.map((w) => ({
        category: WORK_CATEGORIES[w.categoria] ?? w.categoria,
        location: w.comuna,
        title: w.titulo,
        before: w.antes?.url ?? null,
        after: w.despues?.url ?? null,
      })),
    },
    about: {
      eyebrow: ui.about.eyebrow,
      titleLines: toLines(sobre_mi.titulo),
      paragraphs: paragraphs(sobre_mi.texto),
      photo: {
        ...ui.about.photo,
        src: sobre_mi.foto?.url ?? null,
        alt: sobre_mi.foto?.alt || ui.about.photo.alt,
      },
      greeting: sobre_mi.saludo,
      facts: sobre_mi.datos.map((d) => ({ label: d.etiqueta, value: d.valor, ...(d.cursiva ? { italic: true } : {}) })),
      signature: sobre_mi.firma,
    },
    contactSection: {
      eyebrow: ui.contactSection.eyebrow,
      titleLines: toLines(contacto.titulo),
      lead: contacto.bajada,
      cta: contacto.boton,
      chat: { ...ui.contactSection.chat, name: contacto.chat_nombre, reply: contacto.chat_respuesta },
      handNote: contacto.nota,
      floatingLabel: ui.contactSection.floatingLabel,
    },
    footer: { copyright: `© {year} · ${marca.nombre} · ${marca.pie}`, handNote: marca.pie_nota },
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
