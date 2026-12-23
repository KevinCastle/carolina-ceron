<script setup lang="ts">
import { computed } from 'vue'
import BarrasAno from './BarrasAno.vue'
import PlantIcon from './PlantIcon.vue'
import { cuidados } from './calendario.ts'
import { LUZ, RIEGO, altoOf, num, type PlantDef } from './shared.ts'

/** Ficha corta de una planta: cómo es, su año y cómo se cuida. */
const props = defineProps<{ def: PlantDef }>()
const tips = computed(() => cuidados(props.def))
const alto = computed(() => { const a = altoOf(props.def); return a < 1 ? `${num(a * 100, 0)} cm` : `${num(a)} m` })
</script>

<template>
  <div class="fi">
    <div class="fi-top">
      <div class="fi-dib"><PlantIcon :def="def" :size="84" ya /></div>
      <div>
        <h2>{{ def.n }}</h2>
        <p class="muted small"><i>{{ def.sci }}</i></p>
        <p class="fi-tags">
          <span v-if="def.nat" class="tg nat">Nativa de Chile</span>
          <span v-if="def.tox" class="tg tox">Tóxica</span>
          <span v-if="def.hel" class="tg hel">Teme las heladas</span>
        </p>
      </div>
    </div>
    <ul class="fi-datos">
      <li><b>{{ num(def.d, 2) }} m</b>ancho adulto</li>
      <li><b>{{ alto }}</b>de alto</li>
      <li><b>{{ LUZ[def.luz] }}</b>luz</li>
      <li><b>{{ RIEGO[def.riego].replace(/^Riego /, '').replace(/^./, (l) => l.toUpperCase()) }}</b>riego</li>
    </ul>
    <BarrasAno :def="def" />
    <ul class="fi-tips"><li v-for="(t, i) in tips" :key="i">{{ t }}</li></ul>
    <p v-if="def.prof || def.tutor" class="muted small">
      <template v-if="def.prof">En macetero, al menos {{ def.prof }} cm de tierra. </template>
      <template v-if="def.tutor">Lleva {{ def.tutor }} {{ def.tutor === 1 ? 'tutor' : 'tutores' }}.</template>
    </p>
  </div>
</template>

<style scoped>
.fi { display: grid; gap: 0.75rem; }
.fi-top { display: grid; grid-template-columns: 92px minmax(0, 1fr); gap: 0.75rem; align-items: center; }
.fi-dib { display: grid; place-items: center; width: 92px; height: 92px; border-radius: 12px; background: radial-gradient(circle at 35% 30%, #f3ead3, #dccda6); overflow: hidden; }
.fi h2 { margin: 0; font-size: 1.3rem; line-height: 1.1; }
.fi p { margin: 0; }
.fi-tags { display: flex; flex-wrap: wrap; gap: 0.25rem; margin-top: 0.375rem !important; }
.tg { padding: 0.1rem 0.5rem; border-radius: 999px; font-size: 0.75rem; font-weight: 600; }
.nat { background: #dcefd8; color: #225c30; }
.tox { background: #fbe0d6; color: #96350f; }
.hel { background: #dfeaf6; color: #2b527d; }
.fi-datos { display: grid; grid-template-columns: 1fr 1fr; gap: 0.375rem; margin: 0; padding: 0; list-style: none; font-size: 0.78rem; color: var(--muted); }
.fi-datos li { padding: 0.375rem 0.625rem; border-radius: 8px; background: var(--bg); }
.fi-datos b { display: block; font-size: 0.92rem; color: var(--ink); }
.fi-tips { display: grid; gap: 0.25rem; margin: 0; padding-left: 1.1rem; font-size: 0.875rem; line-height: 1.4; }
</style>
