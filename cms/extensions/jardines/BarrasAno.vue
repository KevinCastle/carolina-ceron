<script setup lang="ts">
import { computed } from 'vue'
import { ETAPA, MES3, TEMPORADA, etapasDe, posHoy, rangoTexto, tramos } from './calendario.ts'
import type { PlantDef } from './shared.ts'

/** El año de una planta en barras, de julio a junio. */
const props = withDefaults(defineProps<{ def: PlantDef; hoy?: boolean }>(), { hoy: true })
const filas = computed(() => etapasDe(props.def).map((e) => ({ e, r: props.def.cal![e]!, t: tramos(props.def.cal![e]!) })))
const ahora = posHoy()
</script>

<template>
  <div v-if="filas.length" class="ba">
    <div class="ba-m"><span /><p><i v-for="m in TEMPORADA" :key="m">{{ MES3[m - 1][0] }}</i></p></div>
    <div v-for="f in filas" :key="f.e" class="ba-f" :title="`${ETAPA[f.e].n}: ${rangoTexto(f.r)}`">
      <span>{{ ETAPA[f.e].corto }}</span>
      <p :aria-label="rangoTexto(f.r)">
        <b v-for="(t, i) in f.t" :key="i" :style="{ left: (t[0] / 12) * 100 + '%', width: ((t[1] - t[0]) / 12) * 100 + '%', background: ETAPA[f.e].col }" />
        <u v-if="hoy" :style="{ left: (ahora / 12) * 100 + '%' }" />
      </p>
    </div>
  </div>
</template>

<style scoped>
.ba { display: grid; gap: 3px; font-size: 0.78rem; }
.ba-f, .ba-m { display: grid; grid-template-columns: 4.6em minmax(0, 1fr); align-items: center; gap: 0.5em; }
.ba span { color: var(--muted, #4c5a4e); }
.ba p { position: relative; margin: 0; }
.ba-m p { display: grid; grid-template-columns: repeat(12, 1fr); }
.ba-m i { font-style: normal; text-align: center; font-size: 0.9em; color: var(--muted, #4c5a4e); }
.ba-f p { height: 11px; border-radius: 4px; background: repeating-linear-gradient(90deg, rgb(23 50 31 / 0.07) 0 calc(100% / 12 - 1px), transparent calc(100% / 12 - 1px) calc(100% / 12)); -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.ba-f b { position: absolute; top: 0; bottom: 0; border-radius: 4px; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.ba-f u { position: absolute; top: -2px; bottom: -2px; width: 2px; margin-left: -1px; background: #17321f; }
@media print { .ba-f u { display: none; } }
</style>
