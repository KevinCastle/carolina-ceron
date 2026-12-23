<script setup lang="ts">
import { computed } from 'vue'
import BarrasAno from './BarrasAno.vue'
import PlanCanvas from './PlanCanvas.vue'
import PlantIcon from './PlantIcon.vue'
import { ESTACIONES, ETAPA, MESES, cuidados, enFlor, especies, tareasDe, type Tarea } from './calendario.ts'
import { LUZ, RIEGO, esHuerto, proporcionPlano, speciesCodes, type PlantDef, type ProjectData, type Riego, type Settings } from './shared.ts'

const props = defineProps<{ data: ProjectData; settings: Settings; siteName: string }>()
const emit = defineEmits<{ cui: [c: PlantDef, texto: string]; riego: [r: Riego, estacion: number, texto: string] }>()

const fecha = new Date().toLocaleDateString('es-CL', { month: 'long', year: 'numeric' })
const lista = computed(() => especies(props.data, props.settings))
const codes = computed(() => speciesCodes(props.data))
const niveles = computed(() =>
  (['alto', 'medio', 'bajo'] as Riego[]).map((r) => ({ r, plantas: lista.value.filter((c) => c.riego === r) })).filter((n) => n.plantas.length),
)
/** Doce meses desde el actual: la pauta empieza cuando el cliente la recibe. */
const meses = computed(() => {
  const m0 = new Date().getMonth()
  return Array.from({ length: 12 }, (_, i) => ((m0 + i) % 12) + 1).map((m) => ({ m, tareas: tareasDe(props.data, props.settings, m), flor: enFlor(props.data, props.settings, m) }))
})
const grupos = computed(() =>
  [{ t: 'Huerto', ps: lista.value.filter(esHuerto) }, { t: 'Jardín', ps: lista.value.filter((c) => !esHuerto(c)) }].filter((g) => g.ps.length),
)
const col = (t: Tarea) => (t.e === 'zona' ? '#7a8b7e' : ETAPA[t.e].col)
const nombres = (ps: PlantDef[]) => ps.map((c) => c.n).join(', ')
const ordenEst = [0, 1, 2, 3]
const texto = (e: Event) => (e.target as HTMLElement).innerText.replace(/\n{2,}/g, '\n').trim()
function editaCui(c: PlantDef, e: Event) {
  const t = texto(e)
  if (t !== cuidados(c).join('\n')) emit('cui', c, t)
}
function editaRiego(r: Riego, i: number, e: Event) {
  const t = texto(e)
  if (t && t !== props.settings.riego[r][i]) emit('riego', r, i, t)
}
</script>

<template>
  <article class="pd">
    <header class="pd-head">
      <div>
        <p class="pd-brand">{{ siteName }}</p>
        <h1>Cómo cuidar tu jardín</h1>
      </div>
      <p class="pd-who"><b>{{ data.cliente || 'Cliente' }}</b><br /><template v-if="data.dir">{{ data.dir }}<br /></template>{{ fecha }}</p>
    </header>
    <p v-if="data.nota?.trim()" class="pd-nota">{{ data.nota }}</p>

    <template v-if="lista.length">
      <div class="pd-plan" :style="{ aspectRatio: proporcionPlano(data) }"><PlanCanvas :data="data" :settings="settings" readonly /></div>

      <h2>Riego</h2>
      <div class="pd-tw">
        <table>
          <thead><tr><th>Plantas</th><th v-for="i in ordenEst" :key="i">{{ ESTACIONES[i] }}</th></tr></thead>
          <tbody>
            <tr v-for="n in niveles" :key="n.r">
              <td><b>{{ RIEGO[n.r] }}</b><small>{{ nombres(n.plantas) }}</small></td>
              <td v-for="i in ordenEst" :key="i"><span class="ed" contenteditable="plaintext-only" spellcheck="false" :aria-label="`Riego ${n.r} en ${ESTACIONES[i]}`" @blur="editaRiego(n.r, i, $event)">{{ settings.riego[n.r][i] }}</span></td>
            </tr>
          </tbody>
        </table>
      </div>
      <p class="pd-sub">Riega temprano en la mañana o al atardecer, a la base de la planta. Los primeros dos meses, mientras echan raíces, todas necesitan un poco más.</p>

      <h2>Mes a mes</h2>
      <div class="pd-meses">
        <section v-for="x in meses" :key="x.m">
          <h3>{{ MESES[x.m - 1] }}</h3>
          <ul v-if="x.tareas.length">
            <li v-for="t in x.tareas" :key="t.t" :style="{ '--c': col(t) }"><b>{{ t.t }}</b><template v-if="t.plantas.length">: {{ nombres(t.plantas) }}</template></li>
          </ul>
          <p v-else>Solo regar y mirar que todo esté bien.</p>
          <p v-if="x.flor.length" class="pd-flor">En flor: {{ nombres(x.flor) }}</p>
        </section>
      </div>

      <template v-for="g in grupos" :key="g.t">
        <h2>{{ grupos.length > 1 ? g.t : 'Tus plantas' }}</h2>
        <div class="pd-fichas">
          <section v-for="c in g.ps" :key="c.id">
            <PlantIcon :def="c" :size="74" ya />
            <div>
              <h3><span class="code">{{ codes.get(c.id) }}</span>{{ c.n }}</h3>
              <p class="pd-sci"><i>{{ c.sci }}</i><template v-if="c.sci"> · </template>{{ LUZ[c.luz] }} · {{ RIEGO[c.riego].toLowerCase() }}</p>
              <BarrasAno :def="c" :hoy="false" />
              <p class="ed cui" contenteditable="plaintext-only" spellcheck="false" :aria-label="`Cuidados de ${c.n}`" @blur="editaCui(c, $event)">{{ cuidados(c).join('\n') }}</p>
            </div>
          </section>
        </div>
      </template>
    </template>
    <p v-else class="pd-sub">Agrega plantas al plano y la pauta se arma sola.</p>
    <p class="pd-pie">¿Dudas con alguna planta? Mándame una foto y la vemos.<br />{{ siteName }} · carolinaceron.cl</p>
  </article>
</template>

<style scoped>
.pd { padding: clamp(1.25rem, 4vw, 3rem); border: 1px solid var(--line); border-radius: 6px; background: #fff; color: #1d2a20; box-shadow: var(--shadow); }
.pd-head { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 1rem; margin-bottom: 1.25rem; padding-bottom: 1.125rem; border-bottom: 1px solid #d5dccb; }
.pd-brand { margin: 0 0 0.5rem; color: #2e6b3f; font-weight: 600; }
.pd h1 { margin: 0; font-size: clamp(1.75rem, 4vw, 2.5rem); line-height: 1.05; letter-spacing: -0.02em; color: #17321f; }
.pd-who { margin: 0; text-align: right; font-size: 0.95rem; color: #4c5a4e; }
.pd-who b { color: #17321f; }
.pd-nota { max-width: 62ch; margin: 0 0 1.25rem; font-size: 1.05rem; line-height: 1.5; white-space: pre-line; }
.pd-plan { max-height: 640px; margin: 0 auto; border-radius: 8px; background: #f7f8f1; }
.pd h2 { margin: 2rem 0 0.625rem; font-size: 1.4rem; color: #17321f; }
.pd-sub { max-width: 68ch; margin: 0.625rem 0 0; font-size: 0.9rem; color: #4c5a4e; }
.pd-tw { overflow-x: auto; }
table { width: 100%; min-width: 560px; border-collapse: collapse; font-size: 0.9rem; }
th { padding: 0.4rem 0.625rem; border-bottom: 1px solid #d5dccb; text-align: left; font-size: 0.8rem; font-weight: 500; color: #4c5a4e; }
th::first-letter { text-transform: uppercase; }
td { width: 17%; padding: 0.625rem; border-bottom: 1px solid #eef1e7; vertical-align: top; line-height: 1.35; }
td:first-child { width: 32%; padding-left: 0; }
td small { display: block; color: #66706b; font-size: 0.8rem; }
.pd-meses { columns: 3 220px; column-gap: 1.5rem; }
.pd-meses section { break-inside: avoid; padding: 0.625rem 0 0.875rem; border-top: 1px solid #d5dccb; }
.pd h3 { margin: 0 0 0.375rem; font-size: 1.05rem; color: #17321f; }
.pd-meses h3::first-letter { text-transform: uppercase; }
.pd-meses ul { display: grid; gap: 0.3rem; margin: 0; padding: 0; list-style: none; font-size: 0.86rem; line-height: 1.35; }
.pd-meses li { position: relative; padding-left: 0.9rem; }
.pd-meses li::before { content: ''; position: absolute; left: 0; top: 0.36em; width: 8px; height: 8px; border-radius: 50%; background: var(--c); -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.pd-meses p { margin: 0; font-size: 0.86rem; color: #66706b; }
.pd-flor { margin-top: 0.375rem !important; color: #a03e7e !important; }
.pd-fichas { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 320px), 1fr)); gap: 0 1.75rem; }
.pd-fichas section { display: grid; grid-template-columns: 74px minmax(0, 1fr); gap: 0.875rem; break-inside: avoid; padding: 0.875rem 0; border-top: 1px solid #e3e8da; }
.pd-sci { margin: 0 0 0.5rem; font-size: 0.8rem; color: #66706b; }
.code { display: inline-grid; place-items: center; min-width: 20px; height: 20px; margin-right: 0.375rem; padding: 0 4px; border: 1.5px solid #17321f; border-radius: 999px; font-size: 0.72rem; font-weight: 700; vertical-align: 2px; }
.cui { margin: 0.5rem 0 0; font-size: 0.875rem; line-height: 1.45; white-space: pre-line; }
.ed { border-radius: 4px; outline: 0; }
.ed:hover { box-shadow: 0 0 0 4px #f6f3e6; background: #f6f3e6; }
.ed:focus { box-shadow: 0 0 0 4px #fff, 0 0 0 6px var(--accent); }
.pd-pie { margin: 2rem 0 0; padding-top: 1rem; border-top: 1px solid #d5dccb; font-size: 0.9rem; color: #4c5a4e; }
@media screen and (max-width: 1400px) { .pd-who { text-align: left; } }
@media print {
  .pd { padding: 0; border: 0; box-shadow: none; }
  .pd-plan { max-height: 115mm; }
  .pd-meses { columns: 3; }
  .pd-fichas { grid-template-columns: 1fr 1fr; }
  .pd h2 { break-after: avoid; }
  tr { break-inside: avoid; }
}
</style>
