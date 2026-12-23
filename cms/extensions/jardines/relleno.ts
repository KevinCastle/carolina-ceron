import { altoOf, areaZona, conPlantas, enZona, esArbol, uid, type Plant, type PlantDef, type ProjectData, type Settings, type Zone } from './shared.ts'
import { rng, seedOf } from './glyphs.ts'

// Llenar una zona: en hileras si es un bancal o macetero, en manchas naturales si es un macizo.

export interface Mezcla { id: string; n: string; huerto?: boolean; plantas: [string, number][] }
/** Combinaciones listas. El número es la parte de la superficie que ocupa cada planta. */
export const MEZCLAS: Mezcla[] = [
  { id: 'verano', n: 'Huerto de verano', huerto: true, plantas: [['tmt', 4], ['alb', 1], ['pimn', 2], ['pov', 2], ['tag', 0.6]] },
  { id: 'invierno', n: 'Huerto de invierno', huerto: true, plantas: [['repo', 3], ['hab', 2], ['acel', 1.5], ['zan', 1], ['ajo', 0.7]] },
  { id: 'ensaladas', n: 'Ensaladas', huerto: true, plantas: [['lec', 2], ['lem', 1.5], ['rucu', 1], ['rab', 0.7], ['cebn', 0.7]] },
  { id: 'cocina', n: 'Hierbas de cocina', huerto: true, plantas: [['salv', 2], ['ore', 1.5], ['tom', 1], ['cib', 1]] },
  { id: 'medit', n: 'Mediterráneo, poca agua', plantas: [['lav', 3], ['sti', 2], ['gau', 2], ['nep', 1.5], ['fes', 0.8]] },
  { id: 'nativo', n: 'Nativo chileno', plantas: [['bac', 3], ['mal', 2.5], ['coi', 1.5], ['hua', 1], ['als', 1.5]] },
  { id: 'sombra', n: 'Sombra fresca', plantas: [['hor', 3], ['hel', 2.5], ['hos', 1.5], ['hele', 1], ['lir2', 1]] },
  { id: 'rosas', n: 'Rosas y lavandas', plantas: [['ros', 3], ['rob', 2], ['lav', 2], ['nep', 1.5]] },
  { id: 'abejas', n: 'Abejas y picaflores', plantas: [['sam', 2], ['ver', 1.5], ['ech', 1.5], ['rud', 1.2], ['aca', 1]] },
  { id: 'secano', n: 'Suculentas', plantas: [['alo', 2], ['aeo', 1.5], ['aeop', 1], ['doc', 1], ['ecv', 0.5]] },
]

const MAX = 400
const JUNTO = 0.83
const red = (v: number) => Math.round(v * 100) / 100

/** Plantas nuevas para lo que quede libre de la zona. No toca las que ya están. */
export function llenar(z: Zone, items: { def: PlantDef; peso: number }[], data: ProjectData, s: Settings): Plant[] {
  const cat = new Map(s.plants.map((c) => [c.id, c]))
  const arbolado = items.some((i) => esArbol(i.def))
  const ocupadas = data.plants
    .filter((p) => cat.has(p.c) && esArbol(cat.get(p.c)!) === arbolado)
    .map((p) => ({ x: p.x, y: p.y, d: cat.get(p.c)!.d }))
  // Lo que está sobre la zona (un macetero en un macizo) no se planta encima.
  const encima = data.zones.filter((o) => o.id !== z.id && (o.k === 'bancal' || o.k === 'macetero' || o.k === 'casa' || o.k === 'agua') && z.k !== 'macetero' && z.k !== 'bancal')
  const out: Plant[] = []
  const cabe = (x: number, y: number, d: number, k: number) =>
    enZona({ x, y }, z) && !encima.some((o) => enZona({ x, y }, o)) && !ocupadas.some((o) => Math.hypot(o.x - x, o.y - y) < ((o.d + d) / 2) * k)
  const pon = (def: PlantDef, x: number, y: number) => {
    x = red(x)
    y = red(y)
    out.push({ id: uid(), c: def.id, x, y })
    ocupadas.push({ x, y, d: def.d })
  }
  const total = items.reduce((a, i) => a + i.peso, 0) || 1

  if (z.k === 'macizo' && items.length > 1) {
    // Manchas: cada especie se agrupa en torno a uno o dos centros, las grandes primero.
    const rnd = rng(seedOf(z.id + items.map((i) => i.def.id).join('')))
    for (const { def, peso } of [...items].sort((a, b) => b.def.d - a.def.d)) {
      const meta = Math.max(1, Math.round(((areaZona(z) * peso) / total / (def.d * def.d)) * 0.95))
      const grupos = Array.from({ length: Math.max(1, Math.round(meta / 6)) }, () => [z.x + rnd() * z.w, z.y + rnd() * z.h])
      const m = Math.min(def.d * 0.42, z.w / 2, z.h / 2)
      let n = 0
      for (let i = 0; i < meta * 60 && n < meta && out.length < MAX; i++) {
        const g = grupos[i % grupos.length], abre = 0.3 + (i / (meta * 60)) * 2.2
        const x = Math.min(z.x + z.w - m, Math.max(z.x + m, g[0] + (rnd() - 0.5) * z.w * abre))
        const y = Math.min(z.y + z.h - m, Math.max(z.y + m, g[1] + (rnd() - 0.5) * z.h * abre))
        if (!cabe(x, y, def.d, 0.86)) continue
        pon(def, x, y)
        n++
      }
    }
    return out
  }

  // Hileras: la zona se reparte en franjas a lo largo, una por especie.
  const horizontal = z.w >= z.h
  const L = horizontal ? z.w : z.h, A = horizontal ? z.h : z.w
  // Hileras de cada especie: al menos una, y de a una más a la que esté más lejos de su parte.
  const paso = items.map((i) => i.def.d * JUNTO)
  const hileras = items.map(() => 0)
  let libre = L + 0.02
  items.forEach((_, i) => {
    if (paso[i] <= libre) {
      hileras[i] = 1
      libre -= paso[i]
    }
  })
  for (;;) {
    let mejor = -1, falta = -Infinity
    items.forEach((it, i) => {
      const f = it.peso / total - (hileras[i] * paso[i]) / L
      if (hileras[i] && paso[i] <= libre && f > falta) [mejor, falta] = [i, f]
    })
    if (mejor < 0) break
    hileras[mejor]++
    libre -= paso[mejor]
  }
  const n = hileras.reduce((x, y) => x + y, 0)
  if (!n) {
    // En un macetero más chico que la planta adulta igual cabe una, al centro.
    const { def } = items[0], x = z.x + z.w / 2, y = z.y + z.h / 2
    if (Math.min(L, A) >= def.d * 0.4 && cabe(x, y, def.d, 0.6)) pon(def, x, y)
    return out
  }
  let u = 0
  items.forEach(({ def }, i) => {
    const na = Math.max(1, Math.floor(A / paso[i] + 0.02))
    for (let k = 0; k < hileras[i]; k++) {
      // Lo que sobra a lo largo se reparte entre todas las hileras.
      const ancho = paso[i] + Math.max(0, libre) / n
      for (let j = 0; j < na && out.length < MAX; j++) {
        const v = ((j + 0.5) * A) / na
        const [x, y] = horizontal ? [z.x + u + ancho / 2, z.y + v] : [z.x + v, z.y + u + ancho / 2]
        if (cabe(x, y, def.d, JUNTO * 0.94)) pon(def, x, y)
      }
      u += ancho
    }
  })
  return out
}

export interface Uso { def: PlantDef; n: number; m2: number }
/** Cuánto ocupa cada especie dentro de una zona, para la barra de espacio. */
export function usoZona(z: Zone, data: ProjectData, s: Settings): { usos: Uso[]; total: number; area: number } {
  const cat = new Map(s.plants.map((c) => [c.id, c]))
  const dentro = conPlantas(z.k) ? data.plants.filter((p) => cat.has(p.c) && !esArbol(cat.get(p.c)!) && enZona(p, z)) : []
  const m = new Map<string, Uso>()
  for (const p of dentro) {
    const def = cat.get(p.c)!
    const u = m.get(p.c) ?? { def, n: 0, m2: 0 }
    u.n++
    // En hileras cada planta ocupa un cuadrado, algo menor que su diámetro adulto.
    u.m2 += (def.d * JUNTO) ** 2
    m.set(p.c, u)
  }
  const usos = [...m.values()].sort((a, b) => altoOf(b.def) - altoOf(a.def))
  return { usos, total: usos.reduce((a, u) => a + u.m2, 0), area: areaZona(z) }
}
