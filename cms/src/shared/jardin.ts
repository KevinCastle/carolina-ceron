// Planificador de jardines: tipos, valores por defecto y cálculos que comparten
// el panel (plano, presupuesto) y el Worker (valores por defecto al crear).

export type Luz = 'sol' | 'media' | 'sombra'
export type Riego = 'bajo' | 'medio' | 'alto'
export type Tipo = 'arbol' | 'arbusto' | 'perenne' | 'graminea' | 'cubresuelo' | 'helecho' | 'suculenta' | 'hortaliza'
/** Cómo se dibuja la planta en el plano. */
export type Forma = 'arbol' | 'arbusto' | 'flor' | 'graminea' | 'helecho' | 'cubresuelo' | 'suculenta' | 'hortaliza'
export type ZoneKind = 'pasto' | 'macizo' | 'gravilla' | 'corteza' | 'terraza' | 'sombra'
export type MatKey = 'rollo' | 'tierra' | 'corteza' | 'gravilla' | 'malla'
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
}

export interface MatDef {
  n: string
  u: 'm²' | 'm³'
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
}

export interface Zone { id: string; k: ZoneKind; x: number; y: number; w: number; h: number }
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
  arbol: 'Árbol',
  arbusto: 'Arbusto',
  perenne: 'Perenne',
  graminea: 'Gramínea',
  cubresuelo: 'Cubresuelo',
  helecho: 'Helecho',
  suculenta: 'Suculenta',
  hortaliza: 'Hortaliza',
}
export const FORMA: Record<Forma, string> = {
  arbol: 'Árbol',
  arbusto: 'Arbusto',
  flor: 'Con flores',
  graminea: 'Gramínea',
  helecho: 'Helecho',
  cubresuelo: 'Cubresuelo',
  suculenta: 'Suculenta',
  hortaliza: 'Hortaliza',
}
const FORMA_DE_TIPO: Record<Tipo, Forma> = {
  arbol: 'arbol', arbusto: 'arbusto', perenne: 'flor', graminea: 'graminea',
  cubresuelo: 'cubresuelo', helecho: 'helecho', suculenta: 'suculenta', hortaliza: 'hortaliza',
}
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
}
export const ZK: Record<ZoneKind, ZoneDef> = {
  pasto: { n: 'Pasto', l: 'Pasto', mats: [['rollo', 1.05]], sw: '#a7c785' },
  macizo: { n: 'Macizo', l: 'Macizo', mats: [['tierra', 0.1], ['corteza', 0.05]], sw: '#6e5440' },
  gravilla: { n: 'Gravilla', l: 'Gravilla', mats: [['gravilla', 0.05], ['malla', 1.1]], sw: '#dcd8cc' },
  corteza: { n: 'Corteza', l: 'Corteza', mats: [['corteza', 0.05], ['malla', 1.1]], sw: '#93603f' },
  terraza: { n: 'Terraza o existente', l: 'Terraza', mats: [], sw: '#d3c8ae' },
  sombra: { n: 'Sombra', l: 'Sombra', mats: [], sw: '#9aa7b4', overlay: true },
}
export const ZONE_KINDS = Object.keys(ZK) as ZoneKind[]

const P = (
  id: string, n: string, sci: string, d: number, luz: Luz, riego: Riego, tipo: Tipo,
  min: number, fmt: string, precio: number | null, col: string, forma?: Forma,
): PlantDef => ({ id, n, sci, d, luz, riego, tipo, min, fmt, precio, col, ...(forma ? { forma } : {}) })

/** Punto de partida: plantas comunes en jardines de Chile. Caro las ajusta en el catálogo. */
export function defaultSettings(): Settings {
  return {
    plants: [
      P('lav', 'Lavanda', 'Lavandula angustifolia', 0.8, 'sol', 'bajo', 'arbusto', 15, 'Bolsa 3 L', null, '#8d7bc0', 'flor'),
      P('rom', 'Romero', 'Salvia rosmarinus', 1, 'sol', 'bajo', 'arbusto', 15, 'Bolsa 3 L', null, '#5f8a6a'),
      P('aga', 'Agapanto', 'Agapanthus africanus', 0.6, 'media', 'medio', 'perenne', 10, 'Bolsa 3 L', null, '#5d78c9'),
      P('sal', 'Salvia azul', 'Salvia leucantha', 1, 'sol', 'bajo', 'arbusto', 15, 'Bolsa 3 L', null, '#7a5aa6', 'flor'),
      P('gau', 'Gaura', 'Gaura lindheimeri', 0.7, 'sol', 'bajo', 'perenne', 10, 'Bolsa 3 L', null, '#d9b8cf'),
      P('fes', 'Festuca azul', 'Festuca glauca', 0.3, 'sol', 'bajo', 'graminea', 8, 'Bolsa 1 L', null, '#8fb3b0'),
      P('sti', 'Pelo de ángel', 'Stipa tenuissima', 0.5, 'sol', 'bajo', 'graminea', 8, 'Bolsa 1 L', null, '#d4c47f'),
      P('hor', 'Hortensia', 'Hydrangea macrophylla', 1.2, 'media', 'alto', 'arbusto', 20, 'Bolsa 5 L', null, '#6f8fd6', 'flor'),
      P('hel', 'Costilla de vaca', 'Blechnum chilense', 0.8, 'sombra', 'alto', 'helecho', 15, 'Bolsa 3 L', null, '#3f7d45'),
      P('chi', 'Chilco', 'Fuchsia magellanica', 1.2, 'media', 'medio', 'arbusto', 20, 'Bolsa 5 L', null, '#b8323f', 'flor'),
      P('pit', 'Pitosporo', 'Pittosporum tobira', 1.5, 'sol', 'medio', 'arbusto', 25, 'Bolsa 10 L', null, '#2f5e3a'),
      P('lan', 'Lantana', 'Lantana camara', 1, 'sol', 'bajo', 'arbusto', 15, 'Bolsa 3 L', null, '#e0a03a', 'flor'),
      P('tom', 'Tomillo', 'Thymus vulgaris', 0.3, 'sol', 'bajo', 'cubresuelo', 5, 'Bolsa 1 L', null, '#9a8fb8'),
      P('aeo', 'Aeonium', 'Aeonium arboreum', 0.5, 'sol', 'bajo', 'suculenta', 8, 'Maceta 14 cm', null, '#6e8f3e'),
      P('tmt', 'Tomate', 'Solanum lycopersicum', 0.6, 'sol', 'alto', 'hortaliza', 10, 'Almácigo', null, '#d4432f'),
      P('dic', 'Dichondra', 'Dichondra repens', 0.4, 'media', 'medio', 'cubresuelo', 5, 'Bandeja', null, '#7fae5c'),
      P('oli', 'Olivo', 'Olea europaea', 3.5, 'sol', 'bajo', 'arbol', 60, 'Maceta 25 L', null, '#8a9a6b'),
      P('qui', 'Quillay', 'Quillaja saponaria', 4, 'sol', 'bajo', 'arbol', 60, 'Bolsa 25 L', null, '#4c6b3c'),
    ],
    mats: {
      rollo: { n: 'Pasto en rollo', u: 'm²', pack: '', packSize: 1, precio: null },
      tierra: { n: 'Tierra de hoja', u: 'm³', pack: 'saco 50 L', packSize: 0.05, precio: null },
      corteza: { n: 'Corteza de pino', u: 'm³', pack: 'saco 50 L', packSize: 0.05, precio: null },
      gravilla: { n: 'Gravilla', u: 'm³', pack: 'saco 25 kg', packSize: 0.0156, precio: null },
      malla: { n: 'Malla antimaleza', u: 'm²', pack: '', packSize: 1, precio: null },
    },
    zmin: { pasto: 6, macizo: 10, gravilla: 6, corteza: 4, terraza: 0, sombra: 0 },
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
  kind: 'plant' | 'mat'
  n: string
  sci?: string
  col?: string
  /** Número de la especie en el plano y la leyenda. */
  code?: number
  def?: PlantDef
  /** Cantidad de plantas, o m²/m³ de material. */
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
  let minP = 0
  for (const pl of p.plants) {
    const c = cat.get(pl.c)
    if (!c) continue
    counts[pl.c] = (counts[pl.c] || 0) + 1
    minP += +c.min || 0
  }
  const areas: Partial<Record<ZoneKind, number>> = {}
  for (const z of p.zones) areas[z.k] = (areas[z.k] || 0) + z.w * z.h
  let minZ = 0
  const need: Partial<Record<MatKey, number>> = {}
  for (const k of Object.keys(areas) as ZoneKind[]) {
    const a = areas[k]!
    minZ += a * (+s.zmin[k] || 0)
    for (const [m, f] of ZK[k].mats) need[m] = (need[m] || 0) + a * f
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
      return { id, kind: 'plant' as const, code: codes.get(id), def: c, n: c.n, sci: c.sci, col: c.col, q, pres: c.fmt, packs: q, precio: c.precio, sub: c.precio != null ? c.precio * q : null }
    })
    .sort((a, b) => (a.code ?? 0) - (b.code ?? 0))
  const matRows: ShopRow[] = (Object.keys(need) as MatKey[]).map((m) => {
    const d = s.mats[m]
    const q = need[m]!
    const packs = d.pack ? Math.ceil(q / d.packSize) : Math.ceil(q)
    return { id: m, kind: 'mat' as const, n: d.n, q, u: d.u, pres: d.pack ? `${packs} × ${d.pack}` : `${packs} ${d.u}`, packs, precio: d.precio, sub: d.precio != null ? d.precio * packs : null }
  })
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
  const workArea = (Object.keys(areas) as ZoneKind[]).filter((k) => !ZK[k].overlay && k !== 'terraza').reduce((a, k) => a + areas[k]!, 0)
  return { codes, counts, minP, minZ, hours, auto, lab, areas, workArea, plantRows, matRows, known, missing, work, subtotal, abono, total: subtotal - abono, nPlants: p.plants.length }
}
export type Calc = ReturnType<typeof calc>

export interface Warning { id: string; t: string }

export function warnings(p: ProjectData, s: Settings): Warning[] {
  const cat = new Map(s.plants.map((c) => [c.id, c]))
  const out: Warning[] = []
  const shade = p.zones.filter((z) => z.k === 'sombra')
  const terr = p.zones.filter((z) => z.k === 'terraza')
  const inZ = (pl: Plant, z: Zone) => pl.x >= z.x && pl.x <= z.x + z.w && pl.y >= z.y && pl.y <= z.y + z.h
  for (const pl of p.plants) {
    const c = cat.get(pl.c)
    if (!c) continue
    const sh = shade.some((z) => inZ(pl, z))
    if (c.luz === 'sol' && sh) out.push({ id: pl.id, t: `${c.n} necesita sol y quedó en la zona de sombra.` })
    if (c.luz === 'sombra' && !sh) out.push({ id: pl.id, t: `${c.n} es de sombra y quedó a pleno sol.` })
    if (c.tipo !== 'arbol' && terr.some((z) => inZ(pl, z))) out.push({ id: pl.id, t: `${c.n} quedó sobre la terraza.` })
    if (pl.x < 0 || pl.y < 0 || pl.x > p.w || pl.y > p.h) out.push({ id: pl.id, t: `${c.n} quedó fuera del jardín.` })
  }
  for (let i = 0; i < p.plants.length; i++)
    for (let j = i + 1; j < p.plants.length; j++) {
      const a = p.plants[i], b = p.plants[j]
      const ca = cat.get(a.c), cb = cat.get(b.c)
      if (!ca || !cb || (ca.tipo === 'arbol') !== (cb.tipo === 'arbol')) continue
      if (Math.hypot(a.x - b.x, a.y - b.y) < ((ca.d + cb.d) / 2) * 0.6)
        out.push({ id: b.id, t: `${ca.n} y ${cb.n} están muy juntas: al crecer se taparán.` })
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
    for (const r of c.matRows) t += `• ${r.n}: ${r.pres}\n`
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
