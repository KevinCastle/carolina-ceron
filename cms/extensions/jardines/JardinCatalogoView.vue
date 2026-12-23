<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import PlantIcon from './PlantIcon.vue'
import PlantaEditor from './PlantaEditor.vue'
import { setNum as leeNum } from './campos.ts'
import { GRUPOS, LUZ, RIEGO, ZK, ZONAS_TRABAJO, coincide, money, num, uid, type MatKey, type PlantDef, type Riego } from './shared.ts'
import { ESTACIONES } from './calendario.ts'
import { garden, loadSettings, saveSettingsSoon } from './settings.ts'

const loading = ref(true)
onMounted(async () => {
  await loadSettings(true)
  loading.value = false
})

const s = () => garden.settings
const changed = () => saveSettingsSoon()
function setNum(...a: Parameters<typeof leeNum>) {
  if (leeNum(...a)) changed()
}

const tab = ref<'plantas' | 'tarifas'>('plantas')
const q = ref('')
const grupo = ref('todas')
const abierta = ref<string | null>(null)
const plantas = computed(() => garden.settings.plants)
const porRevisar = computed(() => plantas.value.filter((p) => p.rev).length)
const grupos = computed(() => [
  { id: 'todas', n: 'Todas', c: plantas.value.length },
  ...GRUPOS.map((g) => ({ id: g.id, n: g.n, c: plantas.value.filter(g.de).length })),
  { id: 'rev', n: 'Por revisar', c: porRevisar.value },
])
const vistas = computed(() => {
  const g = GRUPOS.find((x) => x.id === grupo.value)
  // La que se está editando no desaparece de la lista al marcarla como revisada.
  return plantas.value.filter((p) => (grupo.value !== 'rev' || p.rev || p.id === abierta.value) && (!g || g.de(p)) && coincide(p, q.value))
})
const editando = computed(() => plantas.value.find((p) => p.id === abierta.value) ?? null)

function addPlant() {
  const p: PlantDef = { id: uid(), n: 'Nueva planta', sci: '', d: 0.6, luz: 'sol', riego: 'medio', tipo: 'arbusto', min: 15, fmt: 'Bolsa 3 L', precio: null, col: '#5e8a68' }
  s().plants.unshift(p)
  q.value = ''
  grupo.value = 'todas'
  abierta.value = p.id
  changed()
}
function removePlant(p: PlantDef) {
  if (!confirm(`¿Quitar ${p.n} del catálogo? Si está en algún plano, ahí dejará de aparecer.`)) return
  abierta.value = null
  s().plants = s().plants.filter((x) => x.id !== p.id)
  changed()
}
/** Pasa a la planta de al lado, para revisar varias seguidas. */
function mover(d: 1 | -1) {
  const l = vistas.value, i = l.findIndex((p) => p.id === abierta.value)
  abierta.value = l[(i + d + l.length) % l.length]?.id ?? null
}
const matKeys = () => Object.keys(s().mats) as MatKey[]
const niveles: Riego[] = ['alto', 'medio', 'bajo']
const incluye = (k: (typeof ZONAS_TRABAJO)[number]) =>
  k === 'bancal' ? 'armar el cajón y llenarlo' : k === 'macetero' ? 'ubicar y llenar, por unidad' : ZK[k].mats.map(([m, f]) => s().mats[m].n.toLowerCase() + (s().mats[m].u === 'm³' ? ` ${Math.round(f * 100)} cm` : '')).join(', ')
</script>

<template>
  <div class="page cat">
    <RouterLink to="/jardines" class="back">← Jardines</RouterLink>
    <header class="page-head">
      <div>
        <h1>Catálogo y tarifas</h1>
        <p class="muted">De aquí salen el plano, el presupuesto y la pauta de cuidado. Los cambios se guardan solos.</p>
      </div>
      <span class="muted small saving">{{ garden.saving ? 'Guardando…' : '' }}</span>
    </header>

    <div v-if="loading" class="loading">Cargando…</div>
    <template v-else>
      <div class="tabs" role="tablist">
        <button role="tab" :aria-selected="tab === 'plantas'" :class="{ on: tab === 'plantas' }" @click="tab = 'plantas'">Plantas</button>
        <button role="tab" :aria-selected="tab === 'tarifas'" :class="{ on: tab === 'tarifas' }" @click="tab = 'tarifas'">Tarifas, materiales y riego</button>
      </div>

      <template v-if="tab === 'plantas'">
        <div class="busca">
          <input v-model="q" type="search" placeholder="Buscar por nombre" autocomplete="off" />
          <button class="btn primary" @click="addPlant">+ Agregar planta</button>
        </div>
        <div class="filtros">
          <template v-for="g in grupos" :key="g.id"><button v-if="g.c || g.id === grupo" class="chip" :class="{ on: grupo === g.id, rev: g.id === 'rev' }" @click="grupo = g.id">{{ g.n }} <small>{{ g.c }}</small></button></template>
        </div>
        <p v-if="grupo === 'rev'" class="aviso">Estas plantas vienen con medidas, fechas y cuidados de referencia para la zona central. Abre cada una, corrige lo que haga falta y márcala como revisada.</p>
        <ul class="tarjetas">
          <li v-for="p in vistas" :key="p.id">
            <button class="tj" :class="{ on: abierta === p.id }" @click="abierta = p.id">
              <span class="tj-d"><PlantIcon :def="p" :size="88" /><i v-if="p.rev" title="Por revisar" /></span>
              <b>{{ p.n }}</b>
              <em>{{ p.sci }}</em>
              <small>{{ num(p.d, 2) }} m · {{ LUZ[p.luz] }}<template v-if="p.precio != null"> · {{ money(p.precio) }}</template></small>
            </button>
          </li>
        </ul>
        <p v-if="!vistas.length" class="muted">Ninguna planta coincide.</p>
      </template>

      <template v-else>
        <section class="card block">
          <h2>Tarifas para proyectos nuevos</h2>
          <p class="muted small">Cada proyecto guarda sus propias tarifas al crearse: cambiar estas no altera presupuestos ya hechos.</p>
          <div class="grid4">
            <label class="field compact"><span class="label">Valor hora</span><input type="number" inputmode="numeric" :value="s().tarifas.hora" @change="setNum(s().tarifas, 'hora', $event)" /><span class="help">{{ money(s().tarifas.hora) }}</span></label>
            <label class="field compact"><span class="label">Horas por jornada</span><input type="number" inputmode="numeric" :value="s().tarifas.jornada" @change="setNum(s().tarifas, 'jornada', $event, { min: 1 })" /></label>
            <label class="field compact"><span class="label">Visita y diseño</span><input type="number" inputmode="numeric" :value="s().tarifas.visita" @change="setNum(s().tarifas, 'visita', $event)" /><span class="help">{{ money(s().tarifas.visita) }}</span></label>
          </div>
          <label class="field compact"><span class="label">Condiciones del presupuesto</span><textarea v-model="s().tarifas.cond" rows="4" @change="changed" /></label>
        </section>

        <div class="two-col">
          <section class="block">
            <h2>Materiales</h2>
            <div class="card scroll">
              <table class="ct">
                <thead><tr><th>Material</th><th>Se vende en</th><th class="r">Precio ref.</th></tr></thead>
                <tbody>
                  <tr v-for="k in matKeys()" :key="k">
                    <td><input v-model="s().mats[k].n" @change="changed" /></td>
                    <td class="plain">{{ s().mats[k].pack || (s().mats[k].u === 'u' ? 'unidad' : 'por ' + s().mats[k].u) }}</td>
                    <td><input class="r" type="number" inputmode="numeric" placeholder="—" :value="s().mats[k].precio ?? ''" @change="setNum(s().mats[k], 'precio', $event, { nullable: true })" /></td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>
          <section class="block">
            <h2>Minutos de trabajo por m²</h2>
            <div class="card scroll">
              <table class="ct">
                <thead><tr><th>Zona</th><th>Incluye</th><th class="r">Min/m²</th></tr></thead>
                <tbody>
                  <tr v-for="k in ZONAS_TRABAJO" :key="k">
                    <td class="plain">{{ ZK[k].n }}</td>
                    <td class="plain muted small">{{ incluye(k) }}</td>
                    <td><input class="r" type="number" inputmode="numeric" :value="s().zmin[k]" @change="setNum(s().zmin, k, $event)" /></td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>
        </div>

        <section class="block">
          <h2>Riego en la pauta de cuidado</h2>
          <div class="card scroll">
            <table class="ct ancho">
              <thead><tr><th /><th v-for="e in ESTACIONES" :key="e" class="cap">{{ e }}</th></tr></thead>
              <tbody>
                <tr v-for="r in niveles" :key="r">
                  <td class="plain">{{ RIEGO[r] }}</td>
                  <td v-for="(e, i) in ESTACIONES" :key="e"><input v-model="s().riego[r][i]" :aria-label="`${RIEGO[r]} en ${e}`" @change="changed" /></td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </template>
    </template>

    <PlantaEditor v-if="editando" :key="editando.id" :def="editando" @cambio="changed" @quitar="removePlant(editando)" @cerrar="abierta = null" @mover="mover" />
  </div>
</template>

<style scoped>
.saving { min-width: 6rem; text-align: right; }
.cat { max-width: 1180px; }
.tabs { display: inline-flex; gap: 2px; margin-bottom: 1rem; padding: 3px; border-radius: 10px; background: var(--line); }
.tabs button { min-height: 38px; padding: 0 1rem; border: 0; border-radius: 8px; background: transparent; color: var(--muted); font: inherit; font-weight: 550; cursor: pointer; }
.tabs button.on { background: var(--surface); color: var(--ink); box-shadow: var(--shadow); }
.busca { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 0.5rem; }
.filtros { display: flex; flex-wrap: wrap; gap: 0.375rem; margin: 0.75rem 0 1rem; }
.chip { min-height: 34px; padding: 0 0.75rem; border: 1px solid var(--line-strong); border-radius: 999px; background: var(--surface); color: var(--ink); font: inherit; font-size: 0.875rem; cursor: pointer; }
.chip small { opacity: 0.65; font-variant-numeric: tabular-nums; }
.chip.rev { border-color: var(--warn); color: var(--warn); }
.chip.on { background: var(--accent); border-color: var(--accent); color: var(--accent-ink); }
.aviso { max-width: 70ch; margin: 0 0 1rem; padding: 0.625rem 0.875rem; border-radius: 9px; background: var(--warn-soft); color: var(--warn); font-size: 0.9rem; }
.tarjetas { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 0.625rem; margin: 0; padding: 0; list-style: none; }
.tarjetas li { display: grid; }
.tj { display: grid; align-content: start; gap: 0.1rem; padding: 0 0 0.75rem; overflow: hidden; border: 1px solid var(--line); border-radius: 12px; background: var(--surface); color: var(--ink); font: inherit; text-align: left; cursor: pointer; }
.tj:hover, .tj.on { border-color: var(--accent); }
.tj.on { box-shadow: 0 0 0 1px var(--accent); }
.tj-d { position: relative; display: grid; place-items: center; height: 124px; margin-bottom: 0.5rem; background: radial-gradient(circle at 32% 25%, #f5eed9, #dccda6); }
.tj-d i { position: absolute; top: 9px; right: 9px; width: 10px; height: 10px; border: 2px solid #fff; border-radius: 50%; background: #d98a1f; }
.tj b, .tj em, .tj small { padding: 0 0.75rem; }
.tj b { font-weight: 650; line-height: 1.2; }
.tj em { overflow: hidden; color: var(--muted); font-size: 0.8rem; text-overflow: ellipsis; white-space: nowrap; }
.tj small { color: var(--muted); font-size: 0.8rem; }
.block { margin-bottom: 1.75rem; }
section.card.block { padding: 1.25rem; display: flex; flex-direction: column; gap: 0.75rem; }
h2 { font-size: 1.15rem; margin-bottom: 0.5rem; }
.card h2 { margin-bottom: 0; }
.grid4 { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 0.75rem; }
.scroll { overflow-x: auto; }
.ct { width: 100%; min-width: 420px; border-collapse: collapse; font-size: 0.9rem; }
.ct.ancho { min-width: 820px; }
.ct th { text-align: left; font-weight: 500; color: var(--muted); font-size: 0.8rem; padding: 0.625rem 0.5rem; border-bottom: 1px solid var(--line); white-space: nowrap; }
.ct th.cap::first-letter { text-transform: uppercase; }
.ct td { padding: 0.25rem; border-bottom: 1px solid var(--line); }
.ct tr:last-child td { border-bottom: 0; }
.ct td.plain { padding: 0.625rem 0.5rem; }
.ct input { padding: 0.4rem 0.5rem; border-color: transparent; background: transparent; font-size: 0.9rem; }
.ct input:hover { border-color: var(--line-strong); }
.ct .r, .r { text-align: right; }
.two-col { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 420px), 1fr)); gap: 1.5rem; }
</style>
