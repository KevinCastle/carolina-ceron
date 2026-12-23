<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  ESTACIONES, ETAPA, MES3, MESES, TEMPORADA, enFlor, especies, estacionDe, estadoDe, etapasDe, fechaDe, mesDe, posDe, posHoy,
  proximas, rangoTexto, sucesores, tramos, type Tarea,
} from './calendario.ts'
import PlanCanvas, { type Sel } from './PlanCanvas.vue'
import PlantIcon from './PlantIcon.vue'
import PlantaFicha from './PlantaFicha.vue'
import { CLIMAS, esHuerto, type ClimaKey, type PlantDef, type ProjectData, type Settings } from './shared.ts'
import { VARIANTES, sprite } from './sprites.ts'

const props = defineProps<{ data: ProjectData; settings: Settings; tocar?: boolean }>()
const emit = defineEmits<{ clima: [k: ClimaKey] }>()

const hoy = posHoy()
const pos = ref(hoy)
const mes = computed(() => Math.floor(mesDe(Math.min(pos.value, 11.99))))
const estacion = computed(() => ESTACIONES[estacionDe(mes.value)])
/** El plano avanza a saltos chicos: se ve continuo y no se redibuja de más. */
const posPlano = computed(() => Math.min(11.98, Math.round(pos.value * 16) / 16))
const lista = computed(() => especies(props.data, props.settings))
// El huerto arriba, y en cada grupo según cuándo empieza su temporada.
const filas = computed(() => {
  const ini = (c: PlantDef) => { const r = c.cal?.alm ?? c.cal?.sie ?? c.cal?.tra ?? c.cal?.flo; return r ? posDe(r[0]) : 99 }
  return [...lista.value].sort((a, b) => +esHuerto(b) - +esHuerto(a) || ini(a) - ini(b)).map((c) => ({ c, et: etapasDe(c) }))
})
const etapasUsadas = computed(() => (Object.keys(ETAPA) as (keyof typeof ETAPA)[]).filter((e) => filas.value.some((f) => f.et.includes(e))))

// --- Ver el año ----------------------------------------------------------------

const DURA = 16000
const andando = ref(false)
let raf = 0
let antes = 0
function paso(t: number) {
  if (!andando.value) return
  pos.value = Math.min(12, pos.value + ((t - antes) / DURA) * 12)
  antes = t
  if (pos.value >= 12) return parar()
  raf = requestAnimationFrame(paso)
}
function parar() {
  andando.value = false
  cancelAnimationFrame(raf)
}
function tocar() {
  if (andando.value) return parar()
  if (pos.value > 11.5) pos.value = 0
  andando.value = true
  antes = performance.now()
  raf = requestAnimationFrame(paso)
}
function verDesdeJulio() {
  pos.value = 0
  andando.value = false
  tocar()
}
onMounted(() => {
  // Se preparan de antemano los dibujos de todo el año, para que no parpadeen al avanzar.
  for (const c of lista.value) {
    const vistos = new Set<string>()
    for (let p = 0; p < 12; p += 0.25) {
      const e = estadoDe(c, mesDe(p)), k = JSON.stringify(e.vista)
      if (!e.t || vistos.has(k)) continue
      vistos.add(k)
      for (let v = 0; v < VARIANTES; v++) sprite(c, v, e.vista)
    }
  }
  if (props.tocar) verDesdeJulio()
})
onBeforeUnmount(parar)

// --- La línea de tiempo --------------------------------------------------------

const pista = ref<HTMLElement | null>(null)
const marco = ref<HTMLElement | null>(null)
/** En pantallas angostas la línea de tiempo se desplaza para que el momento actual quede a la vista. */
function centrar() {
  const m = marco.value, p = pista.value
  if (m && p && !arrastra && m.scrollWidth > m.clientWidth) m.scrollLeft = (pos.value / 12) * p.clientWidth - (m.clientWidth - p.offsetLeft) / 2
}
watch(posPlano, centrar)
onMounted(centrar)
let arrastra = false
function mover(e: PointerEvent) {
  const r = pista.value!.getBoundingClientRect()
  pos.value = Math.min(12, Math.max(0, ((e.clientX - r.left) / r.width) * 12))
}
function baja(e: PointerEvent) {
  parar()
  arrastra = true
  ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  mover(e)
}
function sube() {
  arrastra = false
}
function tecla(e: KeyboardEvent) {
  const d = { ArrowRight: 0.5, ArrowUp: 0.5, ArrowLeft: -0.5, ArrowDown: -0.5 }[e.key]
  if (!d) return
  e.preventDefault()
  parar()
  pos.value = Math.min(12, Math.max(0, pos.value + d))
}

// --- Qué hacer -----------------------------------------------------------------

const esHoy = computed(() => Math.abs(pos.value - hoy) < 0.02)
const agenda = computed(() => proximas(props.data, props.settings, mes.value, 2))
const flores = computed(() => enFlor(props.data, props.settings, mes.value))
const nombres = (ps: PlantDef[]) => ps.map((c) => c.n).join(', ')
const col = (t: Tarea) => (t.e === 'zona' ? '#7a8b7e' : ETAPA[t.e].col)
/** Hortalizas que terminan pronto y qué poner después. */
const relevos = computed(() =>
  lista.value.flatMap((c) => {
    const x = sucesores(c, props.settings)
    if (!x) return []
    const falta = (x.mes - mes.value + 12) % 12
    return falta <= 2 ? [{ c, ...x }] : []
  }).slice(0, 4),
)
const clima = computed(() => CLIMAS[props.data.clima ?? 'urbano'])
const helada = computed(() => { const [m, d] = clima.value.helada; return { pos: posDe(m) + d / 30, t: `${d} de ${MESES[m - 1]}` } })

const sel = ref<Sel>(null)
const elegida = computed(() => {
  if (sel.value?.t !== 'p') return null
  const p = props.data.plants.find((x) => x.id === sel.value!.id)
  return lista.value.find((c) => c.id === p?.c) ?? null
})
watch(() => props.data.plants.length, () => (sel.value = null))
</script>

<template>
  <section class="an">
    <div class="an-izq">
      <div class="an-plano card">
        <div class="an-ctl">
          <button class="btn primary" :aria-pressed="andando" @click="tocar">
            <svg viewBox="0 0 20 20" width="15" height="15" aria-hidden="true"><path v-if="andando" d="M4 3h4v14H4zM12 3h4v14h-4z" fill="currentColor" /><path v-else d="M5 2.5v15l12-7.5z" fill="currentColor" /></svg>
            {{ andando ? 'Pausar' : 'Ver el año' }}
          </button>
          <p class="an-fecha" aria-live="off"><b>{{ fechaDe(pos) }}</b><span>{{ estacion }}</span></p>
          <button class="btn small" :disabled="esHoy" @click="parar(), (pos = hoy)">Hoy</button>
        </div>
        <div class="an-lienzo">
          <PlanCanvas :data="data" :settings="settings" :pos="posPlano" :sel="sel" fijo @select="sel = $event" />
          <ul class="an-ley">
            <li><i style="background: #cf5230" />Para cosechar</li>
            <li><i style="background: #c2569b" />En flor</li>
            <li><i class="v" />Espacio libre</li>
          </ul>
        </div>
      </div>

      <div v-if="filas.length" class="an-tabla card">
        <div class="an-cab">
          <span class="an-leg"><template v-for="e in etapasUsadas" :key="e"><i :style="{ background: ETAPA[e].col }" />{{ ETAPA[e].corto }}</template></span>
        </div>
        <div ref="marco" class="an-esc">
          <div class="an-grid">
            <div class="an-nom an-h" />
            <div
              ref="pista"
              class="an-meses"
              role="slider"
              tabindex="0"
              aria-label="Momento del año"
              aria-valuemin="0"
              aria-valuemax="12"
              :aria-valuenow="Math.round(pos * 10) / 10"
              :aria-valuetext="fechaDe(pos)"
              @pointerdown="baja"
              @pointermove="arrastra && mover($event)"
              @pointerup="sube"
              @pointercancel="sube"
              @keydown="tecla"
            >
              <span v-for="m in TEMPORADA" :key="m" :class="['es' + estacionDe(m), { on: m === mes }]">{{ MES3[m - 1] }}</span>
            </div>
            <template v-for="{ c, et } in filas" :key="c.id">
              <div class="an-nom"><PlantIcon :def="c" :size="24" /><span>{{ c.n }}</span></div>
              <div class="an-fila" :style="{ '--n': Math.max(1, et.length) }">
                <template v-for="(e, i) in et" :key="e">
                  <b
                    v-for="(t, k) in tramos(c.cal![e]!)"
                    :key="k"
                    :title="`${ETAPA[e].n}: ${rangoTexto(c.cal![e]!)}`"
                    :style="{ left: (t[0] / 12) * 100 + '%', width: ((t[1] - t[0]) / 12) * 100 + '%', top: 4 + i * 8 + 'px', background: ETAPA[e].col }"
                  />
                </template>
              </div>
            </template>
            <!-- Encima de todas las filas: el momento que se mira, hoy y la última helada. -->
            <div class="an-sobre">
              <i class="an-hel" :style="{ left: (helada.pos / 12) * 100 + '%' }" :title="`Última helada promedio: ${helada.t}`" />
              <i class="an-hoy" :style="{ left: (hoy / 12) * 100 + '%' }"><em>hoy</em></i>
              <i class="an-pos" :style="{ left: (pos / 12) * 100 + '%' }" />
            </div>
          </div>
        </div>
      </div>
    </div>

    <aside class="an-lado">
      <div v-if="elegida" class="card an-c">
        <PlantaFicha :def="elegida" />
        <button class="btn small ghost" style="justify-self: start" @click="sel = null">Cerrar</button>
      </div>
      <div class="card an-c">
        <h2>{{ esHoy ? 'Qué hacer ahora' : `Qué hacer en ${MESES[mes - 1]}` }}</h2>
        <p v-if="!lista.length" class="muted small">Agrega plantas al plano y aquí aparece qué toca hacer cada mes.</p>
        <template v-for="(a, i) in agenda" :key="a.mes">
          <p v-if="a.mes !== mes" class="an-luego">{{ i === 0 ? 'Este mes nada. ' : '' }}Después, en {{ MESES[a.mes - 1] }}</p>
          <ul class="an-tar">
            <li v-for="t in a.tareas" :key="t.t" :style="{ '--c': col(t) }">
              <b>{{ t.t }}</b>
              <span v-if="t.plantas.length">{{ nombres(t.plantas) }}</span>
            </li>
          </ul>
        </template>
      </div>
      <div v-if="flores.length" class="card an-c">
        <h2>En flor en {{ MESES[mes - 1] }}</h2>
        <p class="an-flor"><span v-for="c in flores" :key="c.id"><PlantIcon :def="c" :size="34" />{{ c.n }}</span></p>
      </div>
      <div v-if="relevos.length" class="card an-c">
        <h2>Cuando se libere el espacio</h2>
        <ul class="an-rel">
          <li v-for="r in relevos" :key="r.c.id">
            <p><b>{{ r.c.n }}</b> termina en {{ MESES[(r.mes + 10) % 12] }}. Después puede ir:</p>
            <p class="an-flor"><span v-for="c in r.plantas" :key="c.id"><PlantIcon :def="c" :size="28" />{{ c.n }}</span></p>
          </li>
        </ul>
        <p class="muted small">Son de otra familia, para no agotar la tierra ni repetir plagas.</p>
      </div>
      <div class="card an-c">
        <h2>Heladas</h2>
        <label class="field compact"><span class="label">Dónde está el jardín</span>
          <select :value="data.clima ?? 'urbano'" @change="emit('clima', ($event.target as HTMLSelectElement).value as ClimaKey)"><option v-for="(c, k) in CLIMAS" :key="k" :value="k">{{ c.n }}</option></select>
        </label>
        <p class="small">Última helada promedio: <b>{{ helada.t }}</b>. Algunos años cae más tarde, así que conviene esperar unas semanas para sacar tomates y albahacas.</p>
        <p class="muted small">Dirección Meteorológica de Chile, {{ clima.est }}.</p>
      </div>
    </aside>
  </section>
</template>

<style scoped>
.an { display: grid; grid-template-columns: minmax(0, 1fr) 310px; gap: 0.75rem; align-items: start; }
.an-izq, .an-lado { display: grid; grid-template-columns: minmax(0, 1fr); gap: 0.75rem; min-width: 0; }
.an-plano { overflow: hidden; }
.an-ctl { display: flex; align-items: center; gap: 1rem; padding: 0.625rem; border-bottom: 1px solid var(--line); }
.an-ctl .btn.primary { display: inline-flex; align-items: center; gap: 0.5rem; }
.an-fecha { display: flex; align-items: baseline; gap: 0.625rem; margin: 0 auto 0 0; }
.an-fecha b { font-size: 1.35rem; font-weight: 700; font-variant-numeric: tabular-nums; letter-spacing: -0.01em; }
.an-fecha span { color: var(--muted); }
.an-lienzo { position: relative; height: clamp(320px, 56vh, 660px); background: #f7f8f1; }
.an-ley { position: absolute; right: 0.625rem; bottom: 0.625rem; display: flex; gap: 0.75rem; margin: 0; padding: 0.375rem 0.75rem; border-radius: 999px; background: rgb(255 255 255 / 0.88); list-style: none; font-size: 0.78rem; }
.an-ley li { display: flex; align-items: center; gap: 0.375rem; }
.an-ley i { width: 11px; height: 11px; border-radius: 50%; }
.an-ley .v { border: 1.5px dashed #a08f68; }

.an-tabla { padding: 0.75rem 0.875rem 0.875rem; }
.an-esc { overflow-x: auto; padding-top: 0.5rem; }
.an-cab { margin-bottom: 0.5rem; }
.an-leg { display: flex; flex-wrap: wrap; align-items: center; font-size: 0.78rem; color: var(--muted); }
.an-leg i { width: 14px; height: 8px; margin: 0 0.375rem 0 0.875rem; border-radius: 3px; }
.an-leg i:first-child { margin-left: 0; }
.an-grid { position: relative; display: grid; grid-template-columns: 9.5rem minmax(0, 1fr); min-width: calc(9.5rem + 420px); }
.an-nom { position: sticky; left: 0; z-index: 3; display: flex; align-items: center; gap: 0.5rem; min-width: 0; padding-right: 0.5rem; background: var(--surface); border-top: 1px solid var(--line); font-size: 0.875rem; }
.an-nom span:last-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.an-h { border: 0; }
.an-meses { display: grid; grid-template-columns: repeat(12, 1fr); gap: 1px; height: 30px; cursor: ew-resize; touch-action: none; user-select: none; -webkit-user-select: none; }
.an-meses span { display: grid; place-items: center; font-size: 0.78rem; font-weight: 550; color: #33443a; }
.an-meses span:first-child { border-radius: 7px 0 0 0; }
.an-meses span:last-child { border-radius: 0 7px 0 0; }
.es0 { background: #fbe6b1; }
.es1 { background: #f3d2b3; }
.es2 { background: #d5e2ee; }
.es3 { background: #dcecc0; }
.an-meses span.on { box-shadow: inset 0 -3px #17321f; }
.an-fila { position: relative; height: calc(var(--n) * 8px + 8px); min-height: 32px; border-top: 1px solid var(--line); background: repeating-linear-gradient(90deg, transparent 0 calc(100% / 12 - 1px), rgb(23 50 31 / 0.07) calc(100% / 12 - 1px) calc(100% / 12)); }
.an-fila b { position: absolute; height: 7px; border-radius: 3px; }
.an-sobre { position: absolute; top: 0; bottom: 0; left: 9.5rem; right: 0; pointer-events: none; z-index: 2; }
.an-sobre i { position: absolute; top: 30px; bottom: 0; width: 0; }
.an-hel { border-left: 1.5px dashed #5b86b8; }
.an-hoy { border-left: 1.5px dotted #17321f; }
.an-hoy em { position: absolute; bottom: 0; left: 3px; font-size: 0.68rem; font-style: normal; color: var(--muted); background: var(--surface); padding: 0 2px; }
.an-pos { top: 0 !important; border-left: 2.5px solid #17321f; margin-left: -1px; }
.an-pos::before { content: ''; position: absolute; top: -3px; left: -9px; width: 15px; height: 15px; border-radius: 50%; background: #d6ee6e; border: 2.5px solid #17321f; box-sizing: border-box; }

.an-c { display: grid; gap: 0.625rem; padding: 1rem; }
.an-c h2 { margin: 0; font-size: 1.1rem; }
.an-c p { margin: 0; }
.an-tar { display: grid; gap: 0.5rem; margin: 0; padding: 0; list-style: none; }
.an-tar li { padding-left: 0.75rem; border-left: 4px solid var(--c); border-radius: 2px; font-size: 0.9rem; line-height: 1.35; }
.an-tar b { display: block; }
.an-tar span { color: var(--muted); }
.an-luego { margin-top: 0.375rem !important; font-size: 0.85rem; color: var(--muted); }
.an-flor { display: flex; flex-wrap: wrap; gap: 0.375rem 0.75rem; font-size: 0.875rem; }
.an-flor span { display: inline-flex; align-items: center; gap: 0.25rem; }
.an-rel { display: grid; gap: 0.75rem; margin: 0; padding: 0; list-style: none; font-size: 0.9rem; }
.an-rel li { display: grid; gap: 0.25rem; }
@media (max-width: 1100px) {
  .an { grid-template-columns: minmax(0, 1fr); }
}
@media (max-width: 600px) {
  .an-grid { grid-template-columns: 7rem minmax(0, 1fr); min-width: calc(7rem + 400px); }
  .an-sobre { left: 7rem; }
  .an-fecha { flex-direction: column; gap: 0; }
  .an-fecha b { font-size: 1rem; white-space: nowrap; }
  .an-ley { left: 0.5rem; right: 0.5rem; justify-content: center; }
  .an-lienzo { height: 330px; }
  .an-ctl { gap: 0.5rem; }
  .an-ctl .btn { padding: 0 0.75rem; }
}
</style>
