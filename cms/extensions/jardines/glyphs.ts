import { altoOf, formaOf, type Forma, type PlantDef } from './shared.ts'

// Dibujos de plantas vistas desde arriba, como en una lámina de paisajismo pintada a mano.
// Cada uno ocupa el diámetro adulto (radio r, centrado en 0,0). Las hojas se reparten en tonos
// según por dónde llega la luz (arriba a la izquierda) y cada tono es un solo trazo, para que
// cientos de plantas sigan siendo livianas. "seed" varía cada ejemplar.
// Devuelven SVG como texto: los colores vienen validados (#rrggbb) y el resto son números.

/** Cómo está la planta en un momento del año. Sin esto se dibuja en su mejor momento. */
export interface Vista {
  flor?: boolean
  fruto?: boolean
  hoja?: 'verde' | 'otono' | 'desnuda' | 'brote'
}
type Def = Pick<PlantDef, 'tipo' | 'forma' | 'col' | 'hoja' | 'acento' | 'flor' | 'otono' | 'alto'>
type Rnd = () => number
interface Pinta { hoja: string; flor: string | null; fruto: string | null; pleno: string }

const TAU = Math.PI * 2
const f = (n: number) => +n.toFixed(3)

function hex(c: string): [number, number, number] {
  const n = parseInt(/^#[0-9a-f]{6}$/i.test(c) ? c.slice(1) : '5e8a68', 16)
  return [n >> 16, (n >> 8) & 255, n & 255]
}
export function mix(a: string, b: string, t: number): string {
  const x = hex(a), y = hex(b)
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('')
}
/** Sombra y luz con temperatura: las sombras tiran a azul verdoso y las luces a amarillo. */
const osc = (c: string, t: number) => mix(c, '#12291f', t)
const cla = (c: string, t: number) => mix(c, '#fdf6c8', t)

/** Generador pseudoaleatorio con semilla: el mismo ejemplar se dibuja siempre igual. */
export function rng(seed: number): Rnd {
  let s = (seed % 2147483646) + 1
  return () => (s = (s * 16807) % 2147483647) / 2147483647
}
export function seedOf(id: string): number {
  let h = 7
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0
  return h
}

// --- Trazos -------------------------------------------------------------------

const T = (d: string, fill: string, extra = '') => (d ? `<path d="${d}" fill="${fill}"${extra}/>` : '')
const linea = (d: string, color: string, w: number, op = 1) =>
  d ? `<path d="${d}" fill="none" stroke="${color}" stroke-width="${f(w)}" stroke-linecap="round"${op < 1 ? ` stroke-opacity="${op}"` : ''}/>` : ''
const punto = (x: number, y: number, r: number) => `M${f(x - r)} ${f(y)}a${f(r)} ${f(r)} 0 1 0 ${f(r * 2)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-r * 2)} 0Z`
const at = (a: number, d: number): [number, number] => [Math.cos(a) * d, Math.sin(a) * d]

/** Hoja aguzada que nace en (x, y) con ángulo a; bend la curva. */
function hojaD(x: number, y: number, a: number, len: number, w: number, bend = 0) {
  const [tx, ty] = at(a + bend, len)
  const [mx, my] = at(a + bend * 0.3, len * 0.5)
  const [px, py] = at(a + Math.PI / 2, w)
  return `M${f(x)} ${f(y)}Q${f(x + mx + px)} ${f(y + my + py)} ${f(x + tx)} ${f(y + ty)}Q${f(x + mx - px)} ${f(y + my - py)} ${f(x)} ${f(y)}Z`
}
/** Contorno orgánico cerrado, para la masa de una copa o una hoja ondulada. */
function contorno(x: number, y: number, r: number, rnd: Rnd, puntas = 11, amp = 0.12) {
  const o = rnd() * TAU
  const ps = Array.from({ length: puntas }, (_, i) => {
    const [px, py] = at(o + (i / puntas) * TAU, r * (1 - amp + rnd() * amp * 2 * 0.5))
    return [x + px, y + py]
  })
  const mid = (a: number[], b: number[]) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
  let [mx, my] = mid(ps[puntas - 1], ps[0])
  let d = `M${f(mx)} ${f(my)}`
  for (let i = 0; i < puntas; i++) {
    ;[mx, my] = mid(ps[i], ps[(i + 1) % puntas])
    d += `Q${f(ps[i][0])} ${f(ps[i][1])} ${f(mx)} ${f(my)}`
  }
  return d + 'Z'
}

/** Reparte trazos en tres tonos según la luz que les llega y los devuelve de oscuro a claro. */
function tonos(col: string, fuerza = 1) {
  const c = ['', '', '']
  return {
    add(x: number, y: number, r: number, rnd: Rnd, d: string) {
      const l = -(x + y) / (r * 1.5) + (rnd() - 0.5) * 1.1
      c[l < -0.3 ? 0 : l < 0.34 ? 1 : 2] += d
    },
    svg: () => T(c[0], osc(col, 0.24 * fuerza)) + T(c[1], col) + T(c[2], cla(col, 0.3 * fuerza)),
  }
}

/** Masa de hojas: base oscura con el contorno y hojas repartidas encima. */
function follaje(r: number, col: string, rnd: Rnd, o: { n?: number; largo?: number; ancho?: number; puntas?: number; amp?: number; cx?: number; cy?: number; base?: number } = {}) {
  const { largo = 0.27, ancho = 0.095, puntas = 11, amp = 0.18, cx = 0, cy = 0, base = 0.42 } = o
  const n = o.n ?? Math.round(48 + Math.min(r, 2) * 26)
  const t = tonos(col)
  for (let i = 0; i < n; i++) {
    const a = i * 2.39996 + rnd() * 0.5
    const d = Math.sqrt((i + 0.5) / n) * r * 0.86
    const [x, y] = at(a, d)
    const L = r * largo * (0.75 + rnd() * 0.5)
    t.add(x, y, r, rnd, hojaD(cx + x - Math.cos(a) * L * 0.42, cy + y - Math.sin(a) * L * 0.42, a + (rnd() - 0.5) * 1.2, L, r * ancho))
  }
  // Hojas del borde: rompen el contorno para que la mata no se vea como un círculo.
  let orilla = '', orilla2 = ''
  const m = Math.round(puntas * 2.4)
  for (let i = 0; i < m; i++) {
    const a = (i / m) * TAU + rnd() * 0.3, L = r * largo * (0.95 + rnd() * 0.4), [x, y] = at(a, r * 0.99 - L)
    const d = hojaD(cx + x, cy + y, a + (rnd() - 0.5) * 0.7, L, r * ancho * 1.1)
    if (Math.cos(a) + Math.sin(a) > 0.1) orilla += d
    else orilla2 += d
  }
  return T(contorno(cx, cy, r * 0.84, rnd, puntas, amp), osc(col, base)) + T(orilla, osc(col, 0.3)) + T(orilla2, osc(col, 0.08)) + t.svg()
}

/** Flor de pétalos sueltos. Devuelve el trazo de los pétalos y el del centro por separado. */
function petalos(x: number, y: number, r: number, n: number, rnd: Rnd, ancho = 0.34) {
  let d = ''
  const o = rnd() * TAU
  for (let i = 0; i < n; i++) d += petaloD(x, y, o + (i / n) * TAU, r, r * ancho)
  return d
}
/** Pétalo: angosto en la base y redondeado en la punta. */
function petaloD(x: number, y: number, a: number, len: number, w: number) {
  const ca = Math.cos(a), sa = Math.sin(a)
  const q = (u: number, v: number) => `${f(x + ca * u - sa * v)} ${f(y + sa * u + ca * v)}`
  return `M${f(x)} ${f(y)}C${q(len * 0.35, w * 0.9)} ${q(len * 0.98, w * 1.25)} ${q(len, 0)}C${q(len * 0.98, -w * 1.25)} ${q(len * 0.35, -w * 0.9)} ${f(x)} ${f(y)}Z`
}
/** Puntos bien repartidos dentro de un círculo. */
function reparte(n: number, r: number, rnd: Rnd, desde = 0): [number, number][] {
  const o = rnd() * TAU
  return Array.from({ length: n }, (_, i) => at(o + i * 2.39996 + rnd() * 0.35, r * Math.sqrt(desde + (1 - desde) * ((i + 0.5) / n))))
}
/** Flores redondas con borde, luz y centro. */
function flores(ps: [number, number][], r: number, col: string, rnd: Rnd, o: { petalos?: number; centro?: string; ancho?: number } = {}) {
  const { petalos: np = 5, centro = '#f6d862', ancho = 0.5 } = o
  let sombra = '', cuerpo = '', luz = '', cen = ''
  for (const [x, y] of ps) {
    const rr = r * (0.82 + rnd() * 0.36)
    const s = rng(Math.floor(rnd() * 1e6))
    const s2 = { v: rnd() }
    const gira: Rnd = () => s2.v
    sombra += petalos(x + rr * 0.12, y + rr * 0.18, rr * 1.06, np, gira, ancho)
    cuerpo += petalos(x, y, rr, np, gira, ancho)
    luz += petalos(x - rr * 0.04, y - rr * 0.06, rr * 0.62, np, gira, ancho * 0.8)
    cen += punto(x, y, rr * (0.2 + s() * 0.05))
  }
  return T(sombra, '#12291f', ' fill-opacity=".28"') + T(cuerpo, col) + T(luz, mix(col, '#ffffff', 0.32)) + T(cen, centro)
}
/** Frutos con brillo. */
function frutos(ps: [number, number][], r: number, col: string, rnd: Rnd) {
  let s = '', c = '', b = ''
  for (const [x, y] of ps) {
    const rr = r * (0.85 + rnd() * 0.3)
    s += punto(x + rr * 0.2, y + rr * 0.28, rr)
    c += punto(x, y, rr)
    b += punto(x - rr * 0.32, y - rr * 0.34, rr * 0.28)
  }
  return T(s, '#12291f', ' fill-opacity=".35"') + T(c, col) + T(b, '#ffffff', ' fill-opacity=".65"')
}
/** Ramas desnudas, en invierno. */
function ramas(r: number, rnd: Rnd, color = '#6b5847') {
  let g = '', m = '', p = ''
  const n = 7, o = rnd() * TAU
  for (let i = 0; i < n; i++) {
    const a = o + (i / n) * TAU + (rnd() - 0.5) * 0.4
    const [x, y] = at(a, r * 0.52)
    g += `M0 0Q${f(x * 0.5 + rnd() * r * 0.08)} ${f(y * 0.5)} ${f(x)} ${f(y)}`
    for (const s of [-0.42, 0.05, 0.45]) {
      const [x2, y2] = at(a + s, r * (0.78 + rnd() * 0.1))
      m += `M${f(x)} ${f(y)}L${f(x2)} ${f(y2)}`
      for (const s2 of [-0.12, 0.13]) {
        const [x3, y3] = at(a + s + s2, r * (0.92 + rnd() * 0.06))
        p += `M${f(x2)} ${f(y2)}L${f(x3)} ${f(y3)}`
      }
    }
  }
  return linea(p, color, r * 0.012, 0.8) + linea(m, color, r * 0.022, 0.9) + linea(g, color, r * 0.045) + T(punto(0, 0, r * 0.06), osc(color, 0.3))
}

// --- Cada forma ---------------------------------------------------------------

const DRAW: Record<Forma, (r: number, c: Pinta, rnd: Rnd) => string> = {
  arbol(r, c, rnd) {
    // Copa: varias masas de hojas que se montan, con las más altas hacia la luz.
    // Las hojas miden casi lo mismo en un árbol chico que en uno grande: cambia cuántas son.
    const q = Math.min(1, Math.max(0.42, 0.95 / r)), mas = 1 / q ** 1.6
    let s = T(contorno(0, 0, r * 0.93, rnd, 17, 0.2), osc(c.hoja, 0.5))
    const n = r > 1.4 ? 9 : 7, o = rnd() * TAU
    const lob = [
      ...Array.from({ length: n }, (_, i) => at(o + (i / n) * TAU, r * (0.58 + rnd() * 0.06))).sort((a, b) => b[0] + b[1] - a[0] - a[1]),
      ...(r > 1.4 ? Array.from({ length: 4 }, (_, i) => at(o + 0.6 + (i / 4) * TAU, r * 0.3)) : []),
    ]
    for (const [x, y] of lob) s += follaje(r * 0.41, mix(c.hoja, '#12291f', Math.max(0, (x + y) / r) * 0.24), rnd, { cx: x, cy: y, n: Math.round(26 * mas), largo: 0.36 * q, ancho: 0.12 * q, base: 0.32, puntas: 11 })
    s += follaje(r * 0.36, cla(c.hoja, 0.12), rnd, { cx: -r * 0.12, cy: -r * 0.14, n: Math.round(26 * mas), largo: 0.36 * q, ancho: 0.12 * q, base: 0.24 })
    if (c.flor) s += flores(reparte(Math.round((26 + r * 5) * mas * 1.3), r * 0.9, rnd), Math.min(0.1, r * 0.065), c.flor, rnd, { centro: mix(c.flor, '#fff3b0', 0.6) })
    if (c.fruto) s += frutos(reparte(Math.round((9 + r * 2) * mas), r * 0.8, rnd), Math.min(0.085, r * 0.07), c.fruto, rnd)
    return s
  },
  conifera(r, c, rnd) {
    let s = T(contorno(0, 0, r * 0.8, rnd, 17, 0.14), osc(c.hoja, 0.5))
    for (let k = 0; k < 4; k++) {
      const rr = r * (1 - k * 0.23), n = 22 - k * 4
      let a = '', b = ''
      for (let i = 0; i < n; i++) {
        const d = hojaD(0, 0, (i / n) * TAU + k * 0.2, rr * (0.9 + rnd() * 0.1), rr * 0.11)
        if (i % 2) a += d
        else b += d
      }
      s += T(a, osc(c.hoja, 0.3 - k * 0.08)) + T(b, cla(c.hoja, k * 0.09))
    }
    return s
  },
  palma(r, c, rnd) {
    const n = 17, o = rnd() * TAU
    let s = ''
    for (let i = 0; i < n; i++) {
      const a = o + i * 2.39996, L = r * (0.86 + rnd() * 0.14)
      let hj = ''
      for (let k = 2; k <= 13; k++) {
        const t = k / 14, [bx, by] = at(a + 0.12 * t, L * t), w = L * 0.24 * Math.sin(Math.PI * Math.min(1, t + 0.12))
        for (const l of [1, -1]) hj += hojaD(bx, by, a + l * 0.75, w, w * 0.14)
      }
      const [tx, ty] = at(a + 0.12, L)
      s += T(hj, i % 3 === 0 ? cla(c.hoja, 0.22) : i % 3 === 1 ? c.hoja : osc(c.hoja, 0.22)) + linea(`M0 0L${f(tx)} ${f(ty)}`, cla(c.hoja, 0.35), r * 0.012)
    }
    return s + T(punto(0, 0, r * 0.08), '#8a6b45')
  },
  arbusto(r, c, rnd) {
    let s = follaje(r, c.hoja, rnd, { largo: 0.25, ancho: 0.095 })
    if (c.flor) s += flores(reparte(Math.round(13 + r * 9), r * 0.82, rnd), Math.max(0.028, r * 0.085), c.flor, rnd, { centro: mix(c.flor, '#fff3b0', 0.6) })
    if (c.fruto) s += frutos(reparte(Math.round(12 + r * 8), r * 0.8, rnd), Math.max(0.02, r * 0.055), c.fruto, rnd)
    return s
  },
  trepadora(r, c, rnd) {
    let guias = ''
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + rnd(), [x, y] = at(a, r * 0.97), [mx, my] = at(a + 0.5, r * 0.6)
      guias += `M0 0Q${f(mx)} ${f(my)} ${f(x)} ${f(y)}`
    }
    let s = linea(guias, '#7a6248', r * 0.03) + follaje(r * 0.92, c.hoja, rnd, { largo: 0.24, ancho: 0.11, puntas: 9, amp: 0.3 })
    if (c.flor) s += flores(reparte(Math.round(16 + r * 9), r * 0.84, rnd), Math.max(0.035, r * 0.085), c.flor, rnd, { petalos: 5 })
    if (c.fruto) for (const [x, y] of reparte(6, r * 0.68, rnd)) s += frutos(reparte(9, r * 0.085, rnd).map(([a, b]) => [x + a, y + b * 1.3]), r * 0.03, c.fruto, rnd)
    return s
  },
  flor(r, c, rnd) {
    let s = follaje(r, c.hoja, rnd, { largo: 0.3, ancho: 0.095 })
    if (c.flor) s += flores(reparte(Math.round(11 + r * 9), r * 0.8, rnd), Math.max(0.03, r * 0.15), c.flor, rnd)
    return s
  },
  margarita(r, c, rnd) {
    let s = follaje(r * 0.94, c.hoja, rnd, { largo: 0.36, ancho: 0.07, n: 50 })
    if (c.flor) s += flores(reparte(Math.max(5, Math.round(6 + r * 8)), r * 0.72, rnd), r * 0.27, c.flor, rnd, { petalos: 12, ancho: 0.15, centro: mix(c.flor, '#fff6e0', 0) === '#fff6e0' ? '#f2b92e' : r > 0.22 ? '#8a5320' : '#e9b12c' })
    return s
  },
  rosal(r, c, rnd) {
    let s = follaje(r, c.hoja, rnd, { largo: 0.3, ancho: 0.12 })
    if (!c.flor) return s
    for (const [x, y] of reparte(Math.round(7 + r * 4), r * 0.72, rnd)) {
      const q = r * (0.17 + rnd() * 0.05)
      s += T(contorno(x + q * 0.14, y + q * 0.2, q * 1.05, rnd, 7, 0.12), '#12291f', ' fill-opacity=".3"')
      s += T(contorno(x, y, q, rnd, 7, 0.14), osc(c.flor, 0.14)) + T(contorno(x - q * 0.04, y - q * 0.05, q * 0.78, rnd, 6, 0.16), c.flor)
      s += T(contorno(x - q * 0.06, y - q * 0.08, q * 0.5, rnd, 5, 0.2), mix(c.flor, '#ffffff', 0.28)) + T(contorno(x - q * 0.02, y - q * 0.02, q * 0.24, rnd, 5, 0.2), osc(c.flor, 0.22))
    }
    return s
  },
  pompon(r, c, rnd) {
    let s = follaje(r, c.hoja, rnd, { largo: 0.38, ancho: 0.16, n: 46 })
    if (!c.flor) return s
    for (const [x, y] of reparte(Math.max(5, Math.round(6 + r * 3)), r * 0.68, rnd)) {
      const q = r * (0.22 + rnd() * 0.05)
      s += T(punto(x + q * 0.12, y + q * 0.18, q), '#12291f', ' fill-opacity=".28"') + T(punto(x, y, q), osc(c.flor, 0.2))
      const t = tonos(c.flor, 1.1)
      for (const [a, b] of reparte(20, q * 0.9, rnd)) t.add(a, b, q, rnd, petalos(x + a, y + b, q * 0.24, 4, rnd, 0.45))
      s += t.svg()
    }
    return s
  },
  espiga(r, c, rnd) {
    let s = follaje(r * 0.8, c.hoja, rnd, { largo: 0.42, ancho: 0.045, n: 46, amp: 0.2 })
    if (!c.flor) return s
    const n = Math.round(15 + r * 11), o = rnd() * TAU
    let tallo = ''
    const t = tonos(c.flor, 0.9)
    for (let i = 0; i < n; i++) {
      const a = o + i * 2.39996, L = r * (0.52 + 0.48 * Math.sqrt((i + 1) / n)), bend = (rnd() - 0.5) * 0.25
      const [tx, ty] = at(a + bend, L)
      tallo += `M0 0L${f(tx)} ${f(ty)}`
      for (let k = 0; k < 6; k++) {
        const q = L * (1 - k * 0.075), [x, y] = at(a + bend, q), w = r * (0.03 + k * 0.0055)
        t.add(x, y, r, rnd, punto(x + (rnd() - 0.5) * w, y + (rnd() - 0.5) * w, w))
      }
    }
    return s + linea(tallo, osc(c.hoja, 0.15), r * 0.014, 0.75) + t.svg()
  },
  bulbo(r, c, rnd) {
    const n = 26, o = rnd() * TAU, t = tonos(c.hoja)
    for (let i = 0; i < n; i++) {
      const a = o + i * 2.39996, L = r * (0.6 + rnd() * 0.4), [x, y] = at(a, L * 0.6)
      t.add(x, y, r, rnd, hojaD(0, 0, a, L, r * 0.06, (rnd() - 0.5) * 0.8))
    }
    let s = T(contorno(0, 0, r * 0.55, rnd, 9, 0.2), osc(c.hoja, 0.45)) + t.svg()
    if (!c.flor) return s
    for (const [x, y] of reparte(Math.max(3, Math.round(4 + r * 3)), r * 0.62, rnd)) {
      const q = r * 0.3
      s += T(punto(x + q * 0.14, y + q * 0.2, q * 0.92), '#12291f', ' fill-opacity=".2"')
      s += linea(Array.from({ length: 12 }, (_, i) => { const [a, b] = at((i / 12) * TAU, q * 0.7); return `M${f(x)} ${f(y)}l${f(a)} ${f(b)}` }).join(''), cla(c.hoja, 0.2), q * 0.05)
      const tt = tonos(c.flor)
      for (let i = 0; i < 14; i++) { const [a, b] = at((i / 14) * TAU + rnd() * 0.2, q * (0.72 + rnd() * 0.2)); tt.add(a, b, q, rnd, hojaD(x + a * 0.5, y + b * 0.5, Math.atan2(b, a), q * 0.62, q * 0.24)) }
      s += tt.svg()
    }
    return s
  },
  tulipan(r, c, rnd) {
    let hj = '', hj2 = ''
    for (let i = 0; i < 6; i++) {
      const d = hojaD(0, 0, (i / 6) * TAU + rnd() * 0.4, r * (0.8 + rnd() * 0.2), r * 0.17, 0.3)
      if (i % 2) hj += d
      else hj2 += d
    }
    let s = T(hj, osc(c.hoja, 0.2)) + T(hj2, cla(c.hoja, 0.14))
    if (!c.flor) return s
    const q = r * 0.56
    s += T(punto(q * 0.1, q * 0.16, q * 0.9), '#12291f', ' fill-opacity=".25"')
    s += T(petalos(0, 0, q, 3, rnd, 0.62), osc(c.flor, 0.16)) + T(petalos(0, 0, q * 0.94, 3, rnd, 0.6), c.flor) + T(petalos(0, 0, q * 0.5, 6, rnd, 0.4), mix(c.flor, '#ffffff', 0.32))
    return s + T(punto(0, 0, q * 0.15), '#f7e08a')
  },
  acanto(r, c, rnd) {
    // Hojas grandes de borde ondulado, con su nervio.
    let s = ''
    const n = 13, o = rnd() * TAU
    for (let i = 0; i < n; i++) {
      const a = o + i * 2.39996, L = r * (1 - (i / n) * 0.42), ca = Math.cos(a), sa = Math.sin(a)
      const pt = (u: number, v: number) => `${f(ca * u - sa * v)} ${f(sa * u + ca * v)}`
      const w = L * 0.27
      let d = `M${pt(L * 0.08, 0)}`
      for (const k of [1, 2, 3, 4]) d += `Q${pt(L * (k * 0.23 - 0.1), w * 1.32 * Math.sin((k / 4.6) * Math.PI))} ${pt(L * k * 0.24, w * 0.86 * Math.sin((k / 4.3) * Math.PI))}`
      d += `L${pt(L, 0)}`
      for (const k of [4, 3, 2, 1]) d += `L${pt(L * k * 0.24, -w * 0.86 * Math.sin((k / 4.3) * Math.PI))}Q${pt(L * (k * 0.23 - 0.1), -w * 1.32 * Math.sin((k / 4.6) * Math.PI))} ${pt(L * (k - 1) * 0.24 + L * 0.03, -w * 0.5 * Math.sin(((k - 1) / 4.3) * Math.PI))}`
      const luz = -(ca + sa) * 0.5
      s += T(d + 'Z', luz > 0.25 ? cla(c.hoja, 0.2) : luz < -0.25 ? osc(c.hoja, 0.22) : c.hoja, ` stroke="${osc(c.hoja, 0.45)}" stroke-width="${f(r * 0.012)}"`)
      s += linea(`M${pt(L * 0.08, 0)}L${pt(L * 0.9, 0)}`, cla(c.hoja, 0.45), r * 0.018, 0.8)
    }
    if (c.flor) s += frutos(reparte(3, r * 0.34, rnd), r * 0.11, c.flor, rnd)
    return s
  },
  graminea(r, c, rnd) {
    const n = 54, o = rnd() * TAU, t = tonos(c.hoja, 1.15)
    for (let i = 0; i < n; i++) {
      const a = o + i * 2.39996, L = r * (0.6 + rnd() * 0.4), [x, y] = at(a, L * 0.7)
      t.add(x, y, r, rnd, hojaD(0, 0, a, L, r * 0.032, (rnd() - 0.5) * 0.9))
    }
    let s = T(contorno(0, 0, r * 0.5, rnd, 11, 0.24), osc(c.hoja, 0.4), ' fill-opacity=".75"') + t.svg()
    if (c.flor) {
      let pl = ''
      for (let i = 0; i < 15; i++) { const a = rnd() * TAU, [x, y] = at(a, r * (0.5 + rnd() * 0.18)); pl += hojaD(x, y, a, r * 0.34, r * 0.045, 0.2) }
      s += T(pl, c.flor, ' fill-opacity=".92"')
    }
    return s
  },
  helecho(r, c, rnd) {
    const n = 12, o = rnd() * TAU
    let s = ''
    for (let i = 0; i < n; i++) {
      const a = o + i * 2.39996, L = r * (1 - (i / n) * 0.36), b = 0.3
      let d = '', eje = 'M0 0'
      for (let k = 1; k <= 12; k++) {
        const t = k / 12, [x, y] = at(a + b * t * t, L * t), w = L * 0.26 * Math.sin(Math.PI * Math.min(0.97, 0.18 + t * 0.8))
        for (const l of [1, -1]) d += hojaD(x, y, a + b * t + l * 1.15, w, w * 0.17)
        eje += `L${f(x)} ${f(y)}`
      }
      s += T(d, i % 3 === 0 ? osc(c.hoja, 0.2) : i % 3 === 1 ? c.hoja : cla(c.hoja, 0.2)) + linea(eje, osc(c.hoja, 0.35), r * 0.014)
    }
    return s
  },
  cubresuelo(r, c, rnd) {
    const n = Math.round(46 + r * 40), t = tonos(c.hoja)
    for (const [x, y] of reparte(n, r * 0.95, rnd)) t.add(x * 0.5, y * 0.5, r, rnd, contorno(x, y, r * (0.075 + rnd() * 0.045), rnd, 5, 0.2))
    let s = T(contorno(0, 0, r, rnd, 13, 0.24), osc(c.hoja, 0.34), ' fill-opacity=".85"') + t.svg()
    if (c.flor) s += flores(reparte(Math.round(14 + r * 14), r * 0.86, rnd), Math.max(0.02, r * 0.075), c.flor, rnd)
    return s
  },
  suculenta(r, c, rnd) {
    let s = ''
    const o = rnd() * TAU, borde = osc(c.hoja, 0.4)
    for (let k = 0; k < 5; k++) {
      const n = 11 - k, L = r * (1 - k * 0.19)
      let d = ''
      for (let i = 0; i < n; i++) d += hojaD(0, 0, o + k * 0.33 + (i / n) * TAU, L, L * 0.24)
      s += T(d, mix(osc(c.hoja, 0.16), cla(c.hoja, 0.42), k / 4), ` stroke="${borde}" stroke-width="${f(r * 0.022)}" stroke-linejoin="round"`)
    }
    if (c.flor) s += flores(reparte(4, r * 0.4, rnd), r * 0.12, c.flor, rnd)
    return s
  },
  agave(r, c, rnd) {
    let s = ''
    const n = 21, o = rnd() * TAU
    for (let i = 0; i < n; i++) {
      const a = o + i * 2.39996, L = r * (1 - (i / n) * 0.5), luz = -(Math.cos(a) + Math.sin(a)) / 1.4
      s += T(hojaD(0, 0, a, L, L * 0.13), luz > 0.2 ? cla(c.hoja, 0.24) : luz < -0.2 ? osc(c.hoja, 0.22) : c.hoja, ` stroke="${osc(c.hoja, 0.42)}" stroke-width="${f(r * 0.012)}"`)
      const [x, y] = at(a, L * 0.92)
      s += linea(`M0 0L${f(x)} ${f(y)}`, cla(c.hoja, 0.55), r * 0.012, 0.6)
    }
    return s
  },
  cactus(r, c, rnd) {
    const n = 18
    let cost = '', esp = ''
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU, [x, y] = at(a, r * 0.86)
      cost += `M0 0L${f(x)} ${f(y)}`
      for (const q of [0.38, 0.6, 0.82]) { const [ex, ey] = at(a + TAU / n / 2, r * q); esp += punto(ex, ey, r * 0.03) }
    }
    let s = T(contorno(0, 0, r * 0.94, rnd, 18, 0.05), osc(c.hoja, 0.22)) + T(punto(-r * 0.1, -r * 0.12, r * 0.72), c.hoja) + T(punto(-r * 0.2, -r * 0.24, r * 0.42), cla(c.hoja, 0.2), ' fill-opacity=".7"')
    s += linea(cost, osc(c.hoja, 0.4), r * 0.03, 0.7) + T(esp, '#fbf3d0')
    if (c.flor) s += flores(reparte(5, r * 0.42, rnd), r * 0.2, c.flor, rnd, { petalos: 9, ancho: 0.24 })
    return s
  },

  // Huerto
  hortaliza(r, c, rnd) {
    // Hojas compuestas con frutos: tomate, pimentón, berenjena.
    const t = tonos(c.hoja), n = 11, o = rnd() * TAU
    let tallos = ''
    for (let i = 0; i < n; i++) {
      const a = o + i * 2.39996, L = r * (0.98 - (i / n) * 0.4), [tx, ty] = at(a, L * 0.8)
      tallos += `M0 0L${f(tx)} ${f(ty)}`
      for (const [q, w] of [[0.38, 0.3], [0.62, 0.34], [0.8, 0]] as const) {
        const [x, y] = at(a, L * q)
        if (w) for (const l of [1, -1]) t.add(x, y, r, rnd, hojaD(x, y, a + l * 0.95, r * w, r * 0.1))
        else t.add(x, y, r, rnd, hojaD(x * 0.9, y * 0.9, a, r * 0.34, r * 0.13))
      }
    }
    let s = T(contorno(0, 0, r * 0.72, rnd, 9, 0.25), osc(c.hoja, 0.5), ' fill-opacity=".8"') + linea(tallos, osc(c.hoja, 0.1), r * 0.035) + t.svg()
    if (c.flor) s += flores(reparte(5, r * 0.6, rnd), r * 0.1, c.flor, rnd)
    if (c.fruto) s += frutos(reparte(8, r * 0.68, rnd), r * 0.125, c.fruto, rnd)
    return s
  },
  lechuga(r, c, rnd) {
    let s = ''
    for (let k = 0; k < 5; k++) {
      const n = 7 - k, L = r * (1 - k * 0.19), o = rnd() * TAU
      const col = mix(osc(c.hoja, 0.24), cla(c.hoja, 0.5), k / 4)
      for (let i = 0; i < n; i++) {
        const [x, y] = at(o + (i / n) * TAU, L * 0.55)
        s += T(contorno(x, y, L * 0.46, rnd, 9, 0.26), col, ` stroke="${osc(c.hoja, 0.36 - k * 0.05)}" stroke-width="${f(r * 0.022)}"`)
      }
    }
    return s
  },
  col(r, c, rnd) {
    let s = ''
    const n = 9, o = rnd() * TAU
    for (let i = 0; i < n; i++) {
      const a = o + i * 2.39996, q = i < 5 ? 0.56 : 0.36, [x, y] = at(a, r * q), rr = r * (i < 5 ? 0.46 : 0.42)
      s += T(contorno(x, y, rr, rnd, 9, 0.12), i < 5 ? osc(c.hoja, 0.2) : c.hoja, ` stroke="${osc(c.hoja, 0.42)}" stroke-width="${f(r * 0.016)}"`)
      let v = ''
      for (const b of [-0.5, 0, 0.5]) { const [vx, vy] = at(a + b, rr * 0.8); v += `M${f(x * 0.35)} ${f(y * 0.35)}L${f(x + vx)} ${f(y + vy)}` }
      s += linea(v, cla(c.hoja, 0.5), r * 0.018, 0.75)
    }
    if (c.fruto) {
      s += T(punto(r * 0.03, r * 0.05, r * 0.36), '#12291f', ' fill-opacity=".3"') + T(punto(0, 0, r * 0.34), osc(c.fruto, 0.24))
      const t = tonos(c.fruto, 0.9)
      for (const [x, y] of reparte(26, r * 0.3, rnd)) t.add(x, y, r * 0.3, rnd, punto(x, y, r * 0.055))
      return s + t.svg()
    }
    s += T(punto(0, 0, r * 0.36), cla(c.hoja, 0.24), ` stroke="${osc(c.hoja, 0.3)}" stroke-width="${f(r * 0.016)}"`)
    return s + T(contorno(-r * 0.05, -r * 0.05, r * 0.25, rnd, 6, 0.2), cla(c.hoja, 0.5)) + linea(`M${f(-r * 0.2)} ${f(r * 0.12)}Q0 ${f(-r * 0.12)} ${f(r * 0.24)} ${f(-r * 0.14)}`, osc(c.hoja, 0.2), r * 0.018, 0.7)
  },
  acelga(r, c, rnd) {
    let s = ''
    const n = 9, o = rnd() * TAU, tallo = c.fruto ?? cla(c.hoja, 0.5)
    for (let i = 0; i < n; i++) {
      const a = o + i * 2.39996, L = r * (1 - (i / n) * 0.36), [x, y] = at(a, L * 0.6), [x2, y2] = at(a, L * 0.88)
      s += T(contorno(x, y, L * 0.38, rnd, 9, 0.26), i % 2 ? c.hoja : i % 4 ? cla(c.hoja, 0.16) : osc(c.hoja, 0.2), ` stroke="${osc(c.hoja, 0.4)}" stroke-width="${f(r * 0.018)}"`)
      let v = `M0 0L${f(x2)} ${f(y2)}`
      for (const q of [0.5, 0.7]) for (const l of [0.7, -0.7]) { const [bx, by] = at(a, L * q), [ex, ey] = at(a + l, L * 0.22); v += `M${f(bx)} ${f(by)}l${f(ex)} ${f(ey)}` }
      s += linea(v, tallo, r * 0.045)
    }
    return s
  },
  raiz(r, c, rnd) {
    // Hojas finas y plumosas, con el hombro de la raíz asomado.
    const n = 13, o = rnd() * TAU, t = tonos(c.hoja, 1.1)
    let ejes = ''
    for (let i = 0; i < n; i++) {
      const a = o + i * 2.39996, L = r * (0.75 + rnd() * 0.25), [tx, ty] = at(a, L)
      ejes += `M0 0L${f(tx)} ${f(ty)}`
      for (const q of [0.4, 0.55, 0.7, 0.85]) for (const l of [1, -1]) {
        const [x, y] = at(a, L * q)
        t.add(x, y, r, rnd, hojaD(x, y, a + l * 0.8, r * 0.27 * (1.15 - q * 0.6), r * 0.04))
      }
    }
    let s = T(contorno(0, 0, r * 0.5, rnd, 9, 0.3), osc(c.hoja, 0.45), ' fill-opacity=".6"') + linea(ejes, osc(c.hoja, 0.1), r * 0.03) + t.svg()
    if (c.fruto) s += T(punto(r * 0.03, r * 0.05, r * 0.25), '#12291f', ' fill-opacity=".35"') + T(punto(0, 0, r * 0.23), c.fruto) + T(punto(-r * 0.05, -r * 0.06, r * 0.1), mix(c.fruto, '#ffffff', 0.45)) + T(punto(0, 0, r * 0.06), osc(c.hoja, 0.1))
    return s
  },
  zapallo(r, c, rnd) {
    let guia = '', s = ''
    const o = rnd() * TAU
    for (let i = 0; i < 4; i++) { const a = o + (i / 4) * TAU, [x, y] = at(a, r * 0.95), [mx, my] = at(a + 0.6, r * 0.55); guia += `M0 0Q${f(mx)} ${f(my)} ${f(x)} ${f(y)}` }
    s += linea(guia, osc(c.hoja, 0.05), Math.min(0.03, r * 0.035))
    for (const [x, y] of reparte(Math.round(10 + r * 5), r * 0.76, rnd).reverse()) {
      const q = r * (0.25 + rnd() * 0.05) * (r > 0.8 ? 0.82 : 1), luz = -(x + y) / r + (rnd() - 0.5) * 0.7
      s += T(contorno(x + q * 0.1, y + q * 0.16, q, rnd, 5, 0.3), '#12291f', ' fill-opacity=".22"')
      s += T(contorno(x, y, q, rnd, 5, 0.34), luz > 0.25 ? cla(c.hoja, 0.18) : luz < -0.25 ? osc(c.hoja, 0.18) : c.hoja, ` stroke="${osc(c.hoja, 0.4)}" stroke-width="${f(q * 0.05)}"`)
      let v = ''
      const g = rnd() * TAU
      for (let k = 0; k < 5; k++) { const [vx, vy] = at(g + (k / 5) * TAU, q * 0.66); v += `M${f(x)} ${f(y)}l${f(vx)} ${f(vy)}` }
      s += linea(v, cla(c.hoja, 0.5), q * 0.05, 0.7)
    }
    if (c.flor) s += flores(reparte(4, r * 0.62, rnd), Math.min(0.09, r * 0.17), '#f7bd22', rnd, { ancho: 0.36, centro: '#e58a12' })
    if (c.fruto) s += frutos(reparte(r > 0.8 ? 4 : 3, r * 0.56, rnd), Math.min(0.17, r * 0.16), c.fruto, rnd)
    return s
  },
  maiz(r, c, rnd) {
    const n = 12, o = rnd() * TAU
    let s = '', nervio = ''
    for (let i = 0; i < n; i++) {
      const a = o + i * 2.39996, L = r * (1.05 - (i / n) * 0.35), b = (rnd() - 0.5) * 0.8, [x, y] = at(a + b, L * 0.94), [mx, my] = at(a + b * 0.3, L * 0.5)
      s += T(hojaD(0, 0, a, L, r * 0.11, b), i % 3 === 0 ? osc(c.hoja, 0.2) : i % 3 === 1 ? c.hoja : cla(c.hoja, 0.22))
      nervio += `M0 0Q${f(mx)} ${f(my)} ${f(x)} ${f(y)}`
    }
    s += linea(nervio, cla(c.hoja, 0.5), r * 0.015, 0.7)
    if (c.fruto) s += T(petalos(0, 0, r * 0.4, 9, rnd, 0.09), '#e6cf86') + T(petalos(r * 0.3, r * 0.12, r * 0.24, 4, rnd, 0.3), c.fruto)
    return s
  },
  aliacea(r, c, rnd) {
    const n = 11, o = rnd() * TAU, t = tonos(c.hoja)
    for (let i = 0; i < n; i++) { const a = o + i * 2.39996, L = r * (0.75 + rnd() * 0.25), [x, y] = at(a, L * 0.6); t.add(x, y, r, rnd, hojaD(0, 0, a, L, r * 0.085, (rnd() - 0.5) * 0.9)) }
    let s = t.svg()
    if (c.flor) for (const [x, y] of reparte(5, r * 0.6, rnd)) { let d = ''; for (const [a, b] of reparte(12, r * 0.15, rnd)) d += punto(x + a, y + b, r * 0.045); s += T(punto(x, y, r * 0.17), osc(c.flor, 0.2)) + T(d, cla(c.flor, 0.2)) }
    return s + T(punto(0, 0, r * 0.16), cla(c.hoja, 0.65)) + T(punto(-r * 0.03, -r * 0.03, r * 0.08), '#ffffff')
  },
  mata(r, c, rnd) {
    let s = follaje(r, c.hoja, rnd, { largo: 0.4, ancho: 0.15, n: 46, base: 0.46 })
    if (c.flor) s += flores(reparte(9, r * 0.75, rnd), r * 0.11, c.flor, rnd)
    if (c.fruto) { let d = ''; for (const [x, y] of reparte(9, r * 0.7, rnd)) d += hojaD(x, y, rnd() * TAU, r * 0.42, r * 0.05, 0.4); s += T(d, c.fruto) }
    return s
  },
  frutilla(r, c, rnd) {
    const t = tonos(c.hoja), n = 9, o = rnd() * TAU
    let tallos = ''
    for (let i = 0; i < n; i++) {
      const a = o + i * 2.39996, L = r * (0.72 - (i / n) * 0.3), [x, y] = at(a, L)
      tallos += `M0 0L${f(x)} ${f(y)}`
      for (const l of [-1.15, 0, 1.15]) { const [px, py] = at(a + l, r * 0.15); t.add(x, y, r, rnd, contorno(x + px, y + py, r * 0.17, rnd, 7, 0.16)) }
    }
    let s = linea(tallos, cla(c.hoja, 0.15), r * 0.035) + T(contorno(0, 0, r * 0.5, rnd, 8, 0.3), osc(c.hoja, 0.5), ' fill-opacity=".7"') + t.svg()
    if (c.flor) s += flores(reparte(4, r * 0.66, rnd), r * 0.14, c.flor, rnd)
    if (c.fruto) s += frutos(reparte(5, r * 0.78, rnd), r * 0.11, c.fruto, rnd)
    return s
  },
}

/** Formas en que "col" es el color de la flor: las hojas van con "hoja" o con un verde calculado. */
const FLORALES = new Set<Forma>(['flor', 'margarita', 'rosal', 'pompon', 'espiga', 'bulbo', 'tulipan', 'trepadora', 'acanto'])
/** Formas en que "acento" es fruto, raíz o tallo, y no flor. */
const CON_FRUTO = new Set<Forma>(['col', 'acelga', 'raiz', 'maiz', 'zapallo', 'mata'])
/** Lo que se ve igual haya o no cosecha: el tallo de color de una acelga no es un fruto. */
const SIEMPRE = new Set<Forma>(['acelga'])

function pinta(def: Def, v: Vista): Pinta {
  const forma = formaOf(def)
  const flor = v.flor !== false, fruto = v.fruto !== false
  let hoja: string, fl: string | null = null, fr: string | null = null
  if (forma === 'hortaliza') {
    hoja = def.hoja ?? '#4f8f3c'
    fr = def.col
    fl = '#f4d548'
    if (fruto) fl = null
  } else if (forma === 'frutilla') {
    hoja = def.hoja ?? '#4c9040'
    fr = def.col
    fl = '#ffffff'
  } else if (forma === 'aliacea') {
    hoja = def.hoja ?? def.col
    fl = def.hoja ? def.col : null
  } else if (FLORALES.has(forma)) {
    hoja = def.hoja ?? mix(def.col, '#4f8a3f', 0.78)
    fl = def.acento && def.tipo === 'frutal' ? null : def.col
    if (def.tipo === 'frutal') fr = def.acento ?? def.col
  } else {
    hoja = def.hoja ?? def.col
    const enFruto = def.tipo === 'frutal' || (CON_FRUTO.has(forma) && def.tipo === 'hortaliza')
    if (enFruto) {
      fr = def.acento ?? null
      fl = def.flor ?? (forma === 'zapallo' ? '#f7bd22' : null)
      // En su mejor momento un frutal se muestra con fruta, no con flor y fruta a la vez.
      if (v.flor === undefined && fr && forma !== 'zapallo') fl = null
    } else fl = def.acento ?? null
  }
  if (v.hoja === 'otono') hoja = def.otono ?? '#d39a3a'
  if (v.hoja === 'brote') hoja = cla(mix(hoja, '#a6d05a', 0.45), 0.15)
  return { hoja, flor: flor ? fl : null, fruto: fruto || SIEMPRE.has(forma) ? fr : null, pleno: def.col }
}

/** Sombra blanda en el suelo: se alarga con la altura de la planta. */
function sombra(r: number, alto: number, k = 1) {
  const l = Math.min(r * 0.3, 0.015 + alto * 0.06)
  return [[1.05, 0.05], [1, 0.06], [0.95, 0.07], [0.89, 0.08], [0.82, 0.09]].map(([q, o]) => `<circle cx="${f(l)}" cy="${f(l * 1.15)}" r="${f(r * q)}" fill="#142a1e" fill-opacity="${f(o * k)}"/>`).join('')
}

/** SVG de una planta de radio r, centrada en 0,0. */
export function plantGlyph(def: Def, r: number, seed = 1, vista: Vista = {}): string {
  const rnd = rng(seed * 7 + 13)
  const forma = formaOf(def)
  const alto = altoOf(def)
  if (vista.hoja === 'desnuda') {
    const p = pinta(def, vista)
    // Algunas florecen sobre la madera pelada.
    const fl = p.flor ? flores(reparte(Math.round(30 + r * 6), r * 0.9, rnd), Math.max(0.03, r * 0.07), p.flor, rnd, { centro: mix(p.flor, '#c2496e', 0.4) }) : ''
    return sombra(r, alto, 0.45) + ramas(r, rnd) + fl
  }
  return sombra(forma === 'graminea' || forma === 'helecho' ? r * 0.8 : r * 0.97, alto) + DRAW[forma](r, pinta(def, vista), rnd)
}
