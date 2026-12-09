<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { STATUS, type Project, type ProjectListItem, type Status } from '../../shared/jardin.ts'
import { api, ApiError } from '../api.ts'
import { timeAgo, toast } from '../store.ts'

const router = useRouter()
const items = ref<ProjectListItem[]>([])
const loading = ref(true)
const filter = ref<Status | 'todos'>('todos')
const showNew = ref(false)
const creating = ref(false)
const form = reactive({ cliente: '', dir: '', w: 10, h: 8 })

onMounted(async () => {
  try {
    items.value = (await api.get<{ items: ProjectListItem[] }>('/jardines')).items
  } finally {
    loading.value = false
  }
})

const shown = computed(() => (filter.value === 'todos' ? items.value : items.value.filter((i) => i.status === filter.value)))
const count = (s: Status) => items.value.filter((i) => i.status === s).length

async function create() {
  if (!(form.w > 0 && form.h > 0)) return toast('Escribe las medidas del jardín en metros.', 'error')
  creating.value = true
  try {
    const { project } = await api.post<{ project: Project }>('/jardines', { data: { ...form, cliente: form.cliente.trim(), dir: form.dir.trim() } })
    router.push(`/jardines/${project.id}`)
  } catch (e) {
    toast(e instanceof ApiError ? e.message : 'No se pudo crear el proyecto.', 'error')
    creating.value = false
  }
}
</script>

<template>
  <div class="page">
    <header class="page-head">
      <div>
        <h1>Jardines</h1>
        <p class="muted">Diseña el plano, calcula lo que hay que comprar y arma el presupuesto.</p>
      </div>
      <div class="head-actions">
        <RouterLink to="/jardines/catalogo" class="btn">Catálogo y tarifas</RouterLink>
        <button class="btn primary" @click="showNew = true">+ Nuevo proyecto</button>
      </div>
    </header>

    <div v-if="loading" class="loading">Cargando…</div>
    <template v-else>
      <div v-if="items.length" class="filters">
        <button class="chip" :class="{ on: filter === 'todos' }" @click="filter = 'todos'">Todos · {{ items.length }}</button>
        <template v-for="(l, k) in STATUS" :key="k">
          <button v-if="count(k)" class="chip" :class="{ on: filter === k }" @click="filter = k">{{ l }} · {{ count(k) }}</button>
        </template>
      </div>

      <div v-if="!items.length" class="empty card">
        <p>Todavía no hay proyectos. Crea el primero cuando visites un jardín.</p>
        <button class="btn primary" @click="showNew = true">Crear el primero</button>
      </div>
      <ul v-else class="rows card">
        <li v-for="it in shown" :key="it.id" class="row">
          <RouterLink :to="`/jardines/${it.id}`" class="row-main">
            <span class="row-title">{{ it.title || 'Sin nombre' }}</span>
            <span class="muted small">N° {{ String(it.num).padStart(3, '0') }}<template v-if="it.dir"> · {{ it.dir }}</template> · Editado {{ timeAgo(it.updatedAt) }}</span>
          </RouterLink>
          <span class="badge" :class="'st-' + it.status">{{ STATUS[it.status] }}</span>
        </li>
      </ul>
    </template>

    <div v-if="showNew" class="drawer-backdrop" @click.self="showNew = false">
      <form class="modal new" @submit.prevent="create">
        <h2>Nuevo proyecto</h2>
        <label class="field"><span class="label">Cliente</span><input v-model="form.cliente" placeholder="Nombre del cliente" autofocus /></label>
        <label class="field"><span class="label">Dirección</span><input v-model="form.dir" placeholder="Calle y comuna" /></label>
        <div class="two">
          <label class="field"><span class="label">Ancho del jardín (m)</span><input v-model.number="form.w" type="number" step="any" min="1" inputmode="decimal" /></label>
          <label class="field"><span class="label">Largo del jardín (m)</span><input v-model.number="form.h" type="number" step="any" min="1" inputmode="decimal" /></label>
        </div>
        <p class="muted small">Las medidas se pueden cambiar después. Las tarifas se copian del catálogo.</p>
        <div class="actions-row">
          <button class="btn primary" :disabled="creating">Crear proyecto</button>
          <button type="button" class="btn ghost" @click="showNew = false">Cancelar</button>
        </div>
      </form>
    </div>
  </div>
</template>

<style scoped>
.head-actions { display: flex; gap: 0.5rem; flex-wrap: wrap; }
.filters { display: flex; flex-wrap: wrap; gap: 0.375rem; margin-bottom: 0.75rem; }
.chip { min-height: 34px; padding: 0 0.75rem; border: 1px solid var(--line-strong); border-radius: 999px; background: var(--surface); font: inherit; font-size: 0.875rem; cursor: pointer; color: var(--ink); }
.chip.on { background: var(--accent); border-color: var(--accent); color: var(--accent-ink); }
.st-borrador { background: #eceae4; color: var(--muted); }
.st-enviado { background: var(--warn-soft); color: var(--warn); }
.st-aprobado { background: var(--accent-soft); color: var(--accent); }
.st-terminado { background: #e4e9f3; color: #34508a; }
.new { width: min(460px, calc(100% - 2rem)); display: flex; flex-direction: column; gap: 0.875rem; }
.new h2 { font-size: 1.3rem; }
.two { display: grid; grid-template-columns: 1fr 1fr; gap: 0.75rem; }
.actions-row { display: flex; gap: 0.5rem; }
</style>
