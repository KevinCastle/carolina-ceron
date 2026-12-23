<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import type { Vista } from './glyphs.ts'
import type { PlantDef } from './shared.ts'
import { MARGEN, sprite } from './sprites.ts'

/** La planta tal como se dibuja en el plano, en miniatura (para listas y leyendas). */
const props = withDefaults(defineProps<{ def: PlantDef; size?: number; vista?: Vista; ya?: boolean }>(), { size: 28, vista: () => ({}), ya: false })

// En una lista larga solo se dibuja lo que está por verse.
const el = ref<HTMLElement | null>(null)
const visible = ref(props.ya)
let io: IntersectionObserver | null = null
onMounted(() => {
  if (visible.value) return
  io = new IntersectionObserver((es) => {
    if (!es.some((e) => e.isIntersecting)) return
    visible.value = true
    io?.disconnect()
  }, { rootMargin: '300px' })
  io.observe(el.value!)
})
onBeforeUnmount(() => io?.disconnect())

const px = computed(() => (props.size > 60 ? 384 : 128))
// En miniatura todas miden lo mismo: se dibujan como una planta mediana.
const src = computed(() => (visible.value ? sprite({ ...props.def, d: 0.9 }, 1, props.vista, { px: px.value }) : undefined))
const img = computed(() => ({ width: `${props.size * MARGEN * 0.94}px`, height: `${props.size * MARGEN * 0.94}px`, margin: `${-props.size * (MARGEN * 0.94 - 1) * 0.5}px` }))
</script>

<template>
  <span ref="el" class="plant-icon" :style="{ width: size + 'px', height: size + 'px' }"><img v-if="src" :src="src" alt="" :style="img" draggable="false" /></span>
</template>

<style scoped>
.plant-icon { display: block; flex: none; }
.plant-icon img { display: block; max-width: none; print-color-adjust: exact; -webkit-print-color-adjust: exact; }
</style>
