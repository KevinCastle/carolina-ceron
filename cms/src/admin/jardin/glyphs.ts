import { formaOf, type Forma, type PlantDef } from '../../shared/jardin.ts'

// Dibujos de plantas para el plano, vistos desde arriba como en un plano de paisajismo.
// Cada uno ocupa el diámetro adulto (radio r, centrado en 0,0) y se arma con el color
// de la planta. "seed" varía un poco cada ejemplar para que no se vean todos iguales.
// Devuelven SVG como texto: los colores ya vienen validados (#rrggbb) y el resto son números.

const f = (n: number) => +n.toFixed(3)

function hex(c: string): [number, number, number] {
  const n = parseInt(/^#[0-9a-f]{6}$/i.test(c) ? c.slice(1) : '5e8a68', 16)
  return [n >> 16, (n >> 8) & 255, n & 255]
}
export function mix(a: string, b: string, t: number): string {
  const x = hex(a), y = hex(b)
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('')
}

/** Generador pseudoaleatorio con semilla: el mismo ejemplar se dibuja siempre igual. */
function rng(seed: number) {
  let s = (seed % 2147483646) + 1
  return () => (s = (s * 16807) % 2147483647) / 2147483647
}
export function seedOf(id: string): number {
  let h = 7
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0
  return h
}

const STROKE = 'vector-effect="non-scaling-stroke"'
const shadow = (r: number) => `<circle cx="${f(r * 0.1)}" cy="${f(r * 0.14)}" r="${f(r)}" fill="rgba(20,30,20,.18)"/>`
const glint = (r: number) => `<circle cx="${f(-r * 0.3)}" cy="${f(-r * 0.32)}" r="${f(r * 0.38)}" fill="#fff" fill-opacity=".18"/>`
const at = (a: number, d: number) => [Math.cos(a) * d, Math.sin(a) * d]

/** Hoja o brizna: forma aguzada desde el centro hasta la punta. */
function blade(a: number, len: number, w: number, bend = 0) {
  const [tx, ty] = at(a + bend, len)
  const [mx, my] = at(a + bend / 2, len * 0.5)
  const [px, py] = at(a + Math.PI / 2, w)
  return `M0 0Q${f(mx + px)} ${f(my + py)} ${f(tx)} ${f(ty)}Q${f(mx - px)} ${f(my - py)} 0 0Z`
}

/** Mancha de follaje: círculos superpuestos dibujados dos veces, para que solo quede el borde exterior. */
function cloud(r: number, fill: string, edge: string, lobes: number, rnd: () => number, k = 1) {
  const cs: [number, number, number][] = []
  for (let i = 0; i < lobes; i++) {
    const a = (i / lobes) * Math.PI * 2 + rnd() * 0.5
    const [x, y] = at(a, r * (0.5 + rnd() * 0.08) * k)
    cs.push([x, y, r * (0.44 + rnd() * 0.08) * k])
  }
  cs.push([0, 0, r * 0.6 * k])
  const c = (s: string) => cs.map(([x, y, rr]) => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(rr)}" ${s}/>`).join('')
  return c(`fill="${edge}" stroke="${edge}" stroke-width="2" ${STROKE}`) + c(`fill="${fill}"`)
}

const DRAW: Record<Forma, (r: number, c: string, rnd: () => number) => string> = {
  arbol(r, c) {
    const dk = mix(c, '#000000', 0.38)
    let s = ''
    for (let i = 0; i < 9; i++) {
      const [x, y] = at((i / 9) * Math.PI * 2, r * 0.66)
      s += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r * 0.36)}" fill="${c}" stroke="${dk}" stroke-width="1" ${STROKE}/>`
    }
    s += `<circle r="${f(r * 0.72)}" fill="${c}"/>`
    s += `<circle r="${f(r * 0.48)}" fill="none" stroke="${dk}" stroke-opacity=".35" stroke-width="1" stroke-dasharray="3 3" ${STROKE}/>`
    return s + `<circle r="${f(r * 0.07)}" fill="${dk}"/>`
  },

  arbusto(r, c, rnd) {
    const dk = mix(c, '#000000', 0.4)
    let s = cloud(r, c, dk, 7, rnd)
    // Textura de hojas: pequeños arcos oscuros.
    for (let i = 0; i < 6; i++) {
      const [x, y] = at(rnd() * Math.PI * 2, r * (0.15 + rnd() * 0.45))
      s += `<path d="M${f(x - r * 0.1)} ${f(y)}q${f(r * 0.1)} ${f(-r * 0.09)} ${f(r * 0.2)} 0" fill="none" stroke="${dk}" stroke-opacity=".45" stroke-width="1" ${STROKE}/>`
    }
    return s
  },

  flor(r, c, rnd) {
    const leaf = mix(c, '#4f7d43', 0.72)
    let s = cloud(r, leaf, mix(leaf, '#000000', 0.38), 6, rnd, 0.95)
    const n = Math.max(6, Math.round(6 + r * 6))
    for (let i = 0; i < n; i++) {
      const [x, y] = at((i / n) * Math.PI * 2 + rnd(), r * (0.2 + rnd() * 0.55))
      const fr = r * (0.12 + rnd() * 0.05)
      s += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(fr)}" fill="${c}" stroke="${mix(c, '#000000', 0.3)}" stroke-width="1" ${STROKE}/>`
      s += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(fr * 0.35)}" fill="${mix(c, '#ffffff', 0.6)}"/>`
    }
    return s
  },

  graminea(r, c, rnd) {
    const dk = mix(c, '#000000', 0.35)
    let s = `<circle r="${f(r * 0.85)}" fill="rgba(20,30,20,.10)"/>`
    const n = 16
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rnd() * 0.3
      s += `<path d="${blade(a, r * (0.82 + rnd() * 0.18), r * 0.07, (rnd() - 0.5) * 0.5)}" fill="${i % 2 ? c : mix(c, '#ffffff', 0.2)}" stroke="${dk}" stroke-width=".8" ${STROKE}/>`
    }
    return s + `<circle r="${f(r * 0.12)}" fill="${dk}"/>`
  },

  helecho(r, c, rnd) {
    const dk = mix(c, '#000000', 0.4)
    let s = `<circle r="${f(r * 0.9)}" fill="rgba(20,30,20,.12)"/>`
    const n = 7
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rnd() * 0.35
      const len = r * (0.88 + rnd() * 0.12)
      s += `<path d="${blade(a, len, r * 0.17, 0.25)}" fill="${c}" stroke="${dk}" stroke-width="1" ${STROKE}/>`
      // Nervio central y pínulas.
      const [tx, ty] = at(a + 0.25, len)
      s += `<path d="M0 0L${f(tx * 0.92)} ${f(ty * 0.92)}" stroke="${dk}" stroke-width="1" ${STROKE}/>`
      for (let k = 1; k <= 4; k++) {
        const d = len * (k / 5)
        const [bx, by] = at(a + 0.25 * (k / 5), d)
        const w = r * 0.13 * (1 - k / 6)
        for (const side of [1, -1]) {
          const [ex, ey] = at(a + 0.25 * (k / 5) + side * 1.0, w)
          s += `<path d="M${f(bx)} ${f(by)}l${f(ex)} ${f(ey)}" stroke="${dk}" stroke-opacity=".6" stroke-width="1" ${STROKE}/>`
        }
      }
    }
    return s
  },

  cubresuelo(r, c, rnd) {
    const dk = mix(c, '#000000', 0.35)
    let s = `<circle r="${f(r)}" fill="${mix(c, '#4f7d43', 0.5)}" fill-opacity=".35"/>`
    const n = Math.max(10, Math.round(14 + r * 10))
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2
      const d = Math.sqrt(rnd()) * r * 0.82
      const [x, y] = at(a, d)
      s += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r * (0.1 + rnd() * 0.08))}" fill="${i % 3 ? c : mix(c, '#ffffff', 0.25)}" stroke="${dk}" stroke-width=".8" ${STROKE}/>`
    }
    return s
  },

  suculenta(r, c, rnd) {
    const dk = mix(c, '#000000', 0.35)
    const lt = mix(c, '#ffffff', 0.3)
    let s = ''
    const o = rnd() * Math.PI
    for (let i = 0; i < 10; i++) s += `<path d="${blade(o + (i / 10) * Math.PI * 2, r, r * 0.24)}" fill="${c}" stroke="${dk}" stroke-width="1" ${STROKE}/>`
    for (let i = 0; i < 7; i++) s += `<path d="${blade(o + 0.3 + (i / 7) * Math.PI * 2, r * 0.62, r * 0.18)}" fill="${lt}" stroke="${dk}" stroke-width="1" ${STROKE}/>`
    return s + `<circle r="${f(r * 0.14)}" fill="${mix(c, '#ffffff', 0.5)}" stroke="${dk}" stroke-width="1" ${STROKE}/>`
  },

  hortaliza(r, c, rnd) {
    const leaf = '#4f8a3e'
    const dk = mix(leaf, '#000000', 0.38)
    let s = ''
    const o = rnd() * Math.PI
    for (let i = 0; i < 6; i++) {
      const a = o + (i / 6) * Math.PI * 2
      s += `<path d="${blade(a, r * 0.95, r * 0.32, 0.15)}" fill="${i % 2 ? leaf : mix(leaf, '#ffffff', 0.15)}" stroke="${dk}" stroke-width="1" ${STROKE}/>`
      const [x1, y1] = at(a + 0.08, r * 0.85)
      s += `<path d="M0 0L${f(x1)} ${f(y1)}" stroke="${dk}" stroke-opacity=".5" stroke-width="1" ${STROKE}/>`
    }
    // El fruto, con el color de la planta.
    for (let i = 0; i < 4; i++) {
      const [x, y] = at(o + 0.5 + (i / 4) * Math.PI * 2, r * 0.42)
      s += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r * 0.15)}" fill="${c}" stroke="${mix(c, '#000000', 0.35)}" stroke-width="1" ${STROKE}/>`
      s += `<circle cx="${f(x - r * 0.04)}" cy="${f(y - r * 0.04)}" r="${f(r * 0.04)}" fill="#fff" fill-opacity=".6"/>`
    }
    return s
  },
}

/** SVG de una planta de radio r, centrada en 0,0. */
export function plantGlyph(def: Pick<PlantDef, 'tipo' | 'forma' | 'col'>, r: number, seed = 1): string {
  const rnd = rng(seed)
  const rot = Math.round(rnd() * 360)
  const forma = formaOf(def)
  // La sombra va fuera del giro, para que la luz venga siempre del mismo lado.
  const sh = forma === 'graminea' || forma === 'helecho' || forma === 'cubresuelo' ? '' : shadow(forma === 'suculenta' ? r * 0.95 : r)
  const gl = forma === 'arbol' || forma === 'arbusto' ? glint(r) : ''
  return `${sh}<g transform="rotate(${rot})">${DRAW[forma](r, def.col, rnd)}</g>${gl}`
}
