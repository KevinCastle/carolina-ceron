<script setup lang="ts">
import { computed } from 'vue'
import type { PlantDef } from '../../shared/jardin.ts'
import { plantGlyph } from './glyphs.ts'

/** La planta tal como se dibuja en el plano, en miniatura (para listas y leyendas). */
const props = withDefaults(defineProps<{ def: Pick<PlantDef, 'tipo' | 'forma' | 'col'>; size?: number }>(), { size: 28 })
const svg = computed(() => plantGlyph(props.def, 0.5, 3))
</script>

<template>
  <svg class="plant-icon" :width="size" :height="size" viewBox="-0.58 -0.58 1.2 1.2" aria-hidden="true" v-html="svg" />
</template>

<style scoped>
.plant-icon { display: block; flex: none; overflow: visible; }
</style>
