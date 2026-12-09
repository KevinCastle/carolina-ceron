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
  if (!url) return base;
  return withAtril(base, await fetchAtril(url));
}

// ---------------------------------------------------------------------------
// Atril
// ---------------------------------------------------------------------------

interface Image {
  url: string;
  alt: string;
}

interface AtrilContent {
  portada: { etiqueta: string; titulo: string; bajada: string; nota: string; cinta: string };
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
  servicios: { titulo: string; texto: string; precio: string; nota: string; icono: ServiceIcon | null }[];
  trabajos: { titulo: string; categoria: string; comuna: string; antes: Image | null; despues: Image | null }[];
}

const SINGLES = ['portada', 'proceso', 'sobre_mi', 'contacto', 'datos_sitio'] as const;
const LISTS = ['servicios', 'trabajos'] as const;

async function get<T>(base: string, collection: string): Promise<T> {
  const res = await fetch(`${base.replace(/\/$/, '')}/api/content/${collection}`);
  if (!res.ok) throw new Error(`Atril respondió ${res.status} al pedir "${collection}" (${base})`);
  return res.json() as Promise<T>;
}

async function fetchAtril(base: string): Promise<AtrilContent> {
  const [singles, lists] = await Promise.all([
    Promise.all(SINGLES.map((c) => get<{ data: unknown }>(base, c).then((e) => [c, e.data] as const))),
    Promise.all(LISTS.map((c) => get<{ data: unknown }[]>(base, c).then((all) => [c, all.map((e) => e.data)] as const))),
  ]);
  return Object.fromEntries([...singles, ...lists]) as unknown as AtrilContent;
}

/** "Tus plantas,\nen {buenas}\n{manos.}" → ["Tus plantas,", "en {buenas}", "{manos.}"] */
const toLines = (text: string) => text.split('\n').map((l) => l.trim()).filter(Boolean);
const paragraphs = (text: string) =>
  text.split(/\n\s*\n/).map((p) => p.replace(/\s*\n\s*/g, ' ').trim()).filter(Boolean);

/**
 * El estilo de cada tarjeta de servicio depende de su posición, no lo elige Caro: así el diseño
 * se mantiene aunque agregue, quite o reordene servicios. La primera es la oscura grande y la
 * última, si hay más de dos, la ancha.
 */
function variantAt(i: number, total: number): ServiceVariant {
  if (i === 0) return 'dark';
  if (i === total - 1 && total > 2) return 'wide';
  return (['lime', 'sand', 'outline', 'leaf'] as const)[(i - 1) % 4];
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
        price: s.precio,
        ...(s.nota ? { note: s.nota } : {}),
      })),
    },
    process: {
      ...base.process,
      title: proceso.titulo,
      steps: proceso.pasos.map((p) => ({ title: p.titulo, text: p.texto })),
    },
    works: {
      ...base.works,
      items: cms.trabajos.map((w) => ({
        category: w.categoria,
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

export function whatsappUrl(contact: SiteContent['contact'], withMessage = true): string {
  const base = `https://wa.me/${contact.whatsapp.replace(/\D/g, '')}`;
  return withMessage ? `${base}?text=${encodeURIComponent(contact.whatsappMessage)}` : base;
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
