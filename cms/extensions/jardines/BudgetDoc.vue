<script setup lang="ts">
import { computed } from 'vue'
import { money, num, proporcionPlano, type Calc, type ProjectData, type Settings, type ShopRow } from './shared.ts'
import PlanCanvas from './PlanCanvas.vue'
import PlantIcon from './PlantIcon.vue'

const props = defineProps<{ data: ProjectData; settings: Settings; calc: Calc; num: number; siteName: string }>()
const emit = defineEmits<{ price: [row: ShopRow, value: number | null] }>()

const today = new Date().toLocaleDateString('es-CL', { day: 'numeric', month: 'long', year: 'numeric' })
const shop = computed(() => [...props.calc.plantRows, ...props.calc.matRows])
const qty = (r: ShopRow) => (r.u ? `${num(r.q, 2)} ${r.u}` : String(r.q))

function onPrice(r: ShopRow, e: Event) {
  const v = parseFloat((e.target as HTMLInputElement).value.replace(',', '.'))
  emit('price', r, isNaN(v) ? null : Math.max(0, v))
}
</script>

<template>
  <article class="doc">
    <header class="doc-head">
      <div>
        <p class="doc-brand">{{ siteName }}</p>
        <h1>Propuesta de jardín</h1>
      </div>
      <p class="doc-who">
        <b>{{ data.cliente || 'Cliente' }}</b><br />
        <template v-if="data.dir">{{ data.dir }}<br /></template>
        {{ today }}<br />
        Presupuesto N° {{ String(props.num).padStart(3, '0') }}
      </p>
    </header>

    <div class="doc-plan" :style="{ aspectRatio: proporcionPlano(data) }"><PlanCanvas :data="data" :settings="settings" readonly /></div>
    <p class="legend">
      <span v-for="r in calc.plantRows" :key="r.id"><b class="code">{{ r.code }}</b><PlantIcon v-if="r.def" :def="r.def" :size="22" />{{ r.n }} × {{ r.q }}</span>
    </p>

    <h2>Mi trabajo</h2>
    <p class="doc-sub">Diseño, preparación del terreno y plantación.</p>
    <table>
      <thead><tr><th>Ítem</th><th class="r">Monto</th></tr></thead>
      <tbody>
        <tr v-for="(w, i) in calc.work" :key="i">
          <td>{{ w.t }}<small v-if="w.d">{{ w.d }}</small></td>
          <td class="r">{{ money(w.m) }}</td>
        </tr>
      </tbody>
      <tfoot>
        <template v-if="calc.abono">
          <tr><td>Subtotal</td><td class="r">{{ money(calc.subtotal) }}</td></tr>
          <tr class="soft"><td>Visita y diseño, ya pagado</td><td class="r">− {{ money(calc.abono) }}</td></tr>
        </template>
        <tr class="tot"><td>Total a pagar</td><td class="r">{{ money(calc.total) }}</td></tr>
        <tr v-if="data.cobros.mant" class="soft"><td>Mantención mensual (opcional)</td><td class="r">{{ money(data.cobros.mantMonto) }} / mes</td></tr>
      </tfoot>
    </table>

    <template v-if="shop.length">
      <h2>Lista de compras</h2>
      <p class="doc-sub">Esto lo compra el cliente. Los precios son referenciales.</p>
      <table class="shop">
        <thead><tr><th>Ítem</th><th class="r">Cantidad</th><th>Presentación</th><th class="r">Precio ref.</th><th class="r">Subtotal</th></tr></thead>
        <tbody>
          <tr v-for="r in shop" :key="r.kind + r.id">
            <td>
              <b v-if="r.code" class="code">{{ r.code }}</b>{{ r.n }}
              <small v-if="r.sci"><i>{{ r.sci }}</i></small>
            </td>
            <td class="r">{{ qty(r) }}</td>
            <td>{{ r.pres }}</td>
            <td class="r">
              <input
                class="pin no-print"
                type="number"
                inputmode="numeric"
                min="0"
                placeholder="Sin precio"
                :value="r.precio ?? ''"
                :aria-label="`Precio referencial de ${r.n}`"
                @change="onPrice(r, $event)"
              />
              <span class="only-print">{{ r.precio != null ? money(r.precio) : '—' }}</span>
            </td>
            <td class="r">{{ r.sub != null ? money(r.sub) : '—' }}</td>
          </tr>
        </tbody>
        <tfoot>
          <tr class="tot"><td colspan="4">Total estimado de compras</td><td class="r">{{ calc.known ? money(calc.known) : '—' }}</td></tr>
          <tr v-if="calc.missing" class="soft warn">
            <td colspan="5">{{ calc.missing }} {{ calc.missing === 1 ? 'ítem' : 'ítems' }} sin precio de referencia: el total real será mayor.</td>
          </tr>
        </tfoot>
      </table>
    </template>

    <p class="cond">{{ data.cobros.cond }}</p>
  </article>
</template>

<style scoped>
.doc { background: #fff; color: #1d2a20; border-radius: 6px; border: 1px solid var(--line); box-shadow: var(--shadow); padding: clamp(1.25rem, 4vw, 3rem); }
.doc-head { display: flex; justify-content: space-between; gap: 1rem; flex-wrap: wrap; border-bottom: 1px solid #d5dccb; padding-bottom: 1.125rem; margin-bottom: 1.25rem; }
.doc-brand { margin: 0 0 0.5rem; color: #2e6b3f; font-weight: 600; }
.doc h1 { font-size: clamp(1.75rem, 4vw, 2.5rem); color: #17321f; letter-spacing: -0.02em; line-height: 1.05; }
.doc-who { margin: 0; text-align: right; color: #4c5a4e; font-size: 0.95rem; }
.doc-who b { color: #17321f; }
.doc-plan { background: #f7f8f1; border-radius: 8px; }
.legend { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 0.375rem 1rem; margin: 0.75rem 0 0.25rem; font-size: 0.875rem; }
.legend span { display: inline-flex; align-items: center; gap: 0.375rem; white-space: nowrap; }
.code { display: inline-grid; place-items: center; min-width: 20px; height: 20px; padding: 0 4px; margin-right: 0.375rem; border: 1.5px solid #17321f; border-radius: 999px; background: #fff; color: #17321f; font-size: 0.72rem; font-weight: 700; vertical-align: 1px; }
.legend .code { margin-right: 0; }
.doc h2 { font-size: 1.4rem; margin: 1.75rem 0 0.25rem; color: #17321f; }
.doc-sub { margin: 0 0 0.625rem; color: #4c5a4e; font-size: 0.875rem; }
table { width: 100%; border-collapse: collapse; font-size: 0.95rem; }
th { text-align: left; font-weight: 500; color: #4c5a4e; font-size: 0.8rem; border-bottom: 1px solid #d5dccb; padding: 0.5rem 0.375rem; }
td { border-bottom: 1px solid #eef1e7; padding: 0.55rem 0.375rem; vertical-align: top; }
.r { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
td small { display: block; color: #66706b; font-size: 0.8rem; }
tfoot td { border: 0; font-weight: 600; }
.soft td { font-weight: 400; }
.warn td { color: #a3471f; }
.tot td { font-size: 1.1rem; color: #17321f; border-top: 2px solid #17321f; }
.pin { width: 7rem; padding: 0.25rem 0.5rem; border: 1px dashed #c9bb97; border-radius: 6px; text-align: right; background: #fbf9f3; font-size: 0.95rem; }
.only-print { display: none; }
.cond { margin: 1.5rem 0 0; font-size: 0.875rem; color: #4c5a4e; white-space: pre-line; }
@media (max-width: 600px) {
  .doc-who { text-align: left; }
  .legend { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.375rem 0.5rem; }
  .legend span { min-width: 0; white-space: normal; line-height: 1.15; }
  /* Cada compra en dos líneas: qué y cuánto a la izquierda, plata a la derecha. */
  .shop thead { display: none; }
  .shop, .shop tbody { display: block; }
  .shop tfoot, .shop tfoot tr { display: flex; flex-wrap: wrap; justify-content: space-between; width: 100%; }
  .shop tfoot td:first-child { flex: 1; }
  .shop tbody tr { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: 0.125rem 0.375rem; padding: 0.5rem 0; border-bottom: 1px solid #eef1e7; }
  .shop tbody td { padding: 0; border: 0; }
  .shop tbody td:nth-child(1) { grid-area: 1 / 1 / 2 / 3; font-weight: 550; }
  .shop tbody td:nth-child(1) small { display: none; }
  .shop tbody td:nth-child(2) { grid-area: 2 / 1; }
  .shop tbody td:nth-child(3) { grid-area: 2 / 2; }
  .shop tbody td:nth-child(3)::before { content: '· '; }
  .shop tbody td:nth-child(4) { grid-area: 1 / 3; }
  .shop tbody td:nth-child(5) { grid-area: 2 / 3; padding-right: 0.5rem; }
  .shop tbody td:nth-child(n + 2):not(:nth-child(4)) { color: #66706b; font-size: 0.875rem; }
  .shop .pin { width: 7.25rem; min-height: 38px; font-size: 1rem; }
}
@media print {
  .doc { border: 0; box-shadow: none; padding: 0; }
  .no-print { display: none; }
  .only-print { display: inline; }
  .doc-plan, .legend svg { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  tr { break-inside: avoid; }
  /* El total va una sola vez, al final, y no al pie de cada página. */
  tfoot { display: table-row-group; }
  h2 { break-after: avoid; }
}
</style>
