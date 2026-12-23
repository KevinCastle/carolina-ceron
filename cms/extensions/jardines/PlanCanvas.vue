<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { estacionDe, estadoDe, mesDe, type Estado } from './calendario.ts'
import { ZK, altoOf, altoZona, escalaMedidas, areaZona, conPlantas, enZona, esArbol, esContenedor, num, speciesCodes, uid, type Plant, type PlantDef, type ProjectData, type Settings, type Zone, type ZoneKind } from './shared.ts'
import { MARGEN, sprite, varianteDe } from './sprites.ts'
import { LADO, textura, type Textura } from './texturas.ts'

export type Sel = { t: 'p' | 'z'; id: string } | null
export type Mode = 'select' | 'place' | 'zone'

const props = withDefaults(
  defineProps<{
    data: ProjectData
    settings: Settings
    sel?: Sel
    mode?: Mode
    armed?: string | null
    zoneKind?: ZoneKind
    warnIds?: Set<string>
    readonly?: boolean
    /** Escribe el nombre completo bajo cada planta. */
    showNames?: boolean
    /** Momento del año (0 = 1 de julio, 12 = 30 de junio). Sin esto, todo se ve en su mejor momento. */
    pos?: number | null
    /** Se puede mover la vista y elegir, pero no editar. */
    fijo?: boolean
  }>(),
  { sel: null, mode: 'select', armed: null, zoneKind: 'macizo', warnIds: () => new Set(), readonly: false, showNames: false, pos: null, fijo: false },
)
const emit = defineEmits<{
  select: [sel: Sel]
  /** Un arrastre cambió el proyecto: pre es el estado anterior, para deshacer. */
  commit: [pre: string]
  place: [x: number, y: number]
  draw: [zone: Zone]
}>()

const pid = 'j' + uid()
const svg = ref<SVGSVGElement | null>(null)
const vb = reactive({ x: -1, y: -1, w: 16, h: 11 })
let lastW = 0
let userView = false

const snap = (v: number, s: number) => Math.round(Math.round(v / s) * s * 100) / 100
const cat = computed(() => new Map(props.settings.plants.map((c) => [c.id, c])))
const W = computed(() => props.data.w)
const H = computed(() => props.data.h)

/** Tamaño de las medidas y la escala, según el terreno: ni gigantes en un huerto ni ilegibles en un parque. */
const u = computed(() => escalaMedidas(props.data))
/** Metros que mide cada mitad de la barra de escala. */
const tramo = computed(() => { const l = Math.max(W.value, H.value); return l < 3 ? 0.5 : l < 18 ? 1 : l < 40 ? 2 : 5 })
const viewBox = computed(() =>
  props.readonly ? `${-1.3 * u.value} ${-1.2 * u.value} ${W.value + 2.6 * u.value} ${H.value + 2.8 * u.value}` : `${vb.x} ${vb.y} ${vb.w} ${vb.h}`,
)

// --- Lo que se dibuja ---------------------------------------------------------

const gridX = computed(() => Array.from({ length: Math.max(0, Math.ceil(W.value) - 1) }, (_, i) => i + 1).filter((x) => x < W.value))
const gridY = computed(() => Array.from({ length: Math.max(0, Math.ceil(H.value) - 1) }, (_, i) => i + 1).filter((y) => y < H.value))
const zonesBase = computed(() => props.data.zones.filter((z) => !ZK[z.k].overlay).sort((a, b) => ZK[a.k].capa - ZK[b.k].capa))
const zonesOver = computed(() => props.data.zones.filter((z) => ZK[z.k].overlay))

const TEX: Partial<Record<ZoneKind, Textura[]>> = { bancal: ['madera', 'sustrato'], macetero: ['sustrato'], sombra: [] }
const texturas = computed(() => [...new Set<Textura>(['suelo', ...props.data.zones.flatMap((z) => TEX[z.k] ?? [z.k as Textura])])])

/** Sombra que da lo construido, según su altura. */
const alturaDe = (z: Zone) => (z.k === 'casa' ? 2.6 : z.k === 'terraza' ? 0.12 : esContenedor(z.k) ? altoZona(z) : 0)
const sombraDe = (z: Zone) => Math.min(0.55, 0.02 + alturaDe(z) * 0.2)
const MARCO = 0.055
/** Radio de las esquinas de cada suelo. */
const esquina = (z: Zone) => Math.min({ macizo: 0.16, pasto: 0.08, agua: 0.14, gravilla: 0.06, corteza: 0.06 }[z.k as string] ?? 0.015, z.w / 2, z.h / 2)
/** Uniones de las tablas de un bancal largo: una cada 1,6 m. */
const juntas = (l: number) => Array.from({ length: Math.max(0, Math.ceil(l / 1.6) - 1) }, (_, i) => ((i + 1) * l) / Math.ceil(l / 1.6))
/** Techo a cuatro aguas: cada faldón con su luz. */
function techo(z: Zone) {
  const q = Math.min(z.w, z.h) / 2, { x, y, w, h } = z
  const a = w >= h ? [x + q, y + h / 2] : [x + w / 2, y + q], b = w >= h ? [x + w - q, y + h / 2] : [x + w / 2, y + h - q]
  const p = (...v: number[][]) => v.map((c) => c.join(',')).join(' ')
  const nw = [x, y], ne = [x + w, y], se = [x + w, y + h], so = [x, y + h]
  const caras = w >= h
    ? [{ d: p(nw, ne, b, a), o: 0.12, c: '#fff3dc' }, { d: p(ne, se, b), o: 0.2, c: '#1d0a04' }, { d: p(se, so, a, b), o: 0.32, c: '#1d0a04' }, { d: p(so, nw, a), o: 0.03, c: '#fff3dc' }]
    : [{ d: p(nw, ne, a), o: 0.12, c: '#fff3dc' }, { d: p(ne, se, b, a), o: 0.24, c: '#1d0a04' }, { d: p(se, so, b), o: 0.34, c: '#1d0a04' }, { d: p(so, nw, a, b), o: 0.03, c: '#fff3dc' }]
  return { caras, lineas: [[nw, a], [so, w >= h ? a : b], [ne, w >= h ? b : a], [se, b], [a, b]].map(([i, f]) => `M${i.join(' ')}L${f.join(' ')}`).join('') }
}

/** Metros por píxel de pantalla: los números y nombres se ven del mismo tamaño con cualquier zoom. */
const pxW = ref(800)
const mpp = computed(() => (props.readonly ? (W.value + 2.6 * u.value) / 720 : vb.w / (pxW.value || 800)))
interface Label { id: string; x: number; y: number; w: number; t: string }
/** Alto de la letra de las etiquetas: se lee igual con cualquier zoom. */
const fsL = computed(() => 11.5 * mpp.value)
/** Etiquetas de zona, en la esquina. Si no caben en la zona se muestra solo el nombre, o nada. */
const labels = computed<Label[]>(() =>
  [...zonesBase.value, ...zonesOver.value].flatMap((z): Label[] => {
    const l = ZK[z.k].l, fs = fsL.value
    const t = [`${l} · ${num(areaZona(z))} m²`, l].map((s) => ({ s, w: s.length * fs * 0.53 + fs * 1.1 })).find((o) => o.w <= z.w * 0.96 && z.h > fs * 1.8)
    if (!t || z.k === 'macetero') return []
    if (z.k === 'bancal') return [{ id: z.id, x: z.x, y: z.y - fs * 1.7, w: t.w, t: t.s }]
    const m = Math.min(fs * 0.5, 0.12)
    return ZK[z.k].overlay ? [{ id: z.id, x: z.x + z.w - t.w - m, y: z.y + z.h - fs * 1.55 - m, w: t.w, t: t.s }] : [{ id: z.id, x: z.x + m, y: z.y + m, w: t.w, t: t.s }]
  }),
)

interface Drawn { id: string; x: number; y: number; c: PlantDef; r: number; tree: boolean; src?: string; code: number; e: Estado | null }
const codes = computed(() => speciesCodes(props.data))
const mes = computed(() => (props.pos == null ? null : mesDe(props.pos)))
/** Estado de cada especie en el momento que se mira. */
const estados = computed(() => {
  const m = new Map<string, Estado>()
  if (mes.value != null) for (const id of codes.value.keys()) if (cat.value.has(id)) m.set(id, estadoDe(cat.value.get(id)!, mes.value))
  return m
})
/** Último dibujo de cada planta: se muestra mientras se prepara el siguiente. */
const ultimo = new Map<string, string>()
function dibujo(c: PlantDef, id: string, e: Estado | null) {
  const src = sprite(c, varianteDe(id), e?.vista, { urgente: true })
  if (src) ultimo.set(id, src)
  return src ?? ultimo.get(id)
}
const plants = computed<Drawn[]>(() =>
  props.data.plants
    .filter((p) => cat.value.has(p.c))
    .map((p): Drawn => {
      const c = cat.value.get(p.c)!, e = estados.value.get(p.c) ?? null
      return { id: p.id, x: p.x, y: p.y, c, r: c.d / 2, tree: esArbol(c), src: e && !e.t ? undefined : dibujo(c, p.id, e), code: codes.value.get(p.c) ?? 0, e }
    })
    // Lo más alto va encima; los árboles, semitransparentes para ver qué hay debajo.
    .sort((a, b) => +a.tree - +b.tree || altoOf(a.c) - altoOf(b.c) || a.y - b.y),
)
/** Un número por grupo de plantas iguales y vecinas, para no llenar el plano de números. */
const grupos = computed(() => {
  const out: { p: Drawn; n: number }[] = []
  const puestos: { x: number; y: number }[] = []
  // Ni sobre otro número ni sobre el nombre de una zona.
  const m = badge.value * 1.1
  const libreDe = (q: { x: number; y: number }) =>
    puestos.every((o) => Math.hypot(o.x - q.x, o.y - q.y) > badge.value * 2.3) &&
    labels.value.every((l) => q.x < l.x - m || q.x > l.x + l.w + m || q.y < l.y - m || q.y > l.y + fsL.value * 1.55 + m)
  const por = new Map<string, Drawn[]>()
  for (const p of plants.value) por.set(p.c.id, [...(por.get(p.c.id) ?? []), p])
  for (const lista of por.values()) {
    const libres = new Set(lista)
    for (const ini of lista) {
      if (!libres.delete(ini)) continue
      const g = [ini]
      for (let i = 0; i < g.length; i++)
        for (const o of libres) if (Math.hypot(o.x - g[i].x, o.y - g[i].y) <= o.r * 2 * 1.5 + 0.1) { g.push(o); libres.delete(o) }
      const cx = g.reduce((a, o) => a + o.x, 0) / g.length, cy = g.reduce((a, o) => a + o.y, 0) / g.length
      // El número va en la planta más al centro del grupo donde no tape a otro número.
      g.sort((a, o) => Math.hypot(a.x - cx, a.y - cy) - Math.hypot(o.x - cx, o.y - cy))
      const lugar = (o: Drawn) => ({ x: o.x + o.r * 0.7, y: o.y + o.r * 0.7 })
      // Si no cabe ninguno se omite: aparece al acercarse. En el documento van todos.
      const p = g.find((o) => libreDe(lugar(o))) ?? (props.readonly ? g[0] : null)
      if (!p) continue
      puestos.push(lugar(p))
      out.push({ p, n: g.length })
    }
  }
  return out
})
const marcados = computed(() => plants.value.filter((p) => props.warnIds.has(p.id) || (props.sel?.t === 'p' && props.sel.id === p.id)))
/** Tinte suave de la estación. */
const tinte = computed(() => (mes.value == null ? null : [{ c: '#ffcf6b', o: 0.07 }, { c: '#d9772b', o: 0.1 }, { c: '#5f86b5', o: 0.17 }, { c: '#c9e27a', o: 0.05 }][estacionDe(mes.value)]))
const badge = computed(() => 6.5 * mpp.value)
const selZone = computed(() => (props.sel?.t === 'z' ? props.data.zones.find((z) => z.id === props.sel!.id) ?? null : null))
const draft = ref<Zone | null>(null)

// --- Encuadre, zoom y desplazamiento -----------------------------------------

function fit() {
  const el = svg.value
  if (!el || props.readonly) return
  const Wp = el.clientWidth, Hp = el.clientHeight
  if (!Wp || !Hp) return
  const m = 1.1 * u.value
  let w = W.value + m * 2, h = H.value + m * 2.3
  if (w / h > Wp / Hp) h = (w * Hp) / Wp
  else w = (h * Wp) / Hp
  Object.assign(vb, { x: W.value / 2 - w / 2, y: H.value / 2 - h / 2 + 0.15 * u.value, w, h })
  lastW = Wp
  pxW.value = Wp
  userView = false
}
let ro: ResizeObserver | null = null
onMounted(() => {
  if (props.readonly || !svg.value) return
  ro = new ResizeObserver(() => {
    const el = svg.value!
    const Wp = el.clientWidth, Hp = el.clientHeight
    if (!Wp || !Hp) return
    if (!lastW || !userView) return fit()
    const k = vb.w / lastW, cx = vb.x + vb.w / 2, cy = vb.y + vb.h / 2
    Object.assign(vb, { w: Wp * k, h: Hp * k })
    vb.x = cx - vb.w / 2
    vb.y = cy - vb.h / 2
    lastW = Wp
    pxW.value = Wp
  })
  ro.observe(svg.value)
})
onBeforeUnmount(() => ro?.disconnect())
defineExpose({ fit })

function pt(e: { clientX: number; clientY: number }) {
  const r = svg.value!.getBoundingClientRect()
  return { x: vb.x + ((e.clientX - r.left) / r.width) * vb.w, y: vb.y + ((e.clientY - r.top) / r.height) * vb.h }
}
function zoomTo(w: number, anchor: { x: number; y: number }, screen: { x: number; y: number }) {
  const r = svg.value!.getBoundingClientRect()
  w = Math.min(80, Math.max(2.5, w))
  const h = (w * vb.h) / vb.w
  Object.assign(vb, { x: anchor.x - ((screen.x - r.left) / r.width) * w, y: anchor.y - ((screen.y - r.top) / r.height) * h, w, h })
  userView = true
}
function onWheel(e: WheelEvent) {
  if (props.readonly) return
  e.preventDefault()
  zoomTo(vb.w * Math.exp(e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)), pt(e), { x: e.clientX, y: e.clientY })
}

// --- Gestos: tocar, arrastrar, pellizcar ---------------------------------------

type Drag =
  | { kind: 'pan'; sx: number; sy: number; v0: { x: number; y: number; w: number; h: number } }
  | { kind: 'move'; o: { x: number; y: number }; con: { p: Plant; dx: number; dy: number }[]; step: number; dx: number; dy: number; changed: boolean }
  | { kind: 'resize'; z: Zone; changed: boolean }
  | { kind: 'draw'; x0: number; y0: number }
  | { kind: 'pinch'; d0: number; w0: number; anchor: { x: number; y: number } }
let drag: Drag | null = null
let pre = ''
const ptrs = new Map<number, { x: number; y: number }>()
const two = () => {
  const [a, b] = [...ptrs.values()]
  return { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, m: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } }
}

/** Un macetero se ubica más fino que un macizo. */
const pasoDe = (k: ZoneKind) => (esContenedor(k) ? 0.1 : 0.25)
const paso = computed(() => pasoDe(props.zoneKind))
/** Plantas que se mueven con la zona: las que están en ella y no en un bancal o macetero encima. */
function adentro(z: Zone) {
  if (!conPlantas(z.k)) return []
  const encima = props.data.zones.filter((o) => o.id !== z.id && esContenedor(o.k) && ZK[o.k].capa >= ZK[z.k].capa)
  return props.data.plants.filter((p) => enZona(p, z) && !encima.some((o) => enZona(p, o)))
}

function onDown(e: PointerEvent) {
  if (props.readonly) return
  svg.value!.setPointerCapture(e.pointerId)
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY })
  if (ptrs.size === 2) {
    // Un segundo dedo: se deshace lo que el primero alcanzó a mover y se hace zoom.
    if (drag && 'changed' in drag && drag.changed) Object.assign(props.data, JSON.parse(pre))
    draft.value = null
    const { d, m } = two()
    drag = { kind: 'pinch', d0: d, w0: vb.w, anchor: pt({ clientX: m.x, clientY: m.y }) }
    return
  }
  if (ptrs.size > 2) return
  const p = pt(e)
  pre = JSON.stringify(props.data)
  if (props.mode === 'place' && props.armed) {
    if (p.x < -0.5 || p.y < -0.5 || p.x > W.value + 0.5 || p.y > H.value + 0.5) {
      drag = { kind: 'pan', sx: e.clientX, sy: e.clientY, v0: { ...vb } }
      return
    }
    emit('place', snap(p.x, 0.1), snap(p.y, 0.1))
    drag = null
    return
  }
  if (props.mode === 'zone') {
    const x = snap(p.x, paso.value), y = snap(p.y, paso.value)
    draft.value = { id: uid(), k: props.zoneKind, x, y, w: 0, h: 0 }
    drag = { kind: 'draw', x0: x, y0: y }
    return
  }
  const t = (e.target as Element).closest('[data-id],[data-h]') as HTMLElement | null
  if (props.fijo) {
    emit('select', t?.dataset.t === 'p' ? { t: 'p', id: t.dataset.id! } : null)
    drag = { kind: 'pan', sx: e.clientX, sy: e.clientY, v0: { ...vb } }
    return
  }
  if (t?.dataset.h) {
    const z = props.data.zones.find((o) => o.id === t.dataset.h)!
    drag = { kind: 'resize', z, changed: false }
  } else if (t?.dataset.id) {
    const tt = t.dataset.t as 'p' | 'z'
    const o = (tt === 'p' ? props.data.plants : props.data.zones).find((x) => x.id === t.dataset.id)!
    emit('select', { t: tt, id: o.id })
    const con = tt === 'z' ? adentro(o as Zone).map((q) => ({ p: q, dx: q.x - o.x, dy: q.y - o.y })) : []
    drag = { kind: 'move', o, con, step: tt === 'p' ? 0.1 : pasoDe((o as Zone).k), dx: p.x - o.x, dy: p.y - o.y, changed: false }
  } else {
    emit('select', null)
    drag = { kind: 'pan', sx: e.clientX, sy: e.clientY, v0: { ...vb } }
  }
}

function onMove(e: PointerEvent) {
  if (!ptrs.has(e.pointerId) || !drag) return
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY })
  if (drag.kind === 'pinch') {
    if (ptrs.size < 2) return
    const { d, m } = two()
    zoomTo((drag.w0 * drag.d0) / d, drag.anchor, m)
    return
  }
  if (drag.kind === 'pan') {
    const r = svg.value!.getBoundingClientRect()
    vb.x = drag.v0.x - ((e.clientX - drag.sx) / r.width) * drag.v0.w
    vb.y = drag.v0.y - ((e.clientY - drag.sy) / r.height) * drag.v0.h
    userView = true
    return
  }
  const p = pt(e)
  if (drag.kind === 'move') {
    const nx = snap(p.x - drag.dx, drag.step), ny = snap(p.y - drag.dy, drag.step)
    if (nx !== drag.o.x || ny !== drag.o.y) {
      drag.o.x = nx
      drag.o.y = ny
      for (const c of drag.con) {
        c.p.x = snap(nx + c.dx, 0.01)
        c.p.y = snap(ny + c.dy, 0.01)
      }
      drag.changed = true
    }
  } else if (drag.kind === 'resize') {
    const z = drag.z
    const s = pasoDe(z.k), min = z.k === 'macetero' ? 0.2 : 0.5
    let w = Math.max(min, snap(snap(p.x, s) - z.x, 0.01)), h = Math.max(min, snap(snap(p.y, s) - z.y, 0.01))
    if (z.redondo) w = h = Math.max(w, h)
    if (w !== z.w || h !== z.h) {
      z.w = w
      z.h = h
      drag.changed = true
    }
  } else if (drag.kind === 'draw' && draft.value) {
    const x = snap(p.x, paso.value), y = snap(p.y, paso.value)
    Object.assign(draft.value, { x: Math.min(x, drag.x0), y: Math.min(y, drag.y0), w: snap(Math.abs(x - drag.x0), 0.01), h: snap(Math.abs(y - drag.y0), 0.01) })
  }
}

function onUp(e: PointerEvent) {
  ptrs.delete(e.pointerId)
  if (!drag) return
  if (drag.kind === 'pinch') {
    if (ptrs.size === 0) drag = null
    return
  }
  const d = drag
  drag = null
  if (d.kind === 'draw') {
    const z = draft.value
    draft.value = null
    if (!z) return
    // Un macetero se pone con un toque; lo demás se dibuja arrastrando.
    if (z.k === 'macetero' && (z.w < 0.2 || z.h < 0.2)) emit('draw', { ...z, x: snap(d.x0 - 0.2, 0.1), y: snap(d.y0 - 0.2, 0.1), w: 0.4, h: 0.4, redondo: true })
    else if (z.k === 'macetero' || (z.w >= 0.5 && z.h >= 0.5)) emit('draw', z)
  } else if ((d.kind === 'move' || d.kind === 'resize') && d.changed) emit('commit', pre)
}
</script>

<template>
  <svg
    ref="svg"
    class="plan-svg"
    :class="{ live: !readonly, placing: mode !== 'select', fijo }"
    :viewBox="viewBox"
    preserveAspectRatio="xMidYMid meet"
    xmlns="http://www.w3.org/2000/svg"
    role="img"
    aria-label="Plano del jardín"
    @pointerdown="onDown"
    @pointermove="onMove"
    @pointerup="onUp"
    @pointercancel="onUp"
    @wheel="onWheel"
  >
    <defs>
      <pattern v-for="t in texturas" :id="`${pid}-${t}`" :key="t" :width="LADO" :height="LADO" patternUnits="userSpaceOnUse"><image :href="textura(t)" :width="LADO" :height="LADO" preserveAspectRatio="none" /></pattern>
      <radialGradient :id="`${pid}-greda`" cx=".32" cy=".28" r=".95"><stop offset="0" stop-color="#dd8f66" /><stop offset=".55" stop-color="#bf6641" /><stop offset="1" stop-color="#8d422a" /></radialGradient>
      <radialGradient :id="`${pid}-hondo`" cx=".62" cy=".64" r=".62"><stop offset=".55" stop-color="#1c0f08" stop-opacity="0" /><stop offset="1" stop-color="#1c0f08" stop-opacity=".62" /></radialGradient>
      <linearGradient :id="`${pid}-luz`" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fffbe6" stop-opacity=".2" /><stop offset=".5" stop-color="#fffbe6" stop-opacity="0" /><stop offset="1" stop-color="#13261b" stop-opacity=".14" /></linearGradient>
    </defs>

    <g class="deco">
      <rect v-for="(o, i) in [0.16, 0.11, 0.06]" :key="'gs' + i" :x="0.05 - o / 2" :y="0.09 - o / 2" :width="W + o" :height="H + o" rx=".08" fill="#1c2f22" fill-opacity=".09" />
    </g>
    <rect x="0" y="0" :width="W" :height="H" :fill="`url(#${pid}-suelo)`" />
    <image v-if="data.foto && !readonly" :href="data.foto" x="0" y="0" :width="W" :height="H" preserveAspectRatio="xMidYMid slice" :opacity="data.fotoOp" />

    <g v-for="z in zonesBase" :key="z.id" :data-id="z.id" data-t="z" class="z" :opacity="data.foto && !readonly ? 0.78 : 1">
      <template v-if="alturaDe(z)">
        <template v-for="k in [1, 0.88, 0.76, 0.64, 0.52, 0.4]" :key="k">
          <ellipse v-if="z.redondo" :cx="z.x + z.w / 2 + sombraDe(z) * k" :cy="z.y + z.h / 2 + sombraDe(z) * k * 1.15" :rx="z.w / 2 + 0.01" :ry="z.h / 2 + 0.01" fill="#13261b" fill-opacity=".075" />
          <path v-else :d="`M${z.x} ${z.y + z.h}V${z.y + 0.02}H${z.x + z.w}l${sombraDe(z) * k} ${sombraDe(z) * k * 1.15}V${z.y + z.h + sombraDe(z) * k * 1.15}H${z.x + sombraDe(z) * k}Z`" fill="#13261b" fill-opacity=".075" />
        </template>
      </template>

      <template v-if="z.k === 'bancal'">
        <rect :x="z.x" :y="z.y" :width="z.w" :height="z.h" rx=".015" :fill="`url(#${pid}-madera)`" />
        <rect :x="z.x + 0.006" :y="z.y + 0.006" :width="z.w - 0.012" :height="z.h - 0.012" rx=".01" fill="none" stroke="#fff0cf" stroke-opacity=".45" stroke-width=".012" />
        <g class="deco">
          <rect :x="z.x + MARCO" :y="z.y + MARCO" :width="z.w - MARCO * 2" :height="z.h - MARCO * 2" :fill="`url(#${pid}-sustrato)`" />
          <path v-for="k in [0.09, 0.055, 0.025]" :key="k" :d="`M${z.x + MARCO} ${z.y + z.h - MARCO}V${z.y + MARCO}H${z.x + z.w - MARCO}v${k}H${z.x + MARCO + k}V${z.y + z.h - MARCO}Z`" fill="#150b05" fill-opacity=".26" />
          <path
            :d="juntas(z.w).map((j) => `M${z.x + j} ${z.y}v${MARCO}M${z.x + j} ${z.y + z.h}v${-MARCO}`).join('') + juntas(z.h).map((j) => `M${z.x} ${z.y + j}h${MARCO}M${z.x + z.w} ${z.y + j}h${-MARCO}`).join('') + `M${z.x} ${z.y}l${MARCO} ${MARCO}M${z.x + z.w} ${z.y}l${-MARCO} ${MARCO}M${z.x} ${z.y + z.h}l${MARCO} ${-MARCO}M${z.x + z.w} ${z.y + z.h}l${-MARCO} ${-MARCO}`"
            stroke="#5b3413" stroke-opacity=".75" stroke-width=".01"
          />
          <rect :x="z.x" :y="z.y" :width="z.w" :height="z.h" rx=".015" fill="none" stroke="#5b3413" stroke-opacity=".7" stroke-width=".01" />
        </g>
      </template>

      <template v-else-if="z.k === 'macetero' && z.redondo">
        <ellipse :cx="z.x + z.w / 2" :cy="z.y + z.h / 2" :rx="z.w / 2" :ry="z.h / 2" :fill="`url(#${pid}-greda)`" stroke="#74351f" stroke-width=".008" />
        <g class="deco">
          <ellipse :cx="z.x + z.w / 2" :cy="z.y + z.h / 2" :rx="z.w * 0.45" :ry="z.h * 0.45" fill="none" stroke="#f3b38d" stroke-opacity=".6" :stroke-width="z.w * 0.025" />
          <ellipse :cx="z.x + z.w / 2" :cy="z.y + z.h / 2" :rx="z.w * 0.405" :ry="z.h * 0.405" :fill="`url(#${pid}-sustrato)`" />
          <ellipse :cx="z.x + z.w / 2" :cy="z.y + z.h / 2" :rx="z.w * 0.405" :ry="z.h * 0.405" :fill="`url(#${pid}-hondo)`" />
        </g>
      </template>
      <template v-else-if="z.k === 'macetero'">
        <rect :x="z.x" :y="z.y" :width="z.w" :height="z.h" rx=".03" :fill="`url(#${pid}-greda)`" stroke="#74351f" stroke-width=".008" />
        <g class="deco">
          <rect :x="z.x + 0.016" :y="z.y + 0.016" :width="Math.max(0.05, z.w - 0.032)" :height="Math.max(0.05, z.h - 0.032)" rx=".02" fill="none" stroke="#f3b38d" stroke-opacity=".6" stroke-width=".01" />
          <rect :x="z.x + 0.04" :y="z.y + 0.04" :width="Math.max(0.04, z.w - 0.08)" :height="Math.max(0.04, z.h - 0.08)" rx=".015" :fill="`url(#${pid}-sustrato)`" />
          <path v-for="k in [0.06, 0.03]" :key="k" :d="`M${z.x + 0.04} ${z.y + z.h - 0.04}V${z.y + 0.04}H${z.x + z.w - 0.04}v${k}H${z.x + 0.04 + k}V${z.y + z.h - 0.04}Z`" fill="#150b05" fill-opacity=".3" />
        </g>
      </template>

      <template v-else-if="z.k === 'casa'">
        <rect :x="z.x" :y="z.y" :width="z.w" :height="z.h" :fill="`url(#${pid}-casa)`" />
        <g class="deco">
          <polygon v-for="(c, i) in techo(z).caras" :key="i" :points="c.d" :fill="c.c" :fill-opacity="c.o" />
          <path :d="techo(z).lineas" fill="none" stroke="#7a3520" stroke-width=".11" stroke-linecap="round" />
          <path :d="techo(z).lineas" fill="none" stroke="#d58662" stroke-width=".045" stroke-linecap="round" />
          <rect :x="z.x" :y="z.y" :width="z.w" :height="z.h" fill="none" stroke="#6b2f1c" stroke-width=".05" />
        </g>
      </template>

      <template v-else-if="z.k === 'agua'">
        <rect :x="z.x" :y="z.y" :width="z.w" :height="z.h" :rx="esquina(z)" fill="#e4ddcf" stroke="#a89f8c" stroke-width=".02" />
        <g class="deco">
          <rect :x="z.x + 0.13" :y="z.y + 0.13" :width="Math.max(0.1, z.w - 0.26)" :height="Math.max(0.1, z.h - 0.26)" :rx="esquina(z) * 0.7" :fill="`url(#${pid}-agua)`" />
          <path v-for="k in [0.2, 0.12, 0.05]" :key="k" :d="`M${z.x + 0.13} ${z.y + z.h - 0.18}V${z.y + 0.17}q0 -.04 .04 -.04H${z.x + z.w - 0.18}v${k}H${z.x + 0.13 + k}V${z.y + z.h - 0.18}Z`" fill="#0c3d50" fill-opacity=".17" />
        </g>
      </template>

      <template v-else>
        <rect :x="z.x" :y="z.y" :width="z.w" :height="z.h" :rx="esquina(z)" :fill="`url(#${pid}-${z.k})`" />
        <!-- Borde hundido en la tierra: oscuro donde no llega la luz, claro al frente. -->
        <rect v-if="z.k === 'macizo'" class="deco" :x="z.x + 0.04" :y="z.y + 0.04" :width="z.w - 0.08" :height="z.h - 0.08" :rx="esquina(z) * 0.8" fill="none" stroke="#24140b" stroke-opacity=".3" stroke-width=".08" />
        <rect class="deco" :x="z.x" :y="z.y" :width="z.w" :height="z.h" :rx="esquina(z)" fill="none" :stroke="z.k === 'pasto' ? '#4d7a2d' : '#3a2a1c'" stroke-opacity=".55" stroke-width=".022" />
      </template>
    </g>

    <g class="grid">
      <line v-for="x in gridX" :key="'gx' + x" :x1="x" y1="0" :x2="x" :y2="H" class="gl" />
      <line v-for="y in gridY" :key="'gy' + y" x1="0" :y1="y" :x2="W" :y2="y" class="gl" />
    </g>

    <g v-for="p in plants" :key="p.id" :data-id="p.id" data-t="p" class="pl" :transform="`translate(${p.x} ${p.y})`">
      <image
        v-if="p.src"
        class="deco crece"
        :href="p.src"
        :x="-p.r * MARGEN" :y="-p.r * MARGEN" :width="p.r * 2 * MARGEN" :height="p.r * 2 * MARGEN"
        :opacity="p.tree ? 0.9 : 1"
        :style="p.e ? { transform: `scale(${p.e.t})` } : undefined"
      />
      <!-- En el año: donde todavía no hay nada queda el lugar marcado. -->
      <template v-else-if="p.e && !p.e.t">
        <circle :r="p.r * 0.86" class="hueco" :class="p.e.e" />
        <g v-if="p.e.e === 'almacigo'" class="deco brote" :transform="`scale(${Math.min(0.12, p.r * 0.5)})`">
          <path d="M0 .9C0 .4 0 .2 0 -.1M0 0C-.7 .1 -.95 -.35 -.95 -.75 -.4 -.75 0 -.5 0 0ZM0 -.1C0 -.7 .4 -.95 .95 -1 .95 -.45 .6 -.1 0 -.1Z" />
        </g>
      </template>
      <circle :r="p.r * 0.95" fill="transparent" />
    </g>
    <rect v-for="z in zonesOver" :key="z.id" :data-id="z.id" data-t="z" :x="z.x" :y="z.y" :width="z.w" :height="z.h" rx=".3" class="shade" />
    <g class="deco">
      <template v-for="z in zonesOver" :key="'s' + z.id">
        <rect v-for="k in [0.12, 0.24, 0.36]" :key="k" :x="z.x + k" :y="z.y + k" :width="Math.max(0, z.w - k * 2)" :height="Math.max(0, z.h - k * 2)" rx=".25" fill="#1d3350" fill-opacity=".055" />
      </template>
      <rect x="0" y="0" :width="W" :height="H" :fill="`url(#${pid}-luz)`" />
      <rect v-if="tinte" x="0" y="0" :width="W" :height="H" :fill="tinte.c" :fill-opacity="tinte.o" class="tinte" />
      <rect x="0" y="0" :width="W" :height="H" class="border" />
    </g>

    <g v-for="p in marcados" :key="'m' + p.id" class="deco" :transform="`translate(${p.x} ${p.y})`">
      <circle v-if="!readonly && warnIds.has(p.id)" :r="p.r + 0.06" class="wr" />
      <circle v-if="!readonly && sel?.id === p.id" :r="p.r + 0.03" class="selr" />
    </g>
    <line x1="0" :y1="-.35 * u" :x2="W" :y2="-.35 * u" class="dl" />
    <text class="dim" :transform="`translate(${W / 2} ${-0.5 * u}) scale(${u})`" text-anchor="middle">{{ num(W) }} m</text>
    <line :x1="-.35 * u" y1="0" :x2="-.35 * u" :y2="H" class="dl" />
    <text class="dim" :transform="`translate(${-0.5 * u} ${H / 2}) rotate(-90) scale(${u})`" text-anchor="middle">{{ num(H) }} m</text>
    <g :transform="`translate(0 ${H + 0.45 * u}) scale(${u})`">
      <rect :width="tramo / u" height=".12" class="sb-dark" />
      <rect :x="tramo / u" :width="tramo / u" height=".12" class="sb-light" />
      <text class="dim small" y=".48">0</text>
      <text class="dim small" :x="tramo / u" y=".48" text-anchor="middle">{{ num(tramo) }}</text>
      <text class="dim small" :x="(tramo * 2) / u" y=".48" text-anchor="middle">{{ num(tramo * 2) }} m</text>
      <text class="dim small" :x="(tramo * 2) / u + 0.4" y=".17">Escala</text>
    </g>

    <g v-for="l in labels" :key="'l' + l.id" class="zlabel" :data-id="l.id" data-t="z" :transform="`translate(${l.x} ${l.y})`">
      <!-- La etiqueta también elige la zona: en un bancal lleno no queda tierra que tocar. -->
      <rect v-if="!readonly" class="toque" :x="-fsL * 0.4" :y="-fsL * 0.5" :width="l.w + fsL * 0.8" :height="fsL * 2.5" />
      <rect class="fondo" :class="{ fuera: l.y < 0 }" :width="l.w" :height="fsL * 1.55" :rx="fsL * 0.4" />
      <text :x="l.w / 2" :y="fsL * 0.8" :style="{ fontSize: fsL + 'px' }">{{ l.t }}</text>
    </g>
    <!-- Números y nombres encima de todas las plantas, para que nunca queden tapados. -->
    <g class="tags">
      <g v-for="{ p, n } in grupos" :key="'t' + p.id" :transform="`translate(${p.x} ${p.y})`">
        <!-- El número va en el borde de la planta, para no tapar el dibujo. -->
        <g :transform="`translate(${p.r * 0.7} ${p.r * 0.7})`" :class="p.e && { cos: p.e.cosecha, flo: p.e.flor && !p.e.cosecha }">
          <circle :r="p.code > 9 ? badge * 1.15 : badge" class="tag-dot" />
          <text class="tag-num" :style="{ fontSize: badge * 1.35 + 'px' }">{{ p.code }}</text>
        </g>
        <text v-if="showNames" class="tag-name" :y="p.r + badge * 1.9" :style="{ fontSize: badge * 1.45 + 'px', strokeWidth: badge * 0.45 + 'px' }">{{ p.c.n }}{{ n > 1 ? ` × ${n}` : '' }}</text>
      </g>
    </g>

    <template v-if="!readonly && selZone">
      <rect :x="selZone.x" :y="selZone.y" :width="selZone.w" :height="selZone.h" :rx="selZone.redondo ? selZone.w / 2 : 0" class="selr" pointer-events="none" />
      <circle v-if="!fijo" :data-h="selZone.id" :cx="selZone.x + selZone.w" :cy="selZone.y + selZone.h" :r="badge * 1.25" class="handle-dot" />
      <circle v-if="!fijo" :data-h="selZone.id" :cx="selZone.x + selZone.w" :cy="selZone.y + selZone.h" :r="badge * 2.8" class="handle-hit" />
    </template>
    <rect v-if="draft" :x="draft.x" :y="draft.y" :width="draft.w" :height="draft.h" class="draft" />
    <text v-if="draft && draft.w > 0.3 && draft.h > 0.2" :x="draft.x + draft.w / 2" :y="draft.y + draft.h / 2" class="tag-name medida" :style="{ fontSize: badge * 2 + 'px', strokeWidth: badge * 0.6 + 'px' }">{{ num(draft.w, 2) }} × {{ num(draft.h, 2) }} m</text>
  </svg>
</template>

<style scoped>
.plan-svg { display: block; width: 100%; height: 100%; user-select: none; -webkit-user-select: none; }
.plan-svg.live { touch-action: none; }
/* En el año el plano no se edita: deslizar hacia abajo mueve la página. */
.plan-svg.live.fijo { touch-action: pan-y; }
.deco, .grid { pointer-events: none; }
.gl { stroke: rgba(23, 40, 28, 0.12); stroke-width: 1; vector-effect: non-scaling-stroke; }
.z { cursor: move; }
.shade { fill: #1d3350; fill-opacity: 0.13; cursor: move; }
.crece { transform-box: view-box; transform-origin: 0 0; }
.hueco { fill: rgba(255, 250, 230, 0.07); stroke: #fff6dc; stroke-opacity: 0.6; stroke-width: 1.3; stroke-dasharray: 2 4; stroke-linecap: round; vector-effect: non-scaling-stroke; }
.hueco.reposo { stroke-opacity: 0.32; }
.hueco.almacigo { stroke: #d9f0a8; stroke-opacity: 0.9; }
.brote { fill: #a9d36c; stroke: #5d8f38; stroke-width: 0.12; stroke-linecap: round; }
.tinte { mix-blend-mode: multiply; transition: fill 0.6s, fill-opacity 0.6s; }
.cos .tag-dot { fill: #cf5230; stroke: #fff; }
.cos .tag-num, .flo .tag-num { fill: #fff; }
.flo .tag-dot { fill: #c2569b; stroke: #fff; }
.medida { dominant-baseline: central; }
.border { fill: none; stroke: #2b3f2f; stroke-width: 1.6; vector-effect: non-scaling-stroke; }
.zlabel .fondo { fill: #14251b; fill-opacity: 0.58; }
.zlabel .fondo.fuera { fill: #5f6b62; fill-opacity: 1; }
.zlabel .toque { fill: transparent; }
.live .zlabel { cursor: pointer; }
.zlabel text { fill: #fffdf4; font-weight: 550; text-anchor: middle; dominant-baseline: central; }
.pl { cursor: grab; }
.fijo .z, .fijo .shade { cursor: default; }
.fijo .pl { cursor: pointer; }
.tags { pointer-events: none; }
.tag-dot { fill: #fff; stroke: #17321f; stroke-width: 1.2; vector-effect: non-scaling-stroke; }
.tag-num { font-weight: 700; fill: #17321f; text-anchor: middle; dominant-baseline: central; font-variant-numeric: tabular-nums; }
.tag-name { font-weight: 600; fill: #17321f; text-anchor: middle; dominant-baseline: hanging; paint-order: stroke; stroke: rgba(255, 255, 255, 0.85); stroke-linejoin: round; }
.dim { font-size: 0.3px; font-weight: 500; fill: #4c5a4e; }
.dim.small { font-size: 0.26px; }
.dl { stroke: #4c5a4e; stroke-width: 1; vector-effect: non-scaling-stroke; }
.sb-dark { fill: #17321f; }
.sb-light { fill: #fff; stroke: #17321f; stroke-width: 1; vector-effect: non-scaling-stroke; }
.selr { fill: none; stroke: #1f5c46; stroke-width: 2.5; stroke-dasharray: 5 3; vector-effect: non-scaling-stroke; }
.wr { fill: none; stroke: #e2572b; stroke-width: 2; stroke-dasharray: 2 4; stroke-linecap: round; vector-effect: non-scaling-stroke; }
.handle-dot { fill: #fff; stroke: #1f5c46; stroke-width: 2; vector-effect: non-scaling-stroke; cursor: nwse-resize; }
.handle-hit { fill: transparent; cursor: nwse-resize; }
.draft { fill: rgba(214, 238, 110, 0.35); stroke: #17321f; stroke-width: 2; stroke-dasharray: 6 4; vector-effect: non-scaling-stroke; }
.placing { cursor: crosshair; }
</style>
