import { esHuerto, formaOf, type Etapa, type PlantDef, type ProjectData, type Rango, type Riego, type Settings } from './shared.ts'
import type { Vista } from './glyphs.ts'

// El año del jardín: qué hace cada planta en cada mes. El año se cuenta de julio a junio, para que
// la temporada de verano quede entera y no partida en enero.

export const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
export const MES3 = MESES.map((m) => m[0].toUpperCase() + m.slice(1, 3))
/** Meses en el orden de la temporada: 7, 8 … 12, 1 … 6. */
export const TEMPORADA = Array.from({ length: 12 }, (_, i) => ((i + 6) % 12) + 1)

/** Un momento del año como posición en la temporada: 0 = 1 de julio, 12 = 30 de junio. */
export const posDe = (mes: number) => (((mes - 7) % 12) + 12) % 12
/** De posición a mes con decimales: 7,5 = mediados de julio. */
export const mesDe = (pos: number) => ((((pos + 6) % 12) + 12) % 12) + 1
export function posHoy(d = new Date()) {
  const dias = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()
  return posDe(d.getMonth() + 1) + (d.getDate() - 0.5) / dias
}
export function fechaDe(pos: number) {
  const m = mesDe(Math.min(pos, 11.99)), n = Math.floor(m), dias = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][n - 1]
  return `${Math.min(dias, Math.floor((m - n) * dias) + 1)} de ${MESES[n - 1]}`
}
export const ESTACIONES = ['verano', 'otoño', 'invierno', 'primavera'] as const
export function estacionDe(mes: number): 0 | 1 | 2 | 3 {
  const m = Math.floor(mes)
  return m === 12 || m <= 2 ? 0 : m <= 5 ? 1 : m <= 8 ? 2 : 3
}

/** Meses que han pasado desde el inicio del mes a hasta el momento m. */
const desde = (m: number, a: number) => (((m - a) % 12) + 12) % 12
export const largo = (r: Rango) => ((r[1] - r[0] + 12) % 12) + 1
export const en = (r: Rango | undefined, m: number) => !!r && desde(m, r[0]) < largo(r)

export const esAnual = (c: PlantDef) => c.anual ?? (c.tipo === 'anual' || (c.tipo === 'hortaliza' && !c.perenne))
/** Se seca y rebrota desde la raíz: en invierno no se ve. */
const seEsconde = (c: PlantDef) => !!c.cad && ['perenne', 'helecho', 'hortaliza', 'aromatica'].includes(c.tipo) && formaOf(c) !== 'arbusto'

export interface Estado {
  e: 'vacio' | 'almacigo' | 'reposo' | 'crece' | 'plena'
  /** Tamaño respecto del adulto, de 0 a 1. */
  t: number
  vista: Vista
  cosecha: boolean
  flor: boolean
}
const nada = (e: Estado['e']): Estado => ({ e, t: 0, vista: {}, cosecha: false, flor: false })
const suave = (x: number) => 1 - (1 - x) ** 2

/** Cómo está una planta en el mes m (con decimales: 10,5 = mediados de octubre). */
export function estadoDe(c: PlantDef, m: number): Estado {
  const cal = c.cal ?? {}
  const flo = cal.flo ? en(cal.flo, m) : !esHuerto(c) && !cal.cos
  if (esAnual(c)) {
    const ini = cal.tra?.[0] ?? cal.sie?.[0], fin = cal.cos ?? cal.flo
    if (!ini || !fin) return { e: 'plena', t: 1, vista: {}, cosecha: false, flor: false }
    const total = desde(fin[1] + 1, ini) || 12
    const crece = Math.max(0.8, desde(fin[0], ini) || 1)
    const k = desde(m, ini)
    if (k >= total) return nada(en(cal.alm, m) ? 'almacigo' : 'vacio')
    const listo = k >= crece
    const t = 0.2 + 0.8 * suave(Math.min(1, k / crece))
    const flor = cal.flo ? flo : k > crece * 0.6 && !listo
    return { e: listo ? 'plena' : 'crece', t, vista: { flor, fruto: listo }, cosecha: listo && !!cal.cos, flor: !!cal.flo && flo }
  }
  if (c.tipo === 'bulbo' && cal.flo) {
    const ini = cal.flo[0] - 2, total = largo(cal.flo) + 4, k = desde(m, ini)
    if (k >= total) return nada('reposo')
    return { e: k < 1.6 ? 'crece' : 'plena', t: Math.min(1, 0.35 + k * 0.35), vista: { flor: flo }, cosecha: false, flor: flo }
  }
  let hoja: Vista['hoja'] = 'verde', t = 1
  if (c.cad) {
    if (m >= 6 && m < 8.7) hoja = 'desnuda'
    else if (m >= 4.4 && m < 6) hoja = 'otono'
    else if (m >= 8.7 && m < 9.8) [hoja, t] = ['brote', 0.94]
    if (hoja === 'desnuda' && seEsconde(c)) return nada('reposo')
  }
  const cos = en(cal.cos, m)
  // Una planta de hojas se cosecha sin que cambie su dibujo; en un frutal, se ve la fruta.
  return { e: 'plena', t, vista: { flor: flo, fruto: cal.cos ? cos : true, hoja }, cosecha: cos, flor: !!cal.flo && flo }
}

export const ETAPA: Record<Etapa, { n: string; corto: string; col: string; verbo: string }> = {
  alm: { n: 'Almácigo', corto: 'Almácigo', col: '#c9ddb0', verbo: 'Hacer almácigos' },
  sie: { n: 'Siembra directa', corto: 'Siembra', col: '#9cc46b', verbo: 'Sembrar directo' },
  tra: { n: 'Plantación', corto: 'Plantar', col: '#4c8c4a', verbo: 'Plantar o trasplantar' },
  cos: { n: 'Cosecha', corto: 'Cosecha', col: '#cf5230', verbo: 'Cosechar' },
  flo: { n: 'Floración', corto: 'Flor', col: '#d678b2', verbo: 'En flor' },
  pod: { n: 'Poda', corto: 'Poda', col: '#8a6b4c', verbo: 'Podar' },
  abo: { n: 'Abono', corto: 'Abono', col: '#d9a62e', verbo: 'Abonar' },
}
export const ETAPAS = Object.keys(ETAPA) as Etapa[]
/** Una planta del huerto se sigue por siembra y cosecha; una del jardín, por flor y poda. */
export const etapasDe = (c: PlantDef): Etapa[] => ETAPAS.filter((e) => c.cal?.[e] && (e !== 'tra' || esAnual(c) || esHuerto(c)))

/** Tramos de un rango en la temporada julio–junio, de 0 a 12. Se parte en dos si cruza junio. */
export function tramos(r: Rango): [number, number][] {
  const a = posDe(r[0]), l = largo(r)
  return a + l <= 12 ? [[a, a + l]] : [[a, 12], [0, a + l - 12]]
}

export interface Tarea { e: Etapa | 'zona'; t: string; plantas: PlantDef[] }

/** Plantas distintas del proyecto, en el orden de la leyenda. */
export function especies(p: ProjectData, s: Settings): PlantDef[] {
  const cat = new Map(s.plants.map((c) => [c.id, c]))
  return [...new Set(p.plants.map((x) => x.c))].map((id) => cat.get(id)).filter((c): c is PlantDef => !!c)
}

/** Lo que toca hacer en un mes. La floración no es una tarea: se informa aparte. */
export function tareasDe(p: ProjectData, s: Settings, mes: number): Tarea[] {
  const es = especies(p, s)
  const out: Tarea[] = []
  for (const e of ['alm', 'sie', 'tra', 'abo', 'pod', 'cos'] as Etapa[]) {
    const plantas = es.filter((c) => en(c.cal?.[e], mes) && (e !== 'tra' || esAnual(c)))
    if (plantas.length) out.push({ e, t: ETAPA[e].verbo, plantas })
  }
  const hay = (k: string) => p.zones.some((z) => z.k === k)
  const z = (cond: boolean, t: string) => cond && out.push({ e: 'zona', t, plantas: [] })
  z(hay('bancal') && (mes === 8 || mes === 2), 'Agregar compost a los bancales antes de volver a plantar')
  z(hay('pasto') && (mes >= 9 || mes <= 4), mes === 12 || mes <= 2 ? 'Cortar el pasto alto, a unos 5 cm' : 'Cortar el pasto')
  z(hay('pasto') && (mes === 9 || mes === 3), 'Abonar el pasto y resembrar los claros')
  z((hay('macizo') || hay('corteza')) && mes === 10, 'Reponer la corteza antes del calor')
  z(es.some((c) => c.hel) && mes >= 5 && mes <= 8, 'Cubrir las plantas delicadas las noches de helada')
  z(mes === 9, 'Revisar el riego y limpiar los goteros')
  return out
}
export const enFlor = (p: ProjectData, s: Settings, mes: number) => especies(p, s).filter((c) => !esHuerto(c) && en(c.cal?.flo, mes))

/** "Qué hacer ahora": todo lo de este mes y, de los siguientes, solo lo que empieza. */
export function proximas(p: ProjectData, s: Settings, mes: number, n = 2): { mes: number; tareas: Tarea[] }[] {
  const out: { mes: number; tareas: Tarea[] }[] = []
  for (let i = 0; i < 12 && out.length < n; i++) {
    const m = ((mes - 1 + i) % 12) + 1
    let tareas = tareasDe(p, s, m)
    if (i) {
      const antes = new Set(tareasDe(p, s, m === 1 ? 12 : m - 1).map((t) => t.t))
      tareas = tareas
        .map((t) => (t.e === 'zona' ? t : { ...t, plantas: t.plantas.filter((c) => { const r = c.cal?.[t.e as Etapa]; return r?.[0] === m && largo(r) < 12 }) }))
        .filter((t) => (t.e === 'zona' ? !antes.has(t.t) : t.plantas.length))
    }
    if (tareas.length) out.push({ mes: m, tareas })
  }
  return out
}

/** Qué plantar donde estaba un cultivo que termina: algo de otra familia que se plante por esas fechas. */
export function sucesores(c: PlantDef, s: Settings, n = 3): { mes: number; plantas: PlantDef[] } | null {
  if (!esAnual(c) || !esHuerto(c) || !c.cal?.cos) return null
  const mes = (c.cal.cos[1] % 12) + 1
  const sirve = s.plants.filter((o) => o.id !== c.id && o.tipo === 'hortaliza' && esAnual(o) && o.fam !== c.fam && o.d <= Math.max(0.6, c.d * 1.2))
  const plantas = sirve
    .map((o) => {
      const r = o.cal?.tra ?? o.cal?.sie
      // Cuanto antes se pueda plantar, mejor; y que quede margen antes de que cierre la ventana.
      return { o, espera: r ? (en(r, mes) ? 0 : desde(r[0], mes)) : 99, margen: r ? desde(r[1] + 1, mes) : 0 }
    })
    .filter((x) => x.espera <= 2)
    .sort((a, b) => a.espera - b.espera || b.margen - a.margen)
  // Una por familia, para dar opciones distintas.
  const fam = new Set<string>(), out: PlantDef[] = []
  for (const { o } of plantas) {
    if (out.length >= n || (o.fam && fam.has(o.fam))) continue
    if (o.fam) fam.add(o.fam)
    out.push(o)
  }
  return out.length ? { mes, plantas: out } : null
}

export function rangoTexto(r: Rango) {
  if (largo(r) === 12) return 'todo el año'
  return r[0] === r[1] ? MESES[r[0] - 1] : `${MESES[r[0] - 1]} a ${MESES[r[1] - 1]}`
}

const POR_RIEGO: Record<Riego, string> = {
  bajo: 'Riega a fondo y deja secar bien la tierra entre riegos.',
  medio: 'Riega cuando los primeros centímetros de tierra estén secos.',
  alto: 'Mantén la tierra húmeda, sin que se encharque.',
}
/** Indicaciones de cuidado: las propias de la planta o, si no tiene, unas generales según lo que es. */
export function cuidados(c: PlantDef): string[] {
  const propias = (c.cui ?? '').split('\n').map((l) => l.trim()).filter(Boolean)
  const out = [...propias]
  if (!out.length) {
    out.push(POR_RIEGO[c.riego])
    if (c.tipo === 'graminea') out.push('Córtala a ras a fines de invierno, antes de que rebrote.')
    else if (c.tipo === 'suculenta') out.push('Que nunca se le junte agua en el centro ni en la base.')
    else if (c.tipo === 'helecho') out.push('Saca las hojas secas desde la base a la salida del invierno.')
    else if (c.tipo === 'bulbo') out.push('Deja que las hojas se sequen solas después de la flor: así guarda energía.')
    else if (c.tipo === 'anual' || (c.tipo === 'perenne' && c.cal?.flo)) out.push('Corta las flores secas para que siga floreciendo.')
    else if (c.tipo === 'arbol') out.push('Riégalo a fondo los dos primeros veranos, hasta que eche raíces.')
  }
  if (c.tutor && !propias.some((l) => /tutor|malla/i.test(l))) out.push('Afírmala a su tutor a medida que crece.')
  if (c.hel && !propias.some((l) => /helad|frío/i.test(l))) out.push('Protégela de las heladas.')
  if (c.tox && !propias.some((l) => /tóxic/i.test(l))) out.push('Puede ser tóxica si se come: cuidado con niños y mascotas.')
  return out
}
/** Lo de un mes en texto, para mandar por WhatsApp. */
export function pautaTexto(p: ProjectData, s: Settings, mes: number) {
  let t = `*Tu jardín en ${MESES[mes - 1]}*\n`
  for (const x of tareasDe(p, s, mes)) t += `\n• ${x.t}${x.plantas.length ? `: ${x.plantas.map((c) => c.n).join(', ')}` : ''}`
  const e = estacionDe(mes)
  t += '\n\n*Riego*'
  for (const r of ['alto', 'medio', 'bajo'] as Riego[]) {
    const ps = especies(p, s).filter((c) => c.riego === r)
    if (ps.length) t += `\n• ${ps.map((c) => c.n).join(', ')}: ${s.riego[r][e]}`
  }
  return t
}
