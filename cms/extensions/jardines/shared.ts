import { PLANTAS, PLANTAS_V1 } from './plantas.ts'

// Planificador de jardines: tipos, valores por defecto y cálculos que comparten
// el panel (plano, presupuesto) y el Worker (valores por defecto al crear).

export type Luz = 'sol' | 'media' | 'sombra'
export type Riego = 'bajo' | 'medio' | 'alto'
export const TIPOS = [
  'hortaliza', 'aromatica', 'frutal', 'arbol', 'arbusto', 'perenne', 'anual', 'bulbo', 'trepadora', 'graminea', 'cubresuelo', 'helecho', 'suculenta',
] as const
export type Tipo = (typeof TIPOS)[number]
/** Cómo se dibuja la planta en el plano. */
export const FORMAS = [
  'arbol', 'conifera', 'palma', 'arbusto', 'trepadora', 'flor', 'margarita', 'rosal', 'pompon', 'espiga', 'bulbo', 'tulipan', 'acanto',
  'graminea', 'helecho', 'cubresuelo', 'suculenta', 'agave', 'cactus',
  'hortaliza', 'lechuga', 'col', 'acelga', 'raiz', 'zapallo', 'maiz', 'aliacea', 'mata', 'frutilla',
] as const
export type Forma = (typeof FORMAS)[number]
export const ZONAS = ['pasto', 'macizo', 'bancal', 'macetero', 'gravilla', 'corteza', 'sendero', 'terraza', 'agua', 'casa', 'sombra'] as const
export type ZoneKind = (typeof ZONAS)[number]
export const MATERIALES = ['rollo', 'tierra', 'corteza', 'gravilla', 'malla', 'sustrato', 'tabla', 'tutor', 'pastelon'] as const
export type MatKey = (typeof MATERIALES)[number]
/** Meses "desde, hasta" (1 = enero), los dos incluidos. Puede cruzar el año: [11, 2]. */
export type Rango = [number, number]
export type Etapa = 'alm' | 'sie' | 'tra' | 'cos' | 'flo' | 'pod' | 'abo'
export type Calendario = Partial<Record<Etapa, Rango>>
export type Status = 'borrador' | 'enviado' | 'aprobado' | 'terminado'

export interface PlantDef {
  id: string
  n: string
  sci: string
  /** Diámetro adulto en metros: así se dibuja en el plano. */
  d: number
  luz: Luz
  riego: Riego
  tipo: Tipo
  /** Minutos que toma plantarla: alimenta el cálculo de mano de obra. */
  min: number
  fmt: string
  precio: number | null
  col: string
  /** Dibujo en el plano; si falta, sale del tipo. */
  forma?: Forma
  /** Altura adulta en metros: da el largo de la sombra y qué planta tapa a cuál. */
  alto?: number
  /** Color de las hojas, cuando "col" es el de la flor. */
  hoja?: string
  /** Color de la flor o del fruto, cuando "col" es el de las hojas. */
  acento?: string
  /** Color de la flor en frutales, donde "acento" es la fruta. */
  flor?: string
  /** Color de otoño y si pierde las hojas en invierno. */
  otono?: string
  cad?: boolean
  cal?: Calendario
  /** Profundidad mínima de tierra en macetero, en cm. */
  prof?: number
  /** Tutores que necesita cada planta. */
  tutor?: number
  /** Plantas que alcanzan con un envase (sobres de semillas). */
  pack?: number
  /** Familia botánica, para rotar cultivos. */
  fam?: string
  /** Una hortaliza dura una temporada y las demás se quedan, salvo que se diga lo contrario. */
  perenne?: boolean
  anual?: boolean
  /** No aguanta heladas. */
  hel?: boolean
  nat?: boolean
  tox?: boolean
  /** Cuidados propios de la planta, una indicación por línea. */
  cui?: string
  /** Datos de partida que Caro todavía no revisa. */
  rev?: boolean
}

export interface MatDef {
  n: string
  u: 'm²' | 'm³' | 'm' | 'u'
  /** Cómo se vende ("saco 50 L") y cuánto trae, en la unidad de u. Vacío: se vende por unidad. */
  pack: string
  packSize: number
  precio: number | null
}

export interface Tarifas {
  hora: number
  jornada: number
  visita: number
  cond: string
}

export interface Settings {
  plants: PlantDef[]
  mats: Record<MatKey, MatDef>
  /** Minutos de trabajo por m² de cada tipo de zona. */
  zmin: Record<ZoneKind, number>
  tarifas: Tarifas
  /** Cada cuánto regar en verano, otoño, invierno y primavera. */
  riego: Record<Riego, [string, string, string, string]>
  /** Versión del catálogo inicial que ya se incorporó. */
  catV?: number
}

export interface Zone {
  id: string
  k: ZoneKind
  x: number
  y: number
  w: number
  h: number
  /** Alto del bancal o macetero, en metros. */
  alto?: number
  redondo?: boolean
  /** Ya existe en el jardín: no suma materiales ni trabajo. */
  listo?: boolean
  /** Precio del macetero. */
  precio?: number | null
}
export interface Plant { id: string; c: string; x: number; y: number }
export interface Extra { t: string; m: number | null }

/** Los cobros quedan en cada proyecto: cambiar la tarifa después no altera presupuestos ya hechos. */
export interface Cobros extends Tarifas {
  visitaPagada: boolean
  traslado: number
  labOverride: number | null
  extras: Extra[]
  mant: boolean
  mantMonto: number
}

export interface ProjectData {
  cliente: string
  dir: string
  w: number
  h: number
  foto: string | null
  fotoOp: number
  zones: Zone[]
  plants: Plant[]
  cobros: Cobros
  clima?: ClimaKey
  /** Mensaje de Caro al inicio de la pauta de cuidado. */
  nota?: string
}

export interface ProjectListItem {
  id: string
  num: number
  title: string
  dir: string
  status: Status
  updatedAt: string
}

export interface Project {
  id: string
  num: number
  status: Status
  data: ProjectData
  version: number
  updatedAt: string
}

export const STATUS: Record<Status, string> = {
  borrador: 'Borrador',
  enviado: 'Enviado',
  aprobado: 'Aprobado',
  terminado: 'Terminado',
}
export const LUZ: Record<Luz, string> = { sol: 'Sol', media: 'Media sombra', sombra: 'Sombra' }
export const RIEGO: Record<Riego, string> = { bajo: 'Riego bajo', medio: 'Riego medio', alto: 'Riego alto' }
export const TIPO: Record<Tipo, string> = {
  hortaliza: 'Hortaliza',
  aromatica: 'Aromática',
  frutal: 'Frutal',
  arbol: 'Árbol',
  arbusto: 'Arbusto',
  perenne: 'Perenne',
  anual: 'De temporada',
  bulbo: 'Bulbo',
  trepadora: 'Trepadora',
  graminea: 'Gramínea',
  cubresuelo: 'Cubresuelo',
  helecho: 'Helecho',
  suculenta: 'Suculenta',
}
export const FORMA: Record<Forma, string> = {
  arbol: 'Árbol', conifera: 'Conífera', palma: 'Palma', arbusto: 'Arbusto', trepadora: 'Trepadora',
  flor: 'Con flores', margarita: 'Margaritas', rosal: 'Rosas', pompon: 'Pompones', espiga: 'Espigas',
  bulbo: 'Varas con flor', tulipan: 'Bulbos', acanto: 'Hojas grandes', graminea: 'Gramínea', helecho: 'Helecho',
  cubresuelo: 'Cubresuelo', suculenta: 'Roseta', agave: 'Agave', cactus: 'Cactus',
  hortaliza: 'Con frutos', lechuga: 'Lechuga', col: 'Repollo', acelga: 'Hojas con tallo', raiz: 'De raíz',
  zapallo: 'Zapallo', maiz: 'Choclo', aliacea: 'Cebolla', mata: 'Mata', frutilla: 'Frutilla',
}
const FORMA_DE_TIPO: Record<Tipo, Forma> = {
  arbol: 'arbol', arbusto: 'arbusto', perenne: 'flor', graminea: 'graminea', cubresuelo: 'cubresuelo', helecho: 'helecho',
  suculenta: 'suculenta', hortaliza: 'hortaliza', aromatica: 'mata', frutal: 'arbol', anual: 'flor', bulbo: 'tulipan', trepadora: 'trepadora',
}
/** Lo que se come: va al huerto. Lo demás es ornamental. */
export const esHuerto = (c: Pick<PlantDef, 'tipo'>) => c.tipo === 'hortaliza' || c.tipo === 'aromatica'
export const esArbol = (c: Pick<PlantDef, 'tipo' | 'forma' | 'd'>) => c.tipo === 'arbol' || (c.tipo === 'frutal' && c.d >= 2)
/** Grupos para encontrar plantas en la paleta y el catálogo. */
const deTipo = (...t: Tipo[]) => (c: PlantDef) => t.includes(c.tipo)
export const GRUPOS: { id: string; n: string; de: (c: PlantDef) => boolean }[] = [
  { id: 'huerto', n: 'Huerto', de: esHuerto },
  { id: 'frutales', n: 'Frutales', de: deTipo('frutal') },
  { id: 'flores', n: 'Flores', de: deTipo('perenne', 'anual', 'bulbo') },
  { id: 'arbustos', n: 'Arbustos', de: deTipo('arbusto', 'trepadora') },
  { id: 'arboles', n: 'Árboles', de: deTipo('arbol') },
  { id: 'verdes', n: 'Gramíneas y cubresuelos', de: deTipo('graminea', 'cubresuelo', 'helecho') },
  { id: 'suculentas', n: 'Suculentas', de: deTipo('suculenta') },
  { id: 'nativas', n: 'Nativas', de: (c) => !!c.nat },
]
const plano = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
/** Busca por nombre común o científico, sin importar los tildes. */
export const coincide = (c: PlantDef, q: string) => !q.trim() || plano(`${c.n} ${c.sci}`).includes(plano(q.trim()))
const ALTO_DE_TIPO: Record<Tipo, number> = {
  arbol: 6, frutal: 3, arbusto: 1, perenne: 0.6, anual: 0.3, bulbo: 0.4, trepadora: 2, graminea: 0.6,
  cubresuelo: 0.1, helecho: 0.6, suculenta: 0.4, hortaliza: 0.4, aromatica: 0.4,
}
export const altoOf = (c: Pick<PlantDef, 'tipo' | 'alto'>) => c.alto ?? ALTO_DE_TIPO[c.tipo] ?? 0.5

/** Última helada promedio según la Dirección Meteorológica de Chile. */
export const CLIMAS = {
  urbano: { n: 'Santiago urbano', helada: [8, 11], est: 'Quinta Normal, 1961–2025' },
  abierto: { n: 'Periferia o zona abierta', helada: [9, 4], est: 'Pudahuel, 1970–2025' },
  costa: { n: 'Costa', helada: [8, 8], est: 'Santo Domingo, 1991–2025' },
} as const satisfies Record<string, { n: string; helada: readonly [number, number]; est: string }>
export type ClimaKey = keyof typeof CLIMAS
export const formaOf = (c: Pick<PlantDef, 'tipo' | 'forma'>): Forma => c.forma ?? FORMA_DE_TIPO[c.tipo] ?? 'arbusto'

/** Número de cada especie en el plano, por orden de aparición: el que va en la leyenda. */
export function speciesCodes(p: Pick<ProjectData, 'plants'>): Map<string, number> {
  const codes = new Map<string, number>()
  for (const pl of p.plants) if (!codes.has(pl.c)) codes.set(pl.c, codes.size + 1)
  return codes
}

export interface ZoneDef {
  n: string
  /** Nombre corto para la etiqueta en el plano. */
  l: string
  /** Material por m² de zona: m³ (espesor) o m² (con merma). */
  mats: [MatKey, number][]
  sw: string
  overlay?: boolean
  /** Alto por defecto de lo que se llena con tierra. */
  alto?: number
  /** Orden en que se dibuja: lo construido va sobre el suelo. */
  capa: number
}
export const ZK: Record<ZoneKind, ZoneDef> = {
  pasto: { n: 'Pasto', l: 'Pasto', mats: [['rollo', 1.05]], sw: '#8fbf63', capa: 0 },
  macizo: { n: 'Macizo', l: 'Macizo', mats: [['tierra', 0.1], ['corteza', 0.05]], sw: '#6e5440', capa: 1 },
  bancal: { n: 'Bancal', l: 'Bancal', mats: [], sw: '#b5814e', alto: 0.3, capa: 3 },
  macetero: { n: 'Macetero', l: 'Macetero', mats: [], sw: '#c56a45', alto: 0.4, capa: 4 },
  gravilla: { n: 'Gravilla', l: 'Gravilla', mats: [['gravilla', 0.05], ['malla', 1.1]], sw: '#d3cdbf', capa: 0 },
  corteza: { n: 'Corteza', l: 'Corteza', mats: [['corteza', 0.05], ['malla', 1.1]], sw: '#93603f', capa: 0 },
  sendero: { n: 'Sendero de pastelones', l: 'Sendero', mats: [['pastelon', 1.05]], sw: '#bdb6a8', capa: 2 },
  terraza: { n: 'Terraza o existente', l: 'Terraza', mats: [], sw: '#b98f63', capa: 2 },
  agua: { n: 'Agua o piscina', l: 'Agua', mats: [], sw: '#5fb0c4', capa: 2 },
  casa: { n: 'Casa o construcción', l: 'Casa', mats: [], sw: '#a9563c', capa: 5 },
  sombra: { n: 'Sombra', l: 'Sombra', mats: [], sw: '#7f8ea0', overlay: true, capa: 9 },
}
export const ZONE_KINDS = Object.keys(ZK) as ZoneKind[]
/** Zonas que dan trabajo: las demás solo muestran lo que ya hay. */
export const ZONAS_TRABAJO = ZONE_KINDS.filter((k) => !['terraza', 'agua', 'casa', 'sombra'].includes(k))
/** Zonas que se mueven con sus plantas adentro. */
export const conPlantas = (k: ZoneKind) => k === 'bancal' || k === 'macetero' || k === 'macizo'
/** Bancal o macetero: tiene alto y se llena con sustrato. */
export const esContenedor = (k: ZoneKind) => k === 'bancal' || k === 'macetero'

/** Cuánto se agrandan o achican las medidas del plano según el terreno: ni gigantes en un huerto ni ilegibles en un parque. */
export const escalaMedidas = (p: { w: number; h: number }) => Math.min(4, Math.max(0.4, Math.max(p.w, p.h) / 11))
/** Proporción del plano en los documentos, con el margen para sus medidas. */
export const proporcionPlano = (p: { w: number; h: number }) => `${p.w + 2.6 * escalaMedidas(p)} / ${p.h + 2.8 * escalaMedidas(p)}`
export const areaZona = (z: Pick<Zone, 'w' | 'h' | 'redondo'>) => z.w * z.h * (z.redondo ? Math.PI / 4 : 1)
export const altoZona = (z: Pick<Zone, 'k' | 'alto'>) => z.alto ?? ZK[z.k].alto ?? 0
export function enZona(p: { x: number; y: number }, z: Zone) {
  if (z.redondo) return Math.hypot((p.x - z.x - z.w / 2) / (z.w / 2), (p.y - z.y - z.h / 2) / (z.h / 2)) <= 1
  return p.x >= z.x && p.x <= z.x + z.w && p.y >= z.y && p.y <= z.y + z.h
}
/** Alto útil de una tabla de 1×6″ cepillada, en metros. */
const TABLA = 0.14
export function matsZona(z: Zone): [MatKey, number][] {
  if (z.listo) return []
  const a = areaZona(z)
  if (z.k === 'bancal') return [['sustrato', a * altoZona(z)], ['tabla', 2 * (z.w + z.h) * Math.max(1, Math.round(altoZona(z) / TABLA))]]
  if (z.k === 'macetero') return [['sustrato', a * altoZona(z)]]
  return ZK[z.k].mats.map(([m, f]) => [m, a * f])
}

export const CATALOGO_V = 2
/**
 * Suma al catálogo guardado lo que se agregó después: plantas nuevas y datos que antes no existían
 * (calendario, altura…). Lo que Caro ya escribió o quitó se respeta.
 */
export function actualizarCatalogo(plants: PlantDef[], version = 1): PlantDef[] {
  if (version >= CATALOGO_V) return plants
  const base = new Map(PLANTAS.map((p) => [p.id, p]))
  const ids = new Set(plants.map((p) => p.id))
  return [
    ...plants.map((p) => (PLANTAS_V1.has(p.id) && base.has(p.id) ? { ...base.get(p.id)!, ...p } : p)),
    ...PLANTAS.filter((p) => !ids.has(p.id) && !PLANTAS_V1.has(p.id)),
  ]
}

/** Punto de partida: Caro lo ajusta en el catálogo. */
export function defaultSettings(): Settings {
  return {
    plants: PLANTAS.map((p) => ({ ...p })),
    catV: CATALOGO_V,
    mats: {
      rollo: { n: 'Pasto en rollo', u: 'm²', pack: '', packSize: 1, precio: null },
      tierra: { n: 'Tierra de hoja', u: 'm³', pack: 'saco 50 L', packSize: 0.05, precio: null },
      corteza: { n: 'Corteza de pino', u: 'm³', pack: 'saco 50 L', packSize: 0.05, precio: null },
      gravilla: { n: 'Gravilla', u: 'm³', pack: 'saco 25 kg', packSize: 0.0156, precio: null },
      malla: { n: 'Malla antimaleza', u: 'm²', pack: '', packSize: 1, precio: null },
      sustrato: { n: 'Sustrato para huerto', u: 'm³', pack: 'saco 50 L', packSize: 0.05, precio: null },
      tabla: { n: 'Tabla de pino 1×6″', u: 'm', pack: 'tabla 3,2 m', packSize: 3.2, precio: null },
      tutor: { n: 'Tutor o coligüe', u: 'u', pack: '', packSize: 1, precio: null },
      pastelon: { n: 'Pastelones', u: 'm²', pack: '', packSize: 1, precio: null },
    },
    zmin: { pasto: 6, macizo: 10, bancal: 45, macetero: 30, gravilla: 6, corteza: 4, sendero: 25, terraza: 0, agua: 0, casa: 0, sombra: 0 },
    riego: {
      bajo: ['1 vez por semana', 'cada 2 semanas', 'solo si no llueve en un mes', 'cada 10 días'],
      medio: ['2 a 3 veces por semana', '1 vez por semana', 'solo si no llueve en 2 semanas', '1 a 2 veces por semana'],
      alto: ['día por medio, o a diario con mucho calor', '2 veces por semana', '1 vez por semana si no llueve', '2 a 3 veces por semana'],
    },
    // El valor hora parte de la primera visita: 2 h de diseño por $25.000.
    tarifas: {
      hora: 12500,
      jornada: 8,
      visita: 25000,
      cond:
        'Precios en pesos chilenos.\nLas plantas y materiales los compra el cliente, según la lista de compras adjunta. Los precios de esa lista son referenciales.\nPresupuesto válido por 15 días.',
    },
  }
}

export function newProject(t: Tarifas, init: Partial<Pick<ProjectData, 'cliente' | 'dir' | 'w' | 'h'>> = {}): ProjectData {
  return {
    cliente: init.cliente ?? '',
    dir: init.dir ?? '',
    w: init.w ?? 10,
    h: init.h ?? 8,
    foto: null,
    fotoOp: 0.5,
    zones: [],
    plants: [],
    cobros: { ...t, visitaPagada: true, traslado: 0, labOverride: null, extras: [], mant: false, mantMonto: 60000 },
  }
}

// --- Cálculos -----------------------------------------------------------------

const clp = new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 })
export const money = (n: number | null | undefined) => clp.format(Math.round(n || 0))
export const num = (n: number, d = 1) => (+n).toLocaleString('es-CL', { maximumFractionDigits: d })
export const uid = () => Math.random().toString(36).slice(2, 9)

export interface ShopRow {
  id: string
  kind: 'plant' | 'mat' | 'pot'
  n: string
  sci?: string
  col?: string
  /** Número de la especie en el plano y la leyenda. */
  code?: number
  def?: PlantDef
  /** Maceteros de esta medida. */
  zonas?: string[]
  /** Cantidad de plantas, o m²/m³/m de material. */
  q: number
  u?: string
  pres: string
  packs: number
  precio: number | null
  sub: number | null
}
export interface WorkRow { t: string; d: string; m: number }

export function calc(p: ProjectData, s: Settings) {
  const cat = new Map(s.plants.map((c) => [c.id, c]))
  const counts: Record<string, number> = {}
  const need: Partial<Record<MatKey, number>> = {}
  let minP = 0
  for (const pl of p.plants) {
    const c = cat.get(pl.c)
    if (!c) continue
    counts[pl.c] = (counts[pl.c] || 0) + 1
    minP += +c.min || 0
    if (c.tutor) need.tutor = (need.tutor || 0) + c.tutor
  }
  /** Superficie de cada tipo de zona, y minutos de trabajo que suma. */
  const areas: Partial<Record<ZoneKind, number>> = {}
  const mins: Partial<Record<ZoneKind, number>> = {}
  let minZ = 0
  for (const z of p.zones) {
    const a = areaZona(z)
    areas[z.k] = (areas[z.k] || 0) + a
    if (z.listo) continue
    // Un macetero toma lo mismo sea grande o chico; lo demás va por superficie.
    const m = (z.k === 'macetero' ? 1 : a) * (+s.zmin[z.k] || 0)
    mins[z.k] = (mins[z.k] || 0) + m
    minZ += m
    for (const [k, q] of matsZona(z)) need[k] = (need[k] || 0) + q
  }
  const co = p.cobros
  const hours = Math.ceil(((minP + minZ) / 60) * 2) / 2
  const auto = hours * co.hora
  const lab = co.labOverride != null ? co.labOverride : auto

  const codes = speciesCodes(p)
  const plantRows: ShopRow[] = Object.keys(counts)
    .map((id) => {
      const c = cat.get(id)!
      const q = counts[id]
      const packs = Math.ceil(q / (c.pack || 1))
      return { id, kind: 'plant' as const, code: codes.get(id), def: c, n: c.n, sci: c.sci, col: c.col, q, pres: c.pack ? `${packs} × ${c.fmt.toLowerCase()}` : c.fmt, packs, precio: c.precio, sub: c.precio != null ? c.precio * packs : null }
    })
    .sort((a, b) => (a.code ?? 0) - (b.code ?? 0))
  const pots = new Map<string, Zone[]>()
  for (const z of p.zones) {
    if (z.k !== 'macetero' || z.listo) continue
    const key = [z.w, z.h, altoZona(z), z.redondo ? 1 : 0].join('|')
    pots.set(key, [...(pots.get(key) ?? []), z])
  }
  const cm = (v: number) => num(v * 100, 0)
  const potRows: ShopRow[] = [...pots.entries()].map(([key, zs]) => {
    const z = zs[0]
    const med = z.redondo && z.w === z.h ? `${cm(z.w)} cm de diámetro` : `${cm(z.w)} × ${cm(z.h)} cm`
    const precio = zs.find((o) => o.precio != null)?.precio ?? null
    return { id: key, kind: 'pot' as const, n: 'Macetero', zonas: zs.map((o) => o.id), q: zs.length, pres: `${med}, ${cm(altoZona(z))} cm de alto`, packs: zs.length, precio, sub: precio != null ? precio * zs.length : null }
  })
  const matRows: ShopRow[] = MATERIALES.filter((m) => need[m]).map((m) => {
    const d = s.mats[m]
    const q = need[m]!
    // El redondeo evita que 0,30000001 m³ sume un saco de más.
    const packs = Math.ceil(+(d.pack ? q / d.packSize : q).toFixed(3))
    return { id: m as string, kind: 'mat' as const, n: d.n, q, u: d.u === 'u' ? undefined : d.u, pres: d.pack ? `${packs} × ${d.pack}` : d.u === 'u' ? 'Unidad' : `${packs} ${d.u}`, packs, precio: d.precio, sub: d.precio != null ? d.precio * packs : null }
  })
  matRows.unshift(...potRows)
  const shop = [...plantRows, ...matRows]
  const known = shop.reduce((a, r) => a + (r.sub ?? 0), 0)
  const missing = shop.filter((r) => r.sub == null).length

  const work: WorkRow[] = [
    { t: 'Visita y diseño', d: 'Visita al jardín y diseño de la propuesta', m: co.visita },
    { t: 'Plantación e instalación', d: `Preparación de suelo, instalación y plantación · ≈ ${num(hours)} h (${num(hours / (co.jornada || 8))} jornadas)`, m: lab },
  ]
  if (co.traslado > 0) work.push({ t: 'Traslado', d: '', m: co.traslado })
  for (const x of co.extras) if (x.t || x.m) work.push({ t: x.t || 'Otro', d: '', m: +(x.m ?? 0) || 0 })
  const subtotal = work.reduce((a, w) => a + w.m, 0)
  const abono = co.visitaPagada ? co.visita : 0
  const workArea = (Object.keys(areas) as ZoneKind[]).filter((k) => ZONAS_TRABAJO.includes(k)).reduce((a, k) => a + areas[k]!, 0)
  return { codes, counts, minP, minZ, hours, auto, lab, areas, mins, workArea, plantRows, matRows, known, missing, work, subtotal, abono, total: subtotal - abono, nPlants: p.plants.length }
}
export type Calc = ReturnType<typeof calc>

export interface Warning { id: string; ids: string[]; t: string }

export function warnings(p: ProjectData, s: Settings): Warning[] {
  const cat = new Map(s.plants.map((c) => [c.id, c]))
  const out: Warning[] = []
  /** Un aviso por especie y problema, con todas las plantas afectadas. */
  const por = new Map<string, { c: PlantDef; ids: string[]; t: (n: string) => string }>()
  const avisa = (pl: Plant, c: PlantDef, clave: string, t: (n: string) => string) => {
    const k = c.id + clave
    if (!por.has(k)) por.set(k, { c, ids: [], t })
    por.get(k)!.ids.push(pl.id)
  }
  const shade = p.zones.filter((z) => z.k === 'sombra')
  const cont = p.zones.filter((z) => esContenedor(z.k))
  const duro = p.zones.filter((z) => z.k === 'terraza' || z.k === 'agua' || z.k === 'casa')
  for (const pl of p.plants) {
    const c = cat.get(pl.c)
    if (!c) continue
    const sh = shade.some((z) => enZona(pl, z))
    const en = cont.find((z) => enZona(pl, z))
    if (c.luz === 'sol' && sh) avisa(pl, c, 'sol', (n) => `${n}: necesita sol y quedó en la zona de sombra.`)
    if (c.luz === 'sombra' && !sh) avisa(pl, c, 'sombra', (n) => `${n}: es de sombra y quedó a pleno sol.`)
    const sobre = !en && duro.find((z) => enZona(pl, z))
    if (sobre && !(sobre.k === 'terraza' && esArbol(c))) avisa(pl, c, sobre.k, (n) => `${n}: quedó sobre ${{ terraza: 'la terraza', agua: 'el agua', casa: 'la casa' }[sobre.k as 'terraza' | 'agua' | 'casa']}.`)
    if (en?.k === 'macetero' && c.prof && Math.round(altoZona(en) * 100) < c.prof) avisa(pl, c, 'prof' + altoZona(en), (n) => `${n}: pide al menos ${c.prof} cm de tierra y su macetero tiene ${num(altoZona(en) * 100, 0)}.`)
    if (pl.x < 0 || pl.y < 0 || pl.x > p.w || pl.y > p.h) avisa(pl, c, 'fuera', (n) => `${n}: quedó fuera del jardín.`)
  }
  for (const { c, ids, t } of por.values()) out.push({ id: ids[0], ids, t: t(ids.length > 1 ? `${c.n} (${ids.length})` : c.n) })
  // Riegos muy distintos en la misma tierra: un aviso por zona.
  for (const z of p.zones) {
    if (!conPlantas(z.k)) continue
    const dentro = p.plants.filter((pl) => cat.has(pl.c) && enZona(pl, z) && (esContenedor(z.k) || !cont.some((o) => enZona(pl, o))))
    const poco = dentro.find((pl) => cat.get(pl.c)!.riego === 'bajo'), mucho = dentro.find((pl) => cat.get(pl.c)!.riego === 'alto')
    if (poco && mucho) out.push({ id: poco.id, ids: [poco.id], t: `${cat.get(poco.c)!.n} pide poca agua y ${cat.get(mucho.c)!.n} pide mucha: comparten ${z.k}.` })
  }
  const vistos = new Set<string>()
  for (let i = 0; i < p.plants.length; i++)
    for (let j = i + 1; j < p.plants.length; j++) {
      const a = p.plants[i], b = p.plants[j]
      const ca = cat.get(a.c), cb = cat.get(b.c)
      if (!ca || !cb || esArbol(ca) !== esArbol(cb)) continue
      if (Math.hypot(a.x - b.x, a.y - b.y) >= ((ca.d + cb.d) / 2) * 0.6) continue
      // Con un aviso por par de especies basta: en un bancal lleno serían decenas iguales.
      const key = [a.c, b.c].sort().join('|')
      if (vistos.has(key)) continue
      vistos.add(key)
      out.push({ id: b.id, ids: [a.id, b.id], t: ca === cb ? `Hay ${ca.n} muy juntas: al crecer se taparán.` : `${ca.n} y ${cb.n} están muy juntas: al crecer se taparán.` })
    }
  return out
}

// --- Para enviar ----------------------------------------------------------------

export function waText(p: ProjectData, c: Calc): string {
  const co = p.cobros
  let t = `Hola${p.cliente ? ' ' + p.cliente : ''}! Te comparto la propuesta para tu jardín.\n\n*Mi trabajo*\n`
  for (const w of c.work) t += `• ${w.t}: ${money(w.m)}\n`
  if (c.abono) t += `• Ya pagado (visita): − ${money(c.abono)}\n`
  t += `*Total: ${money(c.total)}*\n`
  if (co.mant) t += `Mantención mensual opcional: ${money(co.mantMonto)}\n`
  if (c.plantRows.length || c.matRows.length) {
    t += `\n*Lista de compras* (la compras tú)\n`
    for (const r of c.plantRows) t += `• ${r.q} ${r.n} (${r.pres})\n`
    for (const r of c.matRows) t += r.u ? `• ${r.n}: ${r.pres}\n` : `• ${r.q} ${r.n}${r.kind === 'pot' ? ` (${r.pres})` : ''}\n`
    if (c.known) t += `Estimado: ${money(c.known)}${c.missing ? ' + ítems sin precio' : ''}\n`
  }
  return t
}

export function xlsText(p: ProjectData, c: Calc, n: number): string {
  const T = (a: (string | number)[]) => a.join('\t')
  const dec = (v: number) => String(Math.round(v * 100) / 100).replace('.', ',')
  const L = [
    T([`Presupuesto N° ${n}`]),
    T(['Cliente', p.cliente]),
    T(['Dirección', p.dir]),
    T(['Fecha', new Date().toLocaleDateString('es-CL')]),
    '',
    T(['MI TRABAJO', 'Detalle', 'Monto']),
  ]
  for (const w of c.work) L.push(T([w.t, w.d, Math.round(w.m)]))
  if (c.abono) L.push(T(['Ya pagado', '', -c.abono]))
  L.push(T(['Total a pagar', '', Math.round(c.total)]), '', T(['LISTA DE COMPRAS', 'Cantidad', 'Unidad', 'Presentación', 'Precio ref.', 'Subtotal']))
  for (const r of [...c.plantRows, ...c.matRows])
    L.push(T([r.n, r.u ? dec(r.q) : r.q, r.u ?? 'u', r.pres, r.precio ?? '', r.sub ?? '']))
  L.push(T(['Total estimado', '', '', '', '', c.known]))
  return L.join('\n')
}
