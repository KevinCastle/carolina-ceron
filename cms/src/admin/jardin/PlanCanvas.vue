<script setup lang="ts">
import { plantGlyph, seedOf } from './glyphs.ts'
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { ZK, formaOf, num, speciesCodes, uid, type PlantDef, type ProjectData, type Settings, type Zone, type ZoneKind } from '../../shared/jardin.ts'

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
  }>(),
  { sel: null, mode: 'select', armed: null, zoneKind: 'macizo', warnIds: () => new Set(), readonly: false, showNames: false },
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

const viewBox = computed(() =>
  props.readonly ? `-1.3 -1.2 ${W.value + 2.6} ${H.value + 2.6}` : `${vb.x} ${vb.y} ${vb.w} ${vb.h}`,
)

// --- Lo que se dibuja ---------------------------------------------------------

const gridX = computed(() => Array.from({ length: Math.max(0, Math.ceil(W.value) - 1) }, (_, i) => i + 1).filter((x) => x < W.value))
const gridY = computed(() => Array.from({ length: Math.max(0, Math.ceil(H.value) - 1) }, (_, i) => i + 1).filter((y) => y < H.value))
const zonesBase = computed(() => props.data.zones.filter((z) => !ZK[z.k].overlay))
const zonesOver = computed(() => props.data.zones.filter((z) => ZK[z.k].overlay))

interface Label { id: string; x: number; y: number; t: string; fs: number; anchor: 'start' | 'end'; rot: boolean }
const labels = computed<Label[]>(() =>
  props.data.zones.flatMap((z): Label[] => {
    const d = ZK[z.k]
    if (d.overlay)
      return z.w >= 1.3 && z.h >= 0.6 ? [{ id: z.id, x: z.x + z.w - 0.15, y: z.y + z.h - 0.18, t: d.l, fs: 0.34, anchor: 'end', rot: false }] : []
    const vert = z.h > z.w * 2 && z.w < 2.5
    const len = vert ? z.h : z.w
    const thin = vert ? z.w : z.h
    if (len < 1.1 || thin < 0.55) return []
    const big = len >= 3 && thin >= 0.8
    const fs = big ? 0.38 : 0.3
    const t = big ? `${d.l} · ${num(z.w * z.h)} m²` : d.l
    return vert
      ? [{ id: z.id, x: z.x + z.w / 2 - fs * 0.35, y: z.y + 0.15, t, fs, anchor: 'start', rot: true }]
      : [{ id: z.id, x: z.x + 0.15, y: z.y + 0.45, t, fs, anchor: 'start', rot: false }]
  }),
)

interface Drawn { id: string; x: number; y: number; c: PlantDef; r: number; tree: boolean; svg: string; code: number }
const codes = computed(() => speciesCodes(props.data))
// El dibujo depende solo de la especie, el tamaño y el ejemplar: se guarda para no rehacerlo en cada arrastre.
const glyphCache = new Map<string, string>()
function glyph(c: PlantDef, id: string) {
  const key = `${id}|${c.col}|${c.d}|${formaOf(c)}`
  let g = glyphCache.get(key)
  if (!g) glyphCache.set(key, (g = plantGlyph(c, c.d / 2, seedOf(id))))
  return g
}
const plants = computed<Drawn[]>(() => {
  const list = props.data.plants.filter((p) => cat.value.has(p.c)).map((p): Drawn => {
    const c = cat.value.get(p.c)!
    return { id: p.id, x: p.x, y: p.y, c, r: c.d / 2, tree: formaOf(c) === 'arbol', svg: glyph(c, p.id), code: codes.value.get(p.c) ?? 0 }
  })
  // Primero las grandes y encima las chicas; los árboles van arriba, semitransparentes.
  return [...list.filter((d) => !d.tree).sort((a, b) => b.r - a.r), ...list.filter((d) => d.tree)]
})
/** Metros por píxel de pantalla: los números y nombres se ven del mismo tamaño con cualquier zoom. */
const pxW = ref(800)
const mpp = computed(() => (props.readonly ? (W.value + 2.6) / 720 : vb.w / (pxW.value || 800)))
const badge = computed(() => 6.5 * mpp.value)
const selZone = computed(() => (props.sel?.t === 'z' ? props.data.zones.find((z) => z.id === props.sel!.id) ?? null : null))
const draft = ref<Zone | null>(null)

// --- Encuadre, zoom y desplazamiento -----------------------------------------

function fit() {
  const el = svg.value
  if (!el || props.readonly) return
  const Wp = el.clientWidth, Hp = el.clientHeight
  if (!Wp || !Hp) return
  const m = 1.1
  let w = W.value + m * 2, h = H.value + m * 2.3
  if (w / h > Wp / Hp) h = (w * Hp) / Wp
  else w = (h * Wp) / Hp
  Object.assign(vb, { x: W.value / 2 - w / 2, y: H.value / 2 - h / 2 + 0.15, w, h })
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
  | { kind: 'move'; o: { x: number; y: number }; step: number; dx: number; dy: number; changed: boolean }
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
    const x = snap(p.x, 0.25), y = snap(p.y, 0.25)
    draft.value = { id: uid(), k: props.zoneKind, x, y, w: 0, h: 0 }
    drag = { kind: 'draw', x0: x, y0: y }
    return
  }
  const t = (e.target as Element).closest('[data-id],[data-h]') as HTMLElement | null
  if (t?.dataset.h) {
    const z = props.data.zones.find((o) => o.id === t.dataset.h)!
    drag = { kind: 'resize', z, changed: false }
  } else if (t?.dataset.id) {
    const tt = t.dataset.t as 'p' | 'z'
    const o = (tt === 'p' ? props.data.plants : props.data.zones).find((x) => x.id === t.dataset.id)!
    emit('select', { t: tt, id: o.id })
    drag = { kind: 'move', o, step: tt === 'p' ? 0.1 : 0.25, dx: p.x - o.x, dy: p.y - o.y, changed: false }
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
      drag.changed = true
    }
  } else if (drag.kind === 'resize') {
    const z = drag.z
    const w = Math.max(0.5, snap(snap(p.x, 0.25) - z.x, 0.01)), h = Math.max(0.5, snap(snap(p.y, 0.25) - z.y, 0.01))
    if (w !== z.w || h !== z.h) {
      z.w = w
      z.h = h
      drag.changed = true
    }
  } else if (drag.kind === 'draw' && draft.value) {
    const x = snap(p.x, 0.25), y = snap(p.y, 0.25)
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
    if (z && z.w >= 0.5 && z.h >= 0.5) emit('draw', z)
  } else if ((d.kind === 'move' || d.kind === 'resize') && d.changed) emit('commit', pre)
}
</script>

<template>
  <svg
    ref="svg"
    class="plan-svg"
    :class="{ live: !readonly, placing: mode !== 'select' }"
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
      <pattern :id="`${pid}-pasto`" width=".3" height=".3" patternUnits="userSpaceOnUse"><rect width=".3" height=".3" fill="#a7c785" /><path d="M.05 .2l.03-.08M.18 .1l.02-.07M.22 .27l.03-.07" stroke="#84ab60" stroke-width=".022" stroke-linecap="round" /></pattern>
      <pattern :id="`${pid}-macizo`" width=".25" height=".25" patternUnits="userSpaceOnUse"><rect width=".25" height=".25" fill="#6e5440" /><circle cx=".07" cy=".08" r=".025" fill="#866851" /><circle cx=".18" cy=".19" r=".02" fill="#5a4332" /></pattern>
      <pattern :id="`${pid}-gravilla`" width=".2" height=".2" patternUnits="userSpaceOnUse"><rect width=".2" height=".2" fill="#dcd8cc" /><circle cx=".05" cy=".06" r=".03" fill="#bdb7a8" /><circle cx=".15" cy=".14" r=".025" fill="#c9c3b4" /><circle cx=".14" cy=".04" r=".015" fill="#a9a395" /></pattern>
      <pattern :id="`${pid}-corteza`" width=".3" height=".3" patternUnits="userSpaceOnUse"><rect width=".3" height=".3" fill="#93603f" /><path d="M.03 .07h.09M.15 .2h.1M.05 .25h.06" stroke="#b27c54" stroke-width=".035" stroke-linecap="round" /></pattern>
      <pattern :id="`${pid}-terraza`" width=".6" height=".6" patternUnits="userSpaceOnUse"><rect width=".6" height=".6" fill="#d3c8ae" /><path d="M0 0h.6M0 0v.6" fill="none" stroke="#b5a888" stroke-width=".02" /></pattern>
      <pattern :id="`${pid}-sombra`" width=".25" height=".25" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width=".25" height=".25" fill="rgba(25,45,70,.10)" /><line x1=".02" y1="0" x2=".02" y2=".25" stroke="rgba(25,45,70,.38)" stroke-width=".03" /></pattern>
    </defs>

    <rect x="0" y="0" :width="W" :height="H" class="ground" />
    <image v-if="data.foto && !readonly" :href="data.foto" x="0" y="0" :width="W" :height="H" preserveAspectRatio="xMidYMid slice" :opacity="data.fotoOp" />
    <line v-for="x in gridX" :key="'gx' + x" :x1="x" y1="0" :x2="x" :y2="H" class="gl" />
    <line v-for="y in gridY" :key="'gy' + y" x1="0" :y1="y" :x2="W" :y2="y" class="gl" />

    <rect
      v-for="z in [...zonesBase, ...zonesOver]"
      :key="z.id"
      :data-id="z.id"
      data-t="z"
      :x="z.x" :y="z.y" :width="z.w" :height="z.h"
      :fill="`url(#${pid}-${z.k})`"
      :opacity="data.foto && !readonly && !ZK[z.k].overlay ? 0.7 : 1"
      class="zr"
    />
    <rect x="0" y="0" :width="W" :height="H" class="border" />
    <text
      v-for="l in labels"
      :key="'l' + l.id"
      class="zlabel"
      :x="l.rot ? undefined : l.x"
      :y="l.rot ? undefined : l.y"
      :transform="l.rot ? `translate(${l.x} ${l.y}) rotate(90)` : undefined"
      :text-anchor="l.anchor"
      :style="{ fontSize: l.fs + 'px' }"
    >{{ l.t }}</text>

    <g v-for="p in plants" :key="p.id" :data-id="p.id" data-t="p" class="pl" :transform="`translate(${p.x} ${p.y})`">
      <g :opacity="p.tree ? 0.86 : 1" v-html="p.svg" />
      <circle v-if="!readonly && warnIds.has(p.id)" :r="p.r + 0.12" class="wr" />
      <circle v-if="!readonly && sel?.id === p.id" :r="p.r + 0.07" class="selr" />
    </g>
    <!-- Números y nombres encima de todas las plantas, para que nunca queden tapados. -->
    <g class="tags">
      <g v-for="p in plants" :key="'t' + p.id" :transform="`translate(${p.x} ${p.y})`">
        <!-- El número va en el borde de la planta, para no tapar el dibujo. -->
        <g :transform="`translate(${p.r * 0.7} ${p.r * 0.7})`">
          <circle :r="p.code > 9 ? badge * 1.15 : badge" class="tag-dot" />
          <text class="tag-num" :style="{ fontSize: badge * 1.35 + 'px' }">{{ p.code }}</text>
        </g>
        <text v-if="showNames" class="tag-name" :y="p.r + badge * 1.9" :style="{ fontSize: badge * 1.45 + 'px', strokeWidth: badge * 0.45 + 'px' }">{{ p.c.n }}</text>
      </g>
    </g>

    <line x1="0" y1="-.35" :x2="W" y2="-.35" class="dl" />
    <text class="dim" :x="W / 2" y="-.5" text-anchor="middle">{{ num(W) }} m</text>
    <line x1="-.35" y1="0" x2="-.35" :y2="H" class="dl" />
    <text class="dim" :transform="`translate(-.5 ${H / 2}) rotate(-90)`" text-anchor="middle">{{ num(H) }} m</text>
    <g :transform="`translate(0 ${H + 0.45})`">
      <rect width="1" height=".12" class="sb-dark" />
      <rect x="1" width="1" height=".12" class="sb-light" />
      <text class="dim small" y=".48">0</text>
      <text class="dim small" x="1" y=".48" text-anchor="middle">1</text>
      <text class="dim small" x="2" y=".48" text-anchor="middle">2 m</text>
    </g>

    <template v-if="!readonly && selZone">
      <rect :x="selZone.x" :y="selZone.y" :width="selZone.w" :height="selZone.h" class="selr" pointer-events="none" />
      <circle :data-h="selZone.id" :cx="selZone.x + selZone.w" :cy="selZone.y + selZone.h" r=".24" class="handle-dot" />
    </template>
    <rect v-if="draft" :x="draft.x" :y="draft.y" :width="draft.w" :height="draft.h" class="draft" />
  </svg>
</template>

<style scoped>
.plan-svg { display: block; width: 100%; height: 100%; user-select: none; -webkit-user-select: none; }
.plan-svg.live { touch-action: none; }
.ground { fill: #e9dfc7; }
.gl { stroke: rgba(23, 50, 31, 0.13); stroke-width: 1; vector-effect: non-scaling-stroke; }
.zr { stroke: rgba(20, 30, 20, 0.35); stroke-width: 1; vector-effect: non-scaling-stroke; }
.border { fill: none; stroke: #17321f; stroke-width: 2; vector-effect: non-scaling-stroke; }
.zlabel { font-family: Georgia, 'Times New Roman', serif; font-style: italic; fill: #1c2a20; paint-order: stroke; stroke: rgba(255, 255, 255, 0.75); stroke-width: 0.07px; stroke-linejoin: round; pointer-events: none; }
.pl { cursor: grab; }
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
.wr { fill: none; stroke: #a3471f; stroke-width: 2.5; stroke-dasharray: 3 3; vector-effect: non-scaling-stroke; }
.handle-dot { fill: #fff; stroke: #1f5c46; stroke-width: 2; vector-effect: non-scaling-stroke; cursor: nwse-resize; }
.draft { fill: rgba(214, 238, 110, 0.35); stroke: #17321f; stroke-width: 2; stroke-dasharray: 6 4; vector-effect: non-scaling-stroke; }
.placing { cursor: crosshair; }
</style>
