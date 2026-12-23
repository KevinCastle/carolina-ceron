import type { ZoneKind } from './shared.ts'
import { rng } from './glyphs.ts'

// Suelos pintados: cada textura se dibuja una vez en un lienzo que calza consigo mismo por los
// bordes y se repite en el plano. Se crean solo las que el plano usa.

export type Textura = Exclude<ZoneKind, 'sombra' | 'bancal' | 'macetero'> | 'suelo' | 'sustrato' | 'madera'
/** Metros que cubre cada repetición. */
export const LADO = 2
const PX = 640

type Ctx = CanvasRenderingContext2D
const hechas = new Map<Textura, string>()

export function textura(k: Textura): string {
  let url = hechas.get(k)
  if (!url) {
    const cv = document.createElement('canvas')
    cv.width = cv.height = PX
    const g = cv.getContext('2d')!
    PINTA[k](g, rng(k.length * 991 + k.charCodeAt(0)))
    url = cv.toDataURL('image/jpeg', 0.88)
    hechas.set(k, url)
  }
  return url
}

const elige = <T>(xs: readonly T[], r: () => number) => xs[Math.floor(r() * xs.length)]
/** Dibuja algo en (x, y) y lo repite al otro lado si se sale, para que no se note la unión. */
function envuelto(g: Ctx, x: number, y: number, radio: number, fn: () => void) {
  for (const dx of [-PX, 0, PX])
    for (const dy of [-PX, 0, PX]) {
      if (x + dx < -radio || x + dx > PX + radio || y + dy < -radio || y + dy > PX + radio) continue
      g.save()
      g.translate(x + dx, y + dy)
      fn()
      g.restore()
    }
}
function fondo(g: Ctx, col: string) {
  g.fillStyle = col
  g.fillRect(0, 0, PX, PX)
}
/** Manchas suaves, para que el color no sea parejo. */
function manchas(g: Ctx, r: () => number, n: number, cols: readonly string[], min: number, max: number, op: number) {
  for (let i = 0; i < n; i++) {
    const x = r() * PX, y = r() * PX, q = min + r() * (max - min), c = elige(cols, r)
    envuelto(g, x, y, q, () => {
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, q)
      gr.addColorStop(0, c)
      gr.addColorStop(1, c + '00')
      g.globalAlpha = op
      g.fillStyle = gr
      g.fillRect(-q, -q, q * 2, q * 2)
    })
  }
}
function motas(g: Ctx, r: () => number, n: number, cols: readonly string[], min: number, max: number, op = 1) {
  for (let i = 0; i < n; i++) {
    const x = r() * PX, y = r() * PX, q = min + r() * (max - min), c = elige(cols, r), a = r() * Math.PI, e = 0.6 + r() * 0.4
    envuelto(g, x, y, q, () => {
      g.globalAlpha = op
      g.fillStyle = c
      g.beginPath()
      g.ellipse(0, 0, q, q * e, a, 0, Math.PI * 2)
      g.fill()
    })
  }
}
/** Astillas de corteza con sombra y filo de luz. */
function astillas(g: Ctx, r: () => number, n: number, cols: readonly string[], min: number, max: number) {
  for (let i = 0; i < n; i++) {
    const x = r() * PX, y = r() * PX, L = min + r() * (max - min), w = L * (0.22 + r() * 0.2), a = r() * Math.PI, c = elige(cols, r)
    envuelto(g, x, y, L, () => {
      g.fillStyle = 'rgba(25,12,5,.38)'
      g.save()
      g.translate(1.6, 2.2)
      g.rotate(a)
      g.fillRect(-L / 2, -w / 2, L, w)
      g.restore()
      g.rotate(a)
      g.fillStyle = c
      g.beginPath()
      g.moveTo(-L / 2, -w * 0.3)
      g.lineTo(-L * 0.3, -w / 2)
      g.lineTo(L / 2, -w * 0.4)
      g.lineTo(L * 0.42, w / 2)
      g.lineTo(-L * 0.4, w * 0.42)
      g.fill()
      g.strokeStyle = 'rgba(255,225,185,.22)'
      g.lineWidth = 1
      g.beginPath()
      g.moveTo(-L * 0.36, -w * 0.12)
      g.lineTo(L * 0.36, -w * 0.06)
      g.stroke()
    })
  }
}
/** Tablas a lo largo del eje x, con veta. */
function tablas(g: Ctx, r: () => number, alto: number, cols: readonly string[], junta: string) {
  for (let y = 0; y < PX; y += alto) {
    const corte = r() * PX
    g.fillStyle = elige(cols, r)
    g.fillRect(0, y, PX, alto)
    // La tabla cambia de tono después del corte.
    g.fillStyle = 'rgba(60,30,10,.1)'
    g.fillRect(corte, y, PX * 0.5, alto)
    if (corte + PX * 0.5 > PX) g.fillRect(0, y, corte + PX * 0.5 - PX, alto)
    for (let i = 0; i < 9; i++) {
      const yy = y + 2 + r() * (alto - 4), amp = r() * 1.6, f = 1 + Math.floor(r() * 2), fase = r() * 6
      g.strokeStyle = r() < 0.6 ? 'rgba(70,38,16,.22)' : 'rgba(255,232,196,.2)'
      g.lineWidth = 0.6 + r() * 0.9
      g.beginPath()
      for (let x = 0; x <= PX; x += 16) g.lineTo(x, yy + Math.sin((x / PX) * Math.PI * 2 * f + fase) * amp)
      g.stroke()
    }
    g.fillStyle = junta
    g.fillRect(0, y, PX, 2.2)
    for (const c of [corte, (corte + PX * 0.5) % PX]) {
      g.fillRect(c, y, 2, alto)
      g.beginPath()
      for (const [dx, dy] of [[-7, 0.28], [-7, 0.72], [9, 0.28], [9, 0.72]]) { g.moveTo(c + dx, y + alto * dy); g.arc(c + dx, y + alto * dy, 1.3, 0, 7) }
      g.fill()
    }
    g.fillStyle = 'rgba(255,240,214,.22)'
    g.fillRect(0, y + 2.2, PX, 1.4)
  }
}

const PINTA: Record<Textura, (g: Ctx, r: () => number) => void> = {
  suelo(g, r) {
    fondo(g, '#e6dabd')
    manchas(g, r, 26, ['#d6c69f', '#f3ead3', '#d9cda9', '#c9c79a'], 60, 190, 0.5)
    motas(g, r, 1500, ['#c9b78e', '#f6eeda', '#b9a67c', '#d8caa4'], 0.6, 1.9, 0.6)
    motas(g, r, 60, ['#a8966f', '#cfc3a2'], 2, 3.6, 0.55)
  },
  pasto(g, r) {
    fondo(g, '#79a94b')
    manchas(g, r, 30, ['#5f9239', '#94bf5c', '#6b9e42', '#a4c768'], 50, 170, 0.55)
    for (let i = 0; i < 7600; i++) {
      const x = r() * PX, y = r() * PX, L = 7 + r() * 11, a = -Math.PI / 2 + (r() - 0.5) * 1.9
      const c = elige(['#4f8231', '#5f9638', '#79ad47', '#8fc258', '#a9d26b', '#6aa03e'], r)
      envuelto(g, x, y, L, () => {
        g.strokeStyle = c
        g.globalAlpha = 0.75
        g.lineWidth = 1 + r() * 0.9
        g.beginPath()
        g.moveTo(0, 0)
        g.quadraticCurveTo(Math.cos(a) * L * 0.5 + 1.5, Math.sin(a) * L * 0.5, Math.cos(a + 0.25) * L, Math.sin(a + 0.25) * L)
        g.stroke()
      })
    }
  },
  macizo(g, r) {
    fondo(g, '#6a4c37')
    manchas(g, r, 30, ['#523827', '#7f5f47', '#5d4230', '#8a6a4f'], 40, 130, 0.55)
    motas(g, r, 2600, ['#4a3223', '#835f46', '#5c402d', '#9b7a5c', '#3f2a1d'], 0.9, 3.4, 0.7)
    astillas(g, r, 240, ['#8d6244', '#7a5238', '#a47a57', '#6b4630'], 9, 22)
  },
  sustrato(g, r) {
    fondo(g, '#4b3527')
    manchas(g, r, 30, ['#3a281c', '#5e4433', '#442f22'], 40, 130, 0.6)
    motas(g, r, 3400, ['#32221a', '#664a37', '#4a3425', '#7d5f49', '#2a1c14'], 0.8, 3, 0.75)
    motas(g, r, 120, ['#f0e9dc', '#d9cfbd'], 0.8, 1.7, 0.75)
    astillas(g, r, 70, ['#6b4a34', '#84603f'], 7, 15)
  },
  gravilla(g, r) {
    fondo(g, '#a39c8d')
    for (let i = 0; i < 3300; i++) {
      const x = r() * PX, y = r() * PX, q = 3.4 + r() * 4.6, e = 0.62 + r() * 0.34, a = r() * Math.PI
      const c = elige(['#d8d2c4', '#c4bdad', '#e6e1d6', '#b3ac9d', '#cfc4b0', '#a8a7a3', '#ded4c2'], r)
      envuelto(g, x, y, q + 3, () => {
        g.fillStyle = 'rgba(50,45,36,.42)'
        g.beginPath()
        g.ellipse(1.3, 1.8, q, q * e, a, 0, 7)
        g.fill()
        g.fillStyle = c
        g.beginPath()
        g.ellipse(0, 0, q, q * e, a, 0, 7)
        g.fill()
        g.fillStyle = 'rgba(255,255,255,.34)'
        g.beginPath()
        g.ellipse(-q * 0.25, -q * 0.25, q * 0.42, q * 0.26, a, 0, 7)
        g.fill()
      })
    }
  },
  corteza(g, r) {
    fondo(g, '#6d422a')
    astillas(g, r, 1500, ['#a2683f', '#8b5432', '#b67c4e', '#774527', '#94603c', '#c48d5d'], 14, 36)
  },
  sendero(g, r) {
    // Pastelones de medio metro con junta de gravilla.
    PINTA.gravilla(g, r)
    const q = PX / 4
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 4; j++) {
        const x = i * q + 6, y = j * q + 6, l = q - 12
        g.globalAlpha = 1
        g.fillStyle = 'rgba(40,36,28,.42)'
        g.beginPath()
        g.roundRect(x + 2.5, y + 3.5, l, l, 7)
        g.fill()
        g.fillStyle = elige(['#cbc4b6', '#c1b9aa', '#d4cdc0', '#bfb8ac'], r)
        g.beginPath()
        g.roundRect(x, y, l, l, 7)
        g.fill()
        g.save()
        g.clip()
        for (let k = 0; k < 260; k++) {
          g.fillStyle = r() < 0.5 ? 'rgba(90,82,68,.2)' : 'rgba(255,255,255,.28)'
          g.fillRect(x + r() * l, y + r() * l, 1.4 + r() * 1.6, 1.4 + r() * 1.6)
        }
        g.strokeStyle = 'rgba(255,255,255,.4)'
        g.lineWidth = 3
        g.strokeRect(x + 1, y + 1, l + 6, l + 6)
        g.restore()
      }
  },
  terraza(g, r) {
    tablas(g, r, PX / 14, ['#b98a5c', '#c2956a', '#ad7f52', '#c99e73', '#b58658'], 'rgba(56,30,12,.62)')
  },
  madera(g, r) {
    tablas(g, r, PX / 10, ['#c4925a', '#b98650', '#cd9d66'], 'rgba(70,38,14,.4)')
  },
  agua(g, r) {
    fondo(g, '#4aa3b9')
    manchas(g, r, 30, ['#2f86a0', '#6cc0cf', '#3b95ad', '#8ed3da'], 60, 180, 0.55)
    // Red de luz en el fondo.
    g.lineCap = 'round'
    for (let i = 0; i < 46; i++) {
      const x = r() * PX, y = r() * PX, q = 26 + r() * 34, n = 6, o = r() * 6, am = Array.from({ length: n }, () => 0.7 + r() * 0.6)
      envuelto(g, x, y, q * 1.5, () => {
        g.beginPath()
        for (let k = 0; k <= n; k++) {
          const a = o + (k / n) * Math.PI * 2, m = o + ((k - 0.5) / n) * Math.PI * 2, e = am[k % n] * q
          if (!k) g.moveTo(Math.cos(a) * e, Math.sin(a) * e)
          else g.quadraticCurveTo(Math.cos(m) * q * 0.82, Math.sin(m) * q * 0.82, Math.cos(a) * e, Math.sin(a) * e)
        }
        g.strokeStyle = 'rgba(226,250,250,.13)'
        g.lineWidth = 6
        g.stroke()
        g.strokeStyle = 'rgba(240,255,255,.34)'
        g.lineWidth = 1.6
        g.stroke()
      })
    }
  },
  casa(g, r) {
    // Tejas en hileras.
    fondo(g, '#8f452f')
    const filas = 10, h = PX / filas, cols = 14, w = PX / cols
    for (let j = 0; j < filas; j++)
      for (let i = 0; i < cols; i++) {
        const x = i * w, y = j * h, c = elige(['#b9603f', '#ad5638', '#c56d49', '#a55035', '#c0694a'], r)
        const gr = g.createLinearGradient(x, 0, x + w, 0)
        gr.addColorStop(0, 'rgba(255,225,200,.32)')
        gr.addColorStop(0.4, 'rgba(255,225,200,0)')
        gr.addColorStop(1, 'rgba(50,15,5,.5)')
        for (const f of [c, gr]) {
          g.fillStyle = f
          g.beginPath()
          g.roundRect(x + 1, y, w - 2, h - 3, [0, 0, w * 0.45, w * 0.45])
          g.fill()
        }
        g.fillStyle = 'rgba(45,14,6,.34)'
        g.fillRect(x, y, w, 5)
      }
  },
}
