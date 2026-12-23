<script setup lang="ts">
import { computed, ref } from 'vue'
import PlantIcon from './PlantIcon.vue'
import { setNum } from './campos.ts'
import { MEZCLAS, usoZona, type Mezcla } from './relleno.ts'
import { ZK, ZONAS_TRABAJO, ZONE_KINDS, altoZona, areaZona, coincide, conPlantas, esArbol, esContenedor, matsZona, num, type PlantDef, type ProjectData, type Settings, type Zone, type ZoneKind } from './shared.ts'

const props = defineProps<{ z: Zone; data: ProjectData; settings: Settings }>()
const emit = defineEmits<{
  llenar: [items: { def: PlantDef; peso: number }[]]
  /** Saca las plantas de una especie, o todas. */
  vaciar: [id?: string]
  forma: [redondo: boolean]
  medida: [w: number, h: number]
  borrar: []
  duplicar: []
  cerrar: []
}>()

const cat = computed(() => new Map(props.settings.plants.map((c) => [c.id, c])))
const uso = computed(() => usoZona(props.z, props.data, props.settings))
const lleno = computed(() => uso.value.total / Math.max(0.01, uso.value.area))
const base = computed(() => Math.max(uso.value.area, uso.value.total))
const huerto = computed(() => props.z.k === 'bancal' || props.z.k === 'macetero')

const q = ref('')
const encontradas = computed(() =>
  q.value.trim() ? props.settings.plants.filter((c) => !esArbol(c) && coincide(c, q.value)).slice(0, 8) : [],
)
// En un bancal se ofrecen primero las combinaciones de huerto; en un macizo, las ornamentales.
const mezclas = computed(() => [...MEZCLAS].sort((a, b) => (huerto.value ? +!!b.huerto - +!!a.huerto : +!!a.huerto - +!!b.huerto)))
const todas = ref(false)
const mezclasVistas = computed(() => (todas.value ? mezclas.value : mezclas.value.filter((m) => !!m.huerto === huerto.value)))
const items = (m: Mezcla) => m.plantas.flatMap(([id, peso]) => (cat.value.has(id) ? [{ def: cat.value.get(id)!, peso }] : []))
const mats = computed(() => matsZona(props.z).map(([m, n]) => ({ d: props.settings.mats[m], n })))
const MEDIDAS: Record<string, [number, number][]> = { bancal: [[1.2, 0.6], [2, 1], [2.4, 1.2], [3, 1]], macetero: [[0.3, 0.3], [0.4, 0.4], [0.6, 0.6], [1, 0.4]] }

function setTipo(e: Event) {
  const z = props.z
  z.k = (e.target as HTMLSelectElement).value as ZoneKind
  if (z.k !== 'macetero') delete z.redondo
  delete z.alto
}
</script>

<template>
  <div class="zp">
    <div class="zp-top">
      <h2>{{ ZK[z.k].n }}</h2>
      <p class="zp-m2">{{ num(areaZona(z), 2) }} m²</p>
    </div>

    <!-- Espacio: cuánto ocupan las plantas cuando crezcan. -->
    <template v-if="conPlantas(z.k)">
      <div class="zp-esp">
        <p class="zp-l"><b>Espacio</b><span :class="{ mal: lleno > 1.08 }">{{ lleno > 1.08 ? 'Muy apretado' : lleno > 0.92 ? 'Completo' : uso.total ? `Queda ${num(uso.area - uso.total, 1)} m²` : 'Vacío' }}</span></p>
        <div class="barra" role="img" :aria-label="`Ocupado: ${Math.round(lleno * 100)} %`">
          <i v-for="u in uso.usos" :key="u.def.id" :style="{ width: (u.m2 / base) * 100 + '%', background: u.def.col }" :title="`${u.def.n}: ${u.n}`" />
        </div>
        <ul v-if="uso.usos.length" class="usos">
          <li v-for="u in uso.usos" :key="u.def.id">
            <PlantIcon :def="u.def" :size="26" /><span>{{ u.def.n }}</span><em>× {{ u.n }}</em>
            <button class="x" :aria-label="`Sacar ${u.def.n}`" @click="emit('vaciar', u.def.id)">×</button>
          </li>
        </ul>
      </div>

      <div class="zp-llenar">
        <p class="zp-l"><b>{{ uso.usos.length ? 'Completar lo que queda' : 'Llenar' }}</b><button v-if="uso.usos.length" class="as-link small" @click="emit('vaciar')">Vaciar</button></p>
        <div class="mezclas">
          <button v-for="m in mezclasVistas" :key="m.id" class="mz" @click="emit('llenar', items(m))">
            <span class="mz-i"><PlantIcon v-for="it in items(m).slice(0, 4)" :key="it.def.id" :def="it.def" :size="30" /></span>
            <b>{{ m.n }}</b>
          </button>
        </div>
        <button v-if="!todas" class="as-link small" @click="todas = true">Ver más combinaciones</button>
        <input v-model="q" type="search" placeholder="O con una sola planta…" autocomplete="off" @change.stop />
        <button v-for="c in encontradas" :key="c.id" class="uno" @click="emit('llenar', [{ def: c, peso: 1 }])"><PlantIcon :def="c" :size="28" />{{ c.n }}</button>
      </div>
    </template>

    <p v-if="MEDIDAS[z.k]" class="zp-l"><b>Medidas</b></p>
    <div v-if="MEDIDAS[z.k]" class="chips">
      <button v-for="[a, b] in MEDIDAS[z.k]" :key="a + 'x' + b" class="mini" :class="{ on: z.w === a && z.h === b }" @click="emit('medida', a, b)">{{ num(a, 2) }} × {{ num(b, 2) }}</button>
    </div>
    <div class="tres" :class="{ dos: !esContenedor(z.k) }">
      <label class="field compact"><span class="label">Ancho (m)</span><input type="number" step="any" inputmode="decimal" :value="z.w" @change="setNum(z, 'w', $event, { min: 0.2 })" /></label>
      <label class="field compact"><span class="label">Largo (m)</span><input type="number" step="any" inputmode="decimal" :value="z.h" @change="setNum(z, 'h', $event, { min: 0.2 })" /></label>
      <label v-if="esContenedor(z.k)" class="field compact"><span class="label">Alto (cm)</span><input type="number" step="any" inputmode="decimal" :value="Math.round(altoZona(z) * 100)" @change="setNum(z, 'alto', $event, { min: 5, por: 100 })" /></label>
    </div>
    <div v-if="z.k === 'macetero'" class="chips">
      <button class="mini" :class="{ on: z.redondo }" @click="emit('forma', true)">Redondo</button>
      <button class="mini" :class="{ on: !z.redondo }" @click="emit('forma', false)">Rectangular</button>
    </div>
    <label class="field compact"><span class="label">Tipo de zona</span>
      <select :value="z.k" @change="setTipo"><option v-for="k in ZONE_KINDS" :key="k" :value="k">{{ ZK[k].n }}</option></select>
    </label>
    <label v-if="ZONAS_TRABAJO.includes(z.k)" class="switch"><input v-model="z.listo" type="checkbox" /><span class="switch-track" /><span class="label">Ya está hecho: no sumarlo al presupuesto</span></label>

    <template v-if="mats.length">
      <p class="zp-l"><b>Materiales</b><span>van solos al presupuesto</span></p>
      <dl class="kv">
        <template v-for="{ d, n } in mats" :key="d.n">
          <dt>{{ d.n }}</dt>
          <dd>{{ num(n, 2) }} {{ d.u }}<small v-if="d.pack">{{ Math.ceil(+(n / d.packSize).toFixed(3)) }} × {{ d.pack }}</small></dd>
        </template>
      </dl>
    </template>
    <p v-else-if="z.k === 'sombra'" class="muted small">Marca dónde da sombra. Te aviso si una planta de sol queda aquí, o una de sombra queda fuera.</p>

    <div class="acc">
      <button class="btn small" @click="emit('duplicar')">Duplicar</button>
      <button class="btn small danger" @click="emit('borrar')">Borrar</button>
      <button class="btn small ghost" @click="emit('cerrar')">Cerrar</button>
    </div>
  </div>
</template>

<style scoped>
.zp { display: grid; gap: 0.625rem; }
.zp-top { display: flex; align-items: baseline; justify-content: space-between; gap: 0.5rem; }
.zp h2 { margin: 0; font-size: 1.3rem; line-height: 1.1; }
.zp p { margin: 0; }
.zp-m2 { font-size: 1.15rem; font-weight: 700; font-variant-numeric: tabular-nums; white-space: nowrap; }
.zp-l { display: flex; justify-content: space-between; align-items: baseline; gap: 0.5rem; font-size: 0.85rem; color: var(--muted); }
.zp-l b { color: var(--ink); }
.zp-l .mal { color: var(--danger); font-weight: 600; }
.zp-esp { display: grid; gap: 0.375rem; }
.barra { display: flex; height: 18px; overflow: hidden; border-radius: 6px; background: repeating-linear-gradient(45deg, #e9dcc3 0 5px, #dfd0b2 5px 10px); box-shadow: inset 0 0 0 1px rgb(60 35 15 / 0.25); }
.barra i { min-width: 3px; box-shadow: inset -1px 0 rgb(255 255 255 / 0.75), inset 0 7px rgb(255 255 255 / 0.16); transition: width 0.25s; }
.usos { display: grid; margin: 0; padding: 0; list-style: none; font-size: 0.9rem; }
.usos li { display: grid; grid-template-columns: 26px minmax(0, 1fr) auto 28px; align-items: center; gap: 0.5rem; min-height: 32px; }
.usos em { font-style: normal; color: var(--muted); font-variant-numeric: tabular-nums; }
.x { width: 28px; height: 28px; border: 0; border-radius: 6px; background: transparent; color: var(--muted); font-size: 1.1rem; cursor: pointer; }
.x:hover { background: var(--bg); color: var(--danger); }
.zp-llenar { display: grid; gap: 0.5rem; padding: 0.75rem; border-radius: 10px; background: var(--accent-soft); }
.zp-llenar .as-link { justify-self: start; }
.mezclas { display: grid; grid-template-columns: 1fr 1fr; gap: 0.375rem; }
.mz { display: grid; gap: 0.25rem; padding: 0.5rem; border: 1px solid transparent; border-radius: 9px; background: var(--surface); color: var(--ink); font: inherit; text-align: left; cursor: pointer; }
.mz:hover { border-color: var(--accent); }
.mz b { font-size: 0.82rem; font-weight: 600; line-height: 1.2; }
.mz-i { display: flex; }
.mz-i > * + * { margin-left: -9px !important; }
.uno { display: flex; align-items: center; gap: 0.5rem; min-height: 38px; padding: 0.25rem 0.5rem; border: 0; border-radius: 8px; background: var(--surface); color: var(--ink); font: inherit; font-size: 0.9rem; text-align: left; cursor: pointer; }
.uno:hover { box-shadow: inset 0 0 0 1px var(--accent); }
.chips { display: flex; flex-wrap: wrap; gap: 0.25rem; }
.mini { min-height: 32px; padding: 0 0.625rem; border: 1px solid var(--line-strong); border-radius: 999px; background: var(--surface); color: var(--ink); font: inherit; font-size: 0.82rem; cursor: pointer; }
.mini.on { background: var(--accent); border-color: var(--accent); color: var(--accent-ink); }
.tres { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 0.5rem; }
.tres.dos { grid-template-columns: 1fr 1fr; }
.kv { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 0.25rem 0.75rem; margin: 0; font-size: 0.9rem; }
.kv dt { color: var(--muted); }
.kv dd { margin: 0; text-align: right; font-variant-numeric: tabular-nums; }
.kv small { display: block; color: var(--muted); }
.acc { display: flex; flex-wrap: wrap; gap: 0.375rem; margin-top: 0.25rem; }
</style>
