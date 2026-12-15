// Forma del contenido que usan los componentes. Se arma en src/lib/content.ts juntando lo que
// Caro edita en el panel (Atril) con los textos de interfaz de src/i18n/es.json (UiContent).

export type Theme = 'sol' | 'musgo' | 'brote' | 'flor' | 'tierra' | 'arcilla';

export interface Photo {
  src: string | null;
  alt: string;
  placeholder: string;
}

export interface LabeledValue {
  label: string;
  value: string;
  italic?: boolean;
}

export type ServiceIcon = 'diagnostico' | 'plagas' | 'nutricion' | 'trasplantes' | 'mantencion' | 'huertos' | 'asesoria';
export type ServiceVariant = 'dark' | 'lime' | 'sand' | 'outline' | 'leaf' | 'wide';

export interface Service {
  icon: ServiceIcon;
  variant: ServiceVariant;
  title: string;
  text: string;
  /** Versión corta para móvil; si falta se usa text. */
  textMobile?: string;
  price: string;
  note?: string;
}

export interface Work {
  category: string;
  location: string;
  title: string;
  before: string | null;
  after: string | null;
}

export interface SiteContent {
  meta: { title: string; description: string; theme: Theme; url: string };
  brand: { name: string; tagline: string };
  contact: {
    whatsapp: string;
    whatsappMessage: string;
    whatsappLabel: string;
    email: string;
    areas: string;
  };
  nav: {
    ariaLabel: string;
    openMenu: string;
    closeMenu: string;
    links: { label: string; href: string }[];
  };
  hero: {
    badge: string;
    titleLines: string[];
    lead: string;
    /** Versión corta para móvil; si falta se usa lead. */
    leadMobile?: string;
    primaryCta: string;
    secondaryCta: string;
    handNote: string;
    stamp: string;
    card: { title: string; rows: LabeledValue[] };
  };
  marquee: string[];
  services: {
    eyebrow: string;
    title: string;
    titleNote: string;
    lead: string;
    swipeHint: string;
    /** Se muestra en vez de un precio pendiente, como "Desde $[PRECIO]". */
    pricePending: string;
    items: Service[];
  };
  /** Franja del plano y presupuesto de jardín, bajo los servicios. */
  plan: {
    show: boolean;
    eyebrow: string;
    title: string;
    text: string;
    note: string;
    cta: string;
    message: string;
  };
  process: {
    eyebrow: string;
    title: string;
    steps: { title: string; text: string }[];
  };
  works: {
    eyebrow: string;
    title: string;
    swipeHint: string;
    beforeLabel: string;
    afterLabel: string;
    items: Work[];
  };
  about: {
    eyebrow: string;
    titleLines: string[];
    paragraphs: string[];
    photo: Photo;
    greeting: string;
    facts: LabeledValue[];
    signature: string;
  };
  contactSection: {
    eyebrow: string;
    titleLines: string[];
    lead: string;
    cta: string;
    chat: { name: string; subtitle: string; photoLabel: string; reply: string };
    /** Texto accesible del botón flotante de WhatsApp en celular. */
    floatingLabel: string;
    handNote: string;
  };
  footer: { copyright: string; handNote: string };
}

/**
 * Los textos de interfaz que no pasan por el panel: menú, etiquetas accesibles, "desliza →",
 * "Antes / Después" y el formato de los encabezados de sección. Viven en src/i18n/es.json.
 */
export interface UiContent {
  meta: Pick<SiteContent['meta'], 'theme' | 'url'>;
  contact: Pick<SiteContent['contact'], 'whatsappLabel'>;
  nav: SiteContent['nav'];
  services: Pick<SiteContent['services'], 'eyebrow' | 'swipeHint' | 'pricePending'>;
  plan: Pick<SiteContent['plan'], 'eyebrow'>;
  process: Pick<SiteContent['process'], 'eyebrow'>;
  works: Pick<SiteContent['works'], 'eyebrow' | 'swipeHint' | 'beforeLabel' | 'afterLabel'>;
  about: Pick<SiteContent['about'], 'eyebrow'> & { photo: Pick<Photo, 'alt' | 'placeholder'> };
  contactSection: Pick<SiteContent['contactSection'], 'eyebrow' | 'floatingLabel'> & {
    chat: Pick<SiteContent['contactSection']['chat'], 'subtitle' | 'photoLabel'>;
  };
}
