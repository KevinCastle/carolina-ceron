import es from '../i18n/es.json';
import type { SiteContent } from './types';

const locales = { es: es as SiteContent } satisfies Record<string, SiteContent>;

export type Locale = keyof typeof locales;

// Single seam for the future headless CMS: replace the body with a fetch
// that returns the same SiteContent shape.
export async function getContent(locale: Locale = 'es'): Promise<SiteContent> {
  return locales[locale];
}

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
