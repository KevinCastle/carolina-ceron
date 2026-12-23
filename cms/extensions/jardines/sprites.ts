import { shallowReactive } from 'vue'
import { plantGlyph, seedOf, type Vista } from './glyphs.ts'
import type { PlantDef } from './shared.ts'

// Las plantas se dibujan con cientos de hojas. Para que el plano siga liviano con cientos de
// ejemplares, cada dibujo se pasa una vez a imagen y el plano repite esa imagen.

/** Ejemplares distintos por especie: suficientes para que no se note la repetición. */
export const VARIANTES = 5
/** La imagen cubre 1,42 radios hacia cada lado, para que entre la sombra. */
export const MARGEN = 1.42

type Def = Pick<PlantDef, 'tipo' | 'forma' | 'col' | 'hoja' | 'acento' | 'flor' | 'otono' | 'alto' | 'd'>
interface Pedido { key: string; def: Def; v: number; vista: Vista; px: number }

const listas = shallowReactive(new Map<string, string>())
const pedidas = new Set<string>()
const cola: Pedido[] = []
let activas = 0

const claveVista = (v: Vista) => `${v.flor === undefined ? '' : +v.flor}${v.fruto === undefined ? '' : +v.fruto}${v.hoja ?? ''}`

/** Imagen de una planta. Mientras se prepara devuelve undefined; al estar lista se redibuja solo. */
export function sprite(def: Def, v: number, vista: Vista = {}, o: { px?: number; urgente?: boolean } = {}): string | undefined {
  const px = o.px ?? Math.round(Math.min(800, Math.max(112, def.d * MARGEN * 230)))
  const key = [def.tipo, def.forma, def.col, def.hoja, def.acento, def.flor, def.otono, def.alto, def.d, v, claveVista(vista), px].join('|')
  const url = listas.get(key)
  if (url || pedidas.has(key)) return url
  pedidas.add(key)
  const p = { key, def: { ...def }, v, vista, px }
  if (o.urgente) cola.unshift(p)
  else cola.push(p)
  avanza()
}
export const varianteDe = (id: string) => seedOf(id) % VARIANTES

function avanza() {
  while (activas < 6 && cola.length) {
    activas++
    pinta(cola.shift()!).finally(() => {
      activas--
      avanza()
    })
  }
}
async function pinta({ key, def, v, vista, px }: Pedido) {
  const r = def.d / 2, m = r * MARGEN
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="${-m} ${-m} ${m * 2} ${m * 2}">${plantGlyph(def, r, v * 977 + 41, vista)}</svg>`
  const img = new Image()
  img.src = 'data:image/svg+xml,' + encodeURIComponent(svg)
  try {
    await img.decode()
    const cv = document.createElement('canvas')
    cv.width = cv.height = px
    cv.getContext('2d')!.drawImage(img, 0, 0, px, px)
    // toBlob espera a que el navegador esté desocupado y tarda mucho más que esto.
    const bytes = Uint8Array.from(atob(cv.toDataURL().split(',')[1]), (ch) => ch.charCodeAt(0))
    listas.set(key, URL.createObjectURL(new Blob([bytes], { type: 'image/png' })))
  } catch {
    // Si el navegador no pudo pasarla a imagen, se usa el dibujo original.
    listas.set(key, img.src)
  }
}
/** Espera a que estén listas todas las imágenes pedidas, para imprimir sin huecos. */
export async function spritesListos(max = 8000) {
  const t = Date.now()
  while ((cola.length || activas) && Date.now() - t < max) await new Promise((r) => setTimeout(r, 60))
}
