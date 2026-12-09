<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import PlantIcon from '../jardin/PlantIcon.vue'
import { FORMA, LUZ, RIEGO, TIPO, ZK, ZONE_KINDS, money, uid, type MatKey, type PlantDef } from '../../shared/jardin.ts'
import { garden, loadSettings, saveSettingsSoon } from '../jardin/settings.ts'

const loading = ref(true)
onMounted(async () => {
  await loadSettings(true)
  loading.value = false
})

const s = () => garden.settings
const changed = () => saveSettingsSoon()

/** Números: vacío deja null solo donde se permite (precios). */
function setNum(obj: object, key: string, e: Event, opts: { min?: number; nullable?: boolean } = {}) {
  const o = obj as Record<string, unknown>
  const input = e.target as HTMLInputElement
  const raw = input.value.trim()
  const v = parseFloat(raw.replace(',', '.'))
  if (!raw && opts.nullable) o[key] = null
  else if (!isNaN(v)) o[key] = Math.max(opts.min ?? 0, v)
  else return void (input.value = String(o[key] ?? ''))
  changed()
}

function addPlant() {
  const p: PlantDef = { id: uid(), n: 'Nueva planta', sci: '', d: 0.6, luz: 'sol', riego: 'medio', tipo: 'arbusto', min: 15, fmt: 'Bolsa 3 L', precio: null, col: '#5e8a68' }
  s().plants.unshift(p)
  changed()
}
function removePlant(p: PlantDef) {
  if (!confirm(`¿Quitar ${p.n} del catálogo? Si está en algún plano, ahí dejará de aparecer.`)) return
  s().plants = s().plants.filter((x) => x.id !== p.id)
  changed()
}
function setForma(p: PlantDef, e: Event) {
  const v = (e.target as HTMLSelectElement).value as PlantDef['forma'] | ''
  if (v) p.forma = v
  else delete p.forma
  changed()
}
const matKeys = () => Object.keys(s().mats) as MatKey[]
const workKinds = ZONE_KINDS.filter((k) => !ZK[k].overlay && k !== 'terraza')
</script>

<template>
  <div class="page">
    <RouterLink to="/jardines" class="back">← Jardines</RouterLink>
    <header class="page-head">
      <div>
        <h1>Catálogo y tarifas</h1>
        <p class="muted">
          Cada planta trae su tamaño adulto (así se dibuja en el plano), su luz para los avisos y los minutos que toma plantarla, que alimentan el presupuesto.
          El precio es opcional: anótalo cuando lo averigües. Los cambios se guardan solos.
        </p>
      </div>
      <span class="muted small saving">{{ garden.saving ? 'Guardando…' : '' }}</span>
    </header>

    <div v-if="loading" class="loading">Cargando…</div>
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

      <section class="block">
        <div class="sec-head">
          <h2>Plantas</h2>
          <button class="btn primary small" @click="addPlant">+ Agregar planta</button>
        </div>
        <div class="card scroll">
          <table class="ct">
            <thead><tr><th /><th>Nombre</th><th>Nombre científico</th><th class="r">Diámetro (m)</th><th>Luz</th><th>Riego</th><th>Tipo</th><th>Dibujo</th><th class="r">Min. plantar</th><th>Formato</th><th class="r">Precio ref.</th><th /></tr></thead>
            <tbody>
              <tr v-for="p in s().plants" :key="p.id">
                <td><label class="swatch" :title="`Color de ${p.n} en el plano`"><PlantIcon :def="p" :size="34" /><input v-model="p.col" type="color" :aria-label="`Color de ${p.n} en el plano`" @change="changed" /></label></td>
                <td><input v-model="p.n" @change="changed" /></td>
                <td><input v-model="p.sci" class="sci" @change="changed" /></td>
                <td><input class="r" type="number" step="any" inputmode="decimal" :value="p.d" @change="setNum(p, 'd', $event, { min: 0.1 })" /></td>
                <td><select v-model="p.luz" @change="changed"><option v-for="(l, k) in LUZ" :key="k" :value="k">{{ l }}</option></select></td>
                <td><select v-model="p.riego" @change="changed"><option v-for="(l, k) in RIEGO" :key="k" :value="k">{{ l }}</option></select></td>
                <td><select v-model="p.tipo" @change="changed"><option v-for="(l, k) in TIPO" :key="k" :value="k">{{ l }}</option></select></td>
                <td>
                  <select :value="p.forma ?? ''" @change="setForma(p, $event)">
                    <option value="">Según tipo</option>
                    <option v-for="(l, k) in FORMA" :key="k" :value="k">{{ l }}</option>
                  </select>
                </td>
                <td><input class="r" type="number" inputmode="numeric" :value="p.min" @change="setNum(p, 'min', $event)" /></td>
                <td><input v-model="p.fmt" @change="changed" /></td>
                <td><input class="r" type="number" inputmode="numeric" placeholder="—" :value="p.precio ?? ''" @change="setNum(p, 'precio', $event, { nullable: true })" /></td>
                <td><button class="icon-btn" :aria-label="`Quitar ${p.n}`" @click="removePlant(p)">×</button></td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <div class="two-col">
        <section class="block">
          <h2>Materiales</h2>
          <div class="card scroll">
            <table class="ct narrow">
              <thead><tr><th>Material</th><th>Se vende en</th><th class="r">Precio ref.</th></tr></thead>
              <tbody>
                <tr v-for="k in matKeys()" :key="k">
                  <td><input v-model="s().mats[k].n" @change="changed" /></td>
                  <td class="plain">{{ s().mats[k].pack || 'por ' + s().mats[k].u }}</td>
                  <td><input class="r" type="number" inputmode="numeric" placeholder="—" :value="s().mats[k].precio ?? ''" @change="setNum(s().mats[k], 'precio', $event, { nullable: true })" /></td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
        <section class="block">
          <h2>Minutos de trabajo por m²</h2>
          <div class="card scroll">
            <table class="ct narrow">
              <thead><tr><th>Zona</th><th>Incluye</th><th class="r">Min/m²</th></tr></thead>
              <tbody>
                <tr v-for="k in workKinds" :key="k">
                  <td class="plain">{{ ZK[k].n }}</td>
                  <td class="plain muted small">{{ ZK[k].mats.map(([m, f]) => s().mats[m].n.toLowerCase() + (s().mats[m].u === 'm³' ? ` ${Math.round(f * 100)} cm` : '')).join(', ') }}</td>
                  <td><input class="r" type="number" inputmode="numeric" :value="s().zmin[k]" @change="setNum(s().zmin, k, $event)" /></td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </template>
  </div>
</template>

<style scoped>
.saving { min-width: 6rem; text-align: right; }
.block { margin-bottom: 1.75rem; }
section.card.block { padding: 1.25rem; display: flex; flex-direction: column; gap: 0.75rem; }
h2 { font-size: 1.15rem; margin-bottom: 0.5rem; }
.card h2 { margin-bottom: 0; }
.sec-head { display: flex; justify-content: space-between; align-items: center; gap: 1rem; margin-bottom: 0.5rem; }
.grid4 { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 0.75rem; }
.scroll { overflow-x: auto; }
.ct { width: 100%; min-width: 1100px; border-collapse: collapse; font-size: 0.9rem; }
.ct.narrow { min-width: 420px; }
.ct th { text-align: left; font-weight: 500; color: var(--muted); font-size: 0.8rem; padding: 0.625rem 0.5rem; border-bottom: 1px solid var(--line); white-space: nowrap; }
.ct td { padding: 0.25rem; border-bottom: 1px solid var(--line); }
.ct tr:last-child td { border-bottom: 0; }
.ct td.plain { padding: 0.625rem 0.5rem; }
.ct input:not([type='color']), .ct select { padding: 0.4rem 0.5rem; border-color: transparent; background: transparent; font-size: 0.9rem; }
.ct input:not([type='color']):hover, .ct select:hover { border-color: var(--line-strong); }
.swatch { position: relative; display: grid; place-items: center; width: 40px; height: 40px; border-radius: 8px; cursor: pointer; }
.swatch:hover { background: var(--bg); }
.swatch input { position: absolute; inset: 0; opacity: 0; cursor: pointer; width: 100%; height: 100%; }
.ct .r, .r { text-align: right; }
.sci { font-style: italic; }
.two-col { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 420px), 1fr)); gap: 1.5rem; }
</style>
