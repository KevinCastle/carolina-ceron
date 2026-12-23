<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import BarrasAno from './BarrasAno.vue'
import PlantIcon from './PlantIcon.vue'
import { ETAPA, ETAPAS, MESES, cuidados } from './calendario.ts'
import { setNum as leeNum } from './campos.ts'
import { FORMA, FORMAS, LUZ, RIEGO, TIPO, TIPOS, formaOf, type Etapa, type PlantDef } from './shared.ts'

const props = defineProps<{ def: PlantDef }>()
const emit = defineEmits<{ cambio: []; quitar: []; cerrar: []; mover: [d: 1 | -1] }>()
const cambio = () => emit('cambio')

function setNum(key: keyof PlantDef, e: Event, opts: Parameters<typeof leeNum>[3] = {}) {
  if (leeNum(props.def, key, e, opts)) cambio()
}
/** Campo opcional: vacío se quita, y entonces se usa lo general de su tipo. */
function setOpc<K extends keyof PlantDef>(key: K, v: PlantDef[K] | '' | false | undefined) {
  const d = props.def
  if (v) d[key] = v
  else delete d[key]
  cambio()
}
const val = (e: Event) => (e.target as HTMLInputElement).value
const on = (e: Event) => (e.target as HTMLInputElement).checked

function setMes(et: Etapa, i: 0 | 1, e: Event) {
  const d = props.def
  const m = +val(e)
  const cal = (d.cal ??= {})
  if (!m) delete cal[et]
  else {
    const r = cal[et] ?? [m, m]
    r[i] = m
    cal[et] = [r[0], r[1]]
  }
  if (!Object.keys(cal).length) delete d.cal
  cambio()
}
const COLORES: { k: 'col' | 'hoja' | 'acento' | 'otono'; n: string }[] = [
  { k: 'col', n: 'Principal' }, { k: 'hoja', n: 'Hojas' }, { k: 'acento', n: 'Flor o fruto' }, { k: 'otono', n: 'Otoño' },
]
function revisada() {
  delete props.def.rev
  cambio()
}

const caja = ref<HTMLElement | null>(null)
function tecla(e: KeyboardEvent) {
  if (e.key === 'Escape') emit('cerrar')
}
onMounted(() => {
  window.addEventListener('keydown', tecla)
  caja.value?.focus({ preventScroll: true })
})
onBeforeUnmount(() => window.removeEventListener('keydown', tecla))
</script>

<template>
  <div class="drawer-backdrop" @click.self="emit('cerrar')">
    <aside ref="caja" class="pe" role="dialog" aria-modal="true" :aria-label="`Editar ${def.n}`" tabindex="-1">
      <header class="pe-top">
        <button class="btn small" aria-label="Planta anterior" @click="emit('mover', -1)">←</button>
        <button class="btn small" aria-label="Planta siguiente" @click="emit('mover', 1)">→</button>
        <span />
        <button class="btn small ghost" @click="emit('cerrar')">Cerrar</button>
      </header>

      <div class="pe-dib"><PlantIcon :def="def" :size="150" ya /></div>
      <div v-if="def.rev" class="pe-rev">
        <p>Datos de referencia, por revisar.</p>
        <button class="btn small primary" @click="revisada">Está bien, revisada</button>
      </div>

      <label class="field compact"><span class="label">Nombre</span><input v-model="def.n" @change="cambio" /></label>
      <label class="field compact"><span class="label">Nombre científico</span><input v-model="def.sci" class="sci" @change="cambio" /></label>
      <div class="dos">
        <label class="field compact"><span class="label">Tipo</span><select v-model="def.tipo" @change="cambio"><option v-for="t in TIPOS" :key="t" :value="t">{{ TIPO[t] }}</option></select></label>
        <label class="field compact"><span class="label">Dibujo</span><select :value="formaOf(def)" @change="setOpc('forma', val($event) as PlantDef['forma'])"><option v-for="t in FORMAS" :key="t" :value="t">{{ FORMA[t] }}</option></select></label>
        <label class="field compact"><span class="label">Ancho adulto (m)</span><input type="number" step="any" inputmode="decimal" :value="def.d" @change="setNum('d', $event, { min: 0.05 })" /></label>
        <label class="field compact"><span class="label">Alto (m)</span><input type="number" step="any" inputmode="decimal" :value="def.alto ?? ''" @change="setNum('alto', $event, { min: 0.01, borrable: true })" /></label>
        <label class="field compact"><span class="label">Luz</span><select v-model="def.luz" @change="cambio"><option v-for="(l, k) in LUZ" :key="k" :value="k">{{ l }}</option></select></label>
        <label class="field compact"><span class="label">Riego</span><select v-model="def.riego" @change="cambio"><option v-for="(l, k) in RIEGO" :key="k" :value="k">{{ l }}</option></select></label>
      </div>
      <div class="cols">
        <label v-for="c in COLORES" :key="c.k"><input type="color" :value="def[c.k] ?? def.col" :class="{ sin: !def[c.k] }" @change="setOpc(c.k, val($event))" />{{ c.n }}</label>
      </div>

      <h3>Su año</h3>
      <BarrasAno :def="def" />
      <div class="meses">
        <template v-for="e in ETAPAS" :key="e">
          <span><i :style="{ background: ETAPA[e].col }" />{{ ETAPA[e].n }}</span>
          <select :value="def.cal?.[e]?.[0] ?? ''" :aria-label="`${ETAPA[e].n}: desde`" @change="setMes(e, 0, $event)"><option value="">No aplica</option><option v-for="(m, i) in MESES" :key="m" :value="i + 1">{{ m }}</option></select>
          <select :value="def.cal?.[e]?.[1] ?? ''" :disabled="!def.cal?.[e]" :aria-label="`${ETAPA[e].n}: hasta`" @change="setMes(e, 1, $event)"><option v-if="!def.cal?.[e]" value="" /><option v-for="(m, i) in MESES" :key="m" :value="i + 1">{{ m }}</option></select>
        </template>
      </div>

      <h3>Cuidados</h3>
      <label class="field compact"><span class="label">Van en la pauta del cliente, uno por línea</span><textarea :value="def.cui ?? ''" rows="5" :placeholder="cuidados(def).join('\n')" @change="setOpc('cui', val($event).trim())" /></label>
      <div class="checks">
        <label><input type="checkbox" :checked="!!def.hel" @change="setOpc('hel', on($event))" />Teme las heladas</label>
        <label><input type="checkbox" :checked="!!def.cad" @change="setOpc('cad', on($event))" />Pierde las hojas</label>
        <label><input type="checkbox" :checked="!!def.nat" @change="setOpc('nat', on($event))" />Nativa de Chile</label>
        <label><input type="checkbox" :checked="!!def.tox" @change="setOpc('tox', on($event))" />Tóxica si se come</label>
      </div>

      <h3>Compra y plantación</h3>
      <div class="dos">
        <label class="field compact"><span class="label">Formato</span><input v-model="def.fmt" @change="cambio" /></label>
        <label class="field compact"><span class="label">Precio de referencia</span><input type="number" inputmode="numeric" placeholder="Sin precio" :value="def.precio ?? ''" @change="setNum('precio', $event, { nullable: true })" /></label>
        <label class="field compact"><span class="label">Plantas por envase</span><input type="number" inputmode="numeric" placeholder="1" :value="def.pack ?? ''" @change="setNum('pack', $event, { min: 1, borrable: true })" /></label>
        <label class="field compact"><span class="label">Minutos en plantarla</span><input type="number" inputmode="numeric" :value="def.min" @change="setNum('min', $event)" /></label>
        <label class="field compact"><span class="label">Tutores por planta</span><input type="number" inputmode="numeric" placeholder="0" :value="def.tutor ?? ''" @change="setNum('tutor', $event, { borrable: true })" /></label>
        <label class="field compact"><span class="label">Tierra mínima (cm)</span><input type="number" inputmode="numeric" placeholder="—" :value="def.prof ?? ''" @change="setNum('prof', $event, { borrable: true })" /></label>
      </div>
      <button class="as-link small danger quitar" @click="emit('quitar')">Quitar del catálogo</button>
    </aside>
  </div>
</template>

<style scoped>
.pe { position: fixed; top: 0; right: 0; bottom: 0; display: flex; flex-direction: column; gap: 0.75rem; width: min(440px, 100%); padding: 0 1.25rem 1.5rem; overflow-y: auto; background: var(--surface); box-shadow: -12px 0 40px rgb(0 0 0 / 0.18); outline: 0; }
.pe > * { flex: none; }
.pe-top { position: sticky; top: 0; z-index: 2; display: grid; grid-template-columns: auto auto 1fr auto; gap: 0.375rem; margin: 0 -1.25rem; padding: 0.75rem 1.25rem; background: var(--surface); }
.pe-dib { display: grid; place-items: center; height: 190px; border-radius: 14px; background: radial-gradient(circle at 32% 25%, #f5eed9, #dccda6); overflow: hidden; }
.pe-rev { display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; padding: 0.5rem 0.5rem 0.5rem 0.875rem; border-radius: 9px; background: var(--warn-soft); color: var(--warn); font-size: 0.9rem; }
.pe-rev p { margin: 0; }
.pe h3 { margin: 0.75rem 0 0; font-size: 1.05rem; }
.sci { font-style: italic; }
.dos { display: grid; grid-template-columns: 1fr 1fr; gap: 0.625rem; }
.cols { display: grid; grid-template-columns: repeat(4, 1fr); gap: 0.5rem; font-size: 0.78rem; color: var(--muted); }
.cols label { display: grid; gap: 0.25rem; cursor: pointer; }
.cols input { width: 100%; height: 34px; padding: 2px; border: 1px solid var(--line-strong); border-radius: 8px; background: none; cursor: pointer; }
.cols .sin { opacity: 0.35; }
.meses { display: grid; grid-template-columns: minmax(0, 1fr) 7.5rem 7.5rem; align-items: center; gap: 0.25rem 0.375rem; font-size: 0.875rem; }
.meses span { display: flex; align-items: center; gap: 0.5rem; }
.meses i { width: 11px; height: 11px; border-radius: 3px; }
.meses select { min-height: 34px; padding: 0 0.5rem; font-size: 0.85rem; }
.meses select:disabled { opacity: 0.4; }
.checks { display: grid; grid-template-columns: 1fr 1fr; gap: 0.5rem; font-size: 0.9rem; }
.checks label { display: flex; align-items: center; gap: 0.5rem; }
.checks input { width: 18px; height: 18px; accent-color: var(--accent); }
.quitar { align-self: flex-start; margin-top: 0.5rem; }
</style>
