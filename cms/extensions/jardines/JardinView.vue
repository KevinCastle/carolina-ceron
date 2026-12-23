<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import {
  GRUPOS, LUZ, STATUS, ZK, ZONE_KINDS, calc as calcProject, coincide, conPlantas, enZona, esContenedor, money, num, uid, warnings as projectWarnings, waText, xlsText,
  type ClimaKey, type Luz, type Plant, type PlantDef, type Project, type ProjectData, type Riego, type ShopRow, type Status, type Zone, type ZoneKind,
} from './shared.ts'
import { api, ApiError, session, toast, uploadImage } from './host.ts'
import AnoView from './AnoView.vue'
import BudgetDoc from './BudgetDoc.vue'
import PautaDoc from './PautaDoc.vue'
import PlanCanvas, { type Mode, type Sel } from './PlanCanvas.vue'
import PlantIcon from './PlantIcon.vue'
import PlantaFicha from './PlantaFicha.vue'
import ZonaPanel from './ZonaPanel.vue'
import { MESES, pautaTexto, tareasDe } from './calendario.ts'
import { setNum } from './campos.ts'
import { llenar } from './relleno.ts'
import { spritesListos } from './sprites.ts'
import { textura, type Textura } from './texturas.ts'
import { garden, loadSettings, saveSettingsSoon } from './settings.ts'

const route = useRoute()
const router = useRouter()
const projectId = String(route.params.id)

const loading = ref(true)
const data = reactive({}) as ProjectData
const meta = reactive({ num: 1, status: 'borrador' as Status, version: 0 })
const TABS = { plano: 'Plano', ano: 'El año', presupuesto: 'Presupuesto', pauta: 'Cuidados' } as const
type Tab = keyof typeof TABS
const tab = ref<Tab>(Object.keys(TABS).includes(String(route.query.vista)) ? (route.query.vista as Tab) : 'plano')
/** "Ver el año" desde el plano: abre la pestaña y parte andando. */
const tocarAno = ref(false)
function verAno() {
  tocarAno.value = true
  tab.value = 'ano'
}
watch(tab, (v) => { if (v !== 'ano') tocarAno.value = false })
watch(tab, (v) => router.replace({ query: v === 'plano' ? {} : { vista: v } }))

const settings = computed(() => garden.settings)
const result = computed(() => calcProject(data, settings.value))
const warns = computed(() => projectWarnings(data, settings.value))
const warnIds = computed(() => new Set(warns.value.flatMap((w) => w.ids)))
const cat = computed(() => new Map(settings.value.plants.map((c) => [c.id, c])))

// --- Cargar y guardar solo ----------------------------------------------------

type SaveState = 'saved' | 'dirty' | 'saving' | 'error' | 'conflict'
const saveState = ref<SaveState>('saved')
let saveTimer: ReturnType<typeof setTimeout> | undefined
let ready = false

onMounted(async () => {
  try {
    const [{ project }] = await Promise.all([api.get<{ project: Project }>(`/jardines/${projectId}`), loadSettings()])
    Object.assign(data, project.data)
    Object.assign(meta, { num: project.num, status: project.status, version: project.version })
    loading.value = false
    await nextTick()
    ready = true
  } catch (e) {
    toast(e instanceof ApiError ? e.message : 'No se pudo abrir el proyecto.', 'error')
    router.replace('/jardines')
  }
})

watch([data, () => meta.status], () => {
  if (!ready || saveState.value === 'conflict') return
  saveState.value = 'dirty'
  clearTimeout(saveTimer)
  saveTimer = setTimeout(save, 1200)
}, { deep: true })

async function save() {
  if (saveState.value === 'saving' || saveState.value === 'conflict') return
  clearTimeout(saveTimer)
  saveState.value = 'saving'
  // Se compara con lo enviado y no con la respuesta, que puede traer los campos en otro orden.
  const foto = () => JSON.stringify([data, meta.status])
  const enviado = foto()
  try {
    const { project } = await api.put<{ project: Project }>(`/jardines/${projectId}`, { data, status: meta.status, version: meta.version })
    meta.version = project.version
    // Si hubo cambios mientras se guardaba, se vuelve a guardar.
    saveState.value = enviado === foto() ? 'saved' : 'dirty'
    if (saveState.value === 'dirty') saveTimer = setTimeout(save, 600)
  } catch (e) {
    if (e instanceof ApiError && e.body.conflict) {
      saveState.value = 'conflict'
      toast(e.message, 'error')
    } else {
      saveState.value = 'error'
      toast(e instanceof ApiError ? e.message : 'No se pudo guardar.', 'error')
    }
  }
}
const saveLabel = computed(
  () => ({ saved: 'Guardado', dirty: 'Sin guardar', saving: 'Guardando…', error: 'No se guardó', conflict: 'Cambiado en otro lado' })[saveState.value],
)
function beforeUnload(e: BeforeUnloadEvent) {
  if (saveState.value !== 'saved') e.preventDefault()
}
onMounted(() => window.addEventListener('beforeunload', beforeUnload))
onBeforeUnmount(() => {
  window.removeEventListener('beforeunload', beforeUnload)
  if (saveState.value === 'dirty') save()
})

async function removeProject() {
  if (!confirm(`¿Eliminar el proyecto de ${data.cliente || 'este cliente'}? No se puede deshacer.`)) return
  ready = false
  clearTimeout(saveTimer)
  await api.del(`/jardines/${projectId}`)
  toast('Proyecto eliminado')
  router.replace('/jardines')
}

// --- Deshacer ------------------------------------------------------------------

const hist = ref<string[]>([])
const fut = ref<string[]>([])
function pushHist(pre: string) {
  if (pre === JSON.stringify(data)) return
  hist.value.push(pre)
  if (hist.value.length > 80) hist.value.shift()
  fut.value = []
}
function act(fn: () => void) {
  const pre = JSON.stringify(data)
  fn()
  pushHist(pre)
}
function restore(from: string[], to: string[]) {
  const s = from.pop()
  if (!s) return
  to.push(JSON.stringify(data))
  const era = JSON.parse(s)
  // Lo que entonces no existía (el clima, la nota) también vuelve atrás.
  for (const k of Object.keys(data)) if (!(k in era)) delete (data as unknown as Record<string, unknown>)[k]
  Object.assign(data, era)
  if (sel.value && !selObj.value) sel.value = null
}
const undo = () => restore(hist.value, fut.value)
const redo = () => restore(fut.value, hist.value)

// Cambios hechos en los campos del panel lateral: se guarda el estado al entrar al campo.
let fieldPre = ''
const onFieldFocus = () => (fieldPre = JSON.stringify(data))
const onFieldChange = () => fieldPre && pushHist(fieldPre)

// --- Plano -------------------------------------------------------------------

const canvas = ref<InstanceType<typeof PlanCanvas> | null>(null)
const sel = ref<Sel>(null)
const mode = ref<Mode>('select')
const armed = ref<string | null>(null)
const zoneKind = ref<ZoneKind>('bancal')
const amplio = ref(false)
const q = ref('')
const luzF = ref<Luz | 'todas'>('todas')
const grupo = ref('todas')
const showNames = ref(localStorage.getItem('jardin-nombres') === '1')
watch(showNames, (v) => localStorage.setItem('jardin-nombres', v ? '1' : '0'))

const selObj = computed<Plant | Zone | null>(() => {
  const s = sel.value
  if (!s) return null
  return (s.t === 'p' ? data.plants : data.zones).find((o) => o.id === s.id) ?? null
})
const selPlant = computed(() => (sel.value?.t === 'p' ? (selObj.value as Plant | null) : null))
const selZone = computed(() => (sel.value?.t === 'z' ? (selObj.value as Zone | null) : null))
const selDef = computed(() => (selPlant.value ? cat.value.get(selPlant.value.c) ?? null : null))

const palette = computed(() => {
  const g = GRUPOS.find((x) => x.id === grupo.value)
  return settings.value.plants.filter(
    (c) => (luzF.value === 'todas' || c.luz === luzF.value) && (grupo.value !== 'usadas' || result.value.counts[c.id]) && (!g || g.de(c)) && coincide(c, q.value),
  )
})
const gruposVer = computed(() => [{ id: 'todas', n: 'Todas' }, ...(data.plants.length ? [{ id: 'usadas', n: 'En este plano' }] : []), ...GRUPOS])
const TEX: Partial<Record<ZoneKind, Textura>> = { bancal: 'sustrato' }
const muestra = (k: ZoneKind) =>
  k === 'sombra' || k === 'macetero' ? { background: ZK[k].sw } : { backgroundImage: `url(${textura(TEX[k] ?? (k as Textura))})`, backgroundSize: '58px', boxShadow: k === 'bancal' ? 'inset 0 0 0 3px #b98650' : undefined }

// --- Pantallas chicas ------------------------------------------------------------
// Se mide el espacio real del planificador y no la ventana, que puede llevar el menú al lado.

const raiz = ref<HTMLElement | null>(null)
const planEl = ref<HTMLElement | null>(null)
const tira = ref<HTMLElement | null>(null)
const ancho = ref(1500)
const ventana = reactive({ w: window.innerWidth, h: window.innerHeight })
/** Distancia desde arriba de la página hasta el plano: el resto de la pantalla es para él. */
const arriba = ref(220)
/** Paleta en fichas con categorías, en vez de la lista de escritorio. */
const dock = computed(() => ventana.w <= 1400)
const movil = computed(() => ancho.value < 600)
/** El plano arriba y los paneles abajo: celular y tablet vertical. */
const vert = computed(() => movil.value || (ancho.value <= 1000 && ventana.h > ventana.w))
function medir() {
  Object.assign(ventana, { w: window.innerWidth, h: window.innerHeight })
  if (raiz.value) ancho.value = raiz.value.clientWidth
  if (planEl.value && !amplio.value) arriba.value = Math.round(planEl.value.getBoundingClientRect().top + window.scrollY)
}
let medidor: ResizeObserver | null = null
watch(raiz, (el) => {
  medidor?.disconnect()
  if (!el) return
  medidor = new ResizeObserver(medir)
  medidor.observe(el)
})
watch([tab, planEl], () => nextTick(medir))
onMounted(() => window.addEventListener('resize', medir))
onBeforeUnmount(() => {
  window.removeEventListener('resize', medir)
  medidor?.disconnect()
})

/** En la paleta de fichas, "Zonas" es una categoría más. */
const verZonas = ref(false)
watch(loading, () => {
  if (!dock.value) return
  verZonas.value = !data.zones.length
  grupo.value = 'huerto'
})
const categorias = computed(() => [...gruposVer.value.filter((g) => g.id !== 'todas'), gruposVer.value[0]])
function verGrupo(id: string) {
  verZonas.value = false
  grupo.value = id
}
function buscar() {
  // Se busca en todo el catálogo, no solo en la categoría abierta.
  if (dock.value && q.value) verGrupo('todas')
}
watch([grupo, verZonas, q, luzF], () => tira.value?.scrollTo({ left: 0, top: 0 }))

/** En el celular lo elegido se abre en una hoja desde abajo, para no perder de vista el plano. */
const abierta = ref(false)
const haySel = computed(() => !!(selPlant.value ? selDef.value : selZone.value) && (!movil.value || mode.value === 'select'))
watch(() => sel.value?.id, () => (abierta.value = false))
let desdeY = 0, deslizo = false
function asaBaja(e: PointerEvent) {
  desdeY = e.clientY
  deslizo = false
}
function asaSube(e: PointerEvent) {
  const dy = e.clientY - desdeY
  if (Math.abs(dy) < 14) return
  deslizo = true
  if (dy < 0) abierta.value = true
  else if (abierta.value) abierta.value = false
  else sel.value = null
}
function asaToca() {
  if (!deslizo) abierta.value = !abierta.value
  deslizo = false
}

function arm(id: string) {
  if (mode.value === 'place' && armed.value === id) return done()
  armed.value = id
  mode.value = 'place'
  sel.value = null
}
function pickZone(k: ZoneKind) {
  if (mode.value === 'zone' && zoneKind.value === k) return done()
  zoneKind.value = k
  mode.value = 'zone'
  armed.value = null
  sel.value = null
}
function done() {
  mode.value = 'select'
  armed.value = null
}
function onPlace(x: number, y: number) {
  if (!armed.value) return
  const p = { id: uid(), c: armed.value, x, y }
  act(() => data.plants.push(p))
  sel.value = { t: 'p', id: p.id }
}
function onDraw(z: Zone) {
  act(() => data.zones.push(z))
  sel.value = { t: 'z', id: z.id }
  mode.value = 'select'
}
/** Plantas que son de una zona: se mueven, duplican y borran con ella. */
const plantasDe = (z: Zone) =>
  conPlantas(z.k) ? data.plants.filter((p) => enZona(p, z) && (esContenedor(z.k) || !data.zones.some((o) => esContenedor(o.k) && enZona(p, o)))) : []
const red = (v: number) => Math.round(v * 100) / 100

function removeSel() {
  const s = sel.value
  const z = selZone.value
  if (!s) return
  sel.value = null
  act(() => {
    if (s.t === 'p') data.plants = data.plants.filter((x) => x.id !== s.id)
    else {
      // Un bancal se borra con lo que tiene plantado; un macizo deja sus plantas en el jardín.
      const van = new Set(z && esContenedor(z.k) ? plantasDe(z).map((p) => p.id) : [])
      data.plants = data.plants.filter((p) => !van.has(p.id))
      data.zones = data.zones.filter((x) => x.id !== s.id)
      if (van.size) toast(`Se borró con sus ${van.size} plantas. Puedes deshacerlo.`)
    }
  })
}
function duplicateSel() {
  const p = selPlant.value, z = selZone.value
  if (p) {
    const copy = { ...p, id: uid(), x: red(p.x + 0.5), y: red(p.y + 0.3) }
    act(() => data.plants.push(copy))
    sel.value = { t: 'p', id: copy.id }
  } else if (z) {
    // La copia queda al lado, con las mismas plantas, donde haya lugar.
    const der = z.x + z.w * 2 + 0.6 <= data.w || z.y + z.h * 2 + 0.6 > data.h
    const dx = der ? z.w + 0.6 : 0, dy = der ? 0 : z.h + 0.6
    const copy = { ...z, id: uid(), x: red(z.x + dx), y: red(z.y + dy) }
    const ps = plantasDe(z).map((o) => ({ ...o, id: uid(), x: red(o.x + dx), y: red(o.y + dy) }))
    act(() => {
      data.zones.push(copy)
      data.plants.push(...ps)
    })
    sel.value = { t: 'z', id: copy.id }
  }
}
function llenarZona(items: { def: PlantDef; peso: number }[]) {
  const z = selZone.value
  if (!z) return
  const nuevas = llenar(z, items, data, settings.value)
  if (!nuevas.length) return toast('No queda espacio para más: saca algo o agranda la zona.', 'error')
  act(() => data.plants.push(...nuevas))
}
function vaciarZona(id?: string) {
  const z = selZone.value
  if (!z) return
  const van = new Set(plantasDe(z).filter((p) => !id || p.c === id).map((p) => p.id))
  act(() => (data.plants = data.plants.filter((p) => !van.has(p.id))))
}
function formaZona(redondo: boolean) {
  const z = selZone.value
  if (z) act(() => { if (redondo) Object.assign(z, { redondo: true, h: z.w }); else delete z.redondo })
}
function medidaZona(w: number, h: number) {
  const z = selZone.value
  if (z) act(() => Object.assign(z, { w, h }))
}
/** Cambia todas las plantas de una especie por otra. */
function cambiarTodas(de: string, a: string) {
  act(() => data.plants.forEach((p) => { if (p.c === de) p.c = a }))
}

function setSize(key: 'w' | 'h', e: Event) {
  setNum(data, key, e, { min: 1 })
  nextTick(() => canvas.value?.fit())
}

// Imagen de fondo (foto desde arriba o captura satelital)
const fileInput = ref<HTMLInputElement | null>(null)
const uploading = ref(false)
async function onPhoto(e: Event) {
  const file = (e.target as HTMLInputElement).files?.[0]
  if (!file) return
  uploading.value = true
  try {
    const img = await uploadImage(file)
    act(() => (data.foto = img.url))
  } catch (err) {
    toast(err instanceof ApiError ? err.message : 'No se pudo subir la imagen.', 'error')
  } finally {
    uploading.value = false
    ;(e.target as HTMLInputElement).value = ''
  }
}

function onKey(e: KeyboardEvent) {
  if (tab.value !== 'plano' || (e.target as HTMLElement).closest('input, select, textarea')) return
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
    e.preventDefault()
    if (e.shiftKey) redo()
    else undo()
  } else if ((e.key === 'Delete' || e.key === 'Backspace') && sel.value) {
    e.preventDefault()
    removeSel()
  } else if (e.key === 'Escape') {
    if (mode.value === 'select' && !sel.value) amplio.value = false
    done()
    sel.value = null
  }
}
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))

// --- Presupuesto ---------------------------------------------------------------

function onPrice(r: ShopRow, v: number | null) {
  if (r.kind === 'pot') {
    // El precio de un macetero es de ese tamaño y de este proyecto.
    act(() => data.zones.forEach((z) => { if (r.zonas?.includes(z.id)) z.precio = v }))
    return
  }
  if (r.kind === 'plant') {
    const c = settings.value.plants.find((x) => x.id === r.id)
    if (c) c.precio = v
  } else settings.value.mats[r.id as keyof typeof settings.value.mats].precio = v
  saveSettingsSoon()
}
function addExtra() {
  act(() => data.cobros.extras.push({ t: '', m: null }))
}
function removeExtra(i: number) {
  act(() => data.cobros.extras.splice(i, 1))
}
async function copy(text: string, msg: string) {
  try {
    await navigator.clipboard.writeText(text)
    toast(msg)
  } catch {
    toast('No se pudo copiar en este navegador.', 'error')
  }
}
async function printPdf() {
  await spritesListos()
  const prev = document.title
  document.title = tab.value === 'pauta' ? `Cuidados del jardín - ${data.cliente || 'jardín'}` : `Presupuesto ${String(meta.num).padStart(3, '0')} - ${data.cliente || 'jardín'}`
  window.print()
  document.title = prev
}

// --- Pauta de cuidado ----------------------------------------------------------

/** Lo que Caro corrige en la pauta queda en el catálogo, para los próximos clientes. */
function setCui(c: PlantDef, texto: string) {
  c.cui = texto
  saveSettingsSoon()
}
function setRiego(r: Riego, i: number, texto: string) {
  settings.value.riego[r][i] = texto
  saveSettingsSoon()
}
const setClima = (k: ClimaKey) => act(() => (data.clima = k))
const mesHoy = new Date().getMonth() + 1
const tareasHoy = computed(() => tareasDe(data, settings.value, mesHoy))

const siteName = computed(() => session.site?.name ?? '')
</script>

<template>
  <div v-if="loading" class="page loading">Cargando…</div>
  <div v-else ref="raiz" class="jd" :class="['tab-' + tab, { dock, vert, movil }]">
    <header class="jd-head no-print">
      <div class="jd-title">
        <RouterLink to="/jardines" class="back">← Jardines</RouterLink>
        <h1>{{ data.cliente || 'Proyecto sin nombre' }} <span class="muted jd-num">N° {{ String(meta.num).padStart(3, '0') }}</span></h1>
      </div>
      <div class="jd-tabs" role="tablist">
        <button v-for="(l, k) in TABS" :key="k" role="tab" :aria-selected="tab === k" :class="{ on: tab === k }" @click="tab = k">{{ l }}</button>
      </div>
      <div class="jd-meta">
        <select v-model="meta.status" aria-label="Estado del proyecto" class="jd-status">
          <option v-for="(l, k) in STATUS" :key="k" :value="k">{{ l }}</option>
        </select>
        <span class="jd-save" :class="saveState">{{ saveLabel }}</span>
      </div>
    </header>

    <!-- ===================== Plano ===================== -->
    <section v-if="tab === 'plano'" ref="planEl" class="jd-plan" :class="{ amplio }" :style="{ '--arriba': arriba + 'px' }">
      <!-- Paleta en fichas: tablet y celular -->
      <aside v-if="dock" class="jd-pal jd-dock card">
        <div class="dk-busca">
          <input v-model="q" type="search" placeholder="Buscar planta" autocomplete="off" @input="buscar" />
          <select v-model="luzF" aria-label="Luz"><option value="todas">Toda luz</option><option v-for="(l, k) in LUZ" :key="k" :value="k">{{ l }}</option></select>
        </div>
        <div class="dk-cats">
          <button :class="{ on: verZonas }" :aria-pressed="verZonas" @click="verZonas = true">Zonas</button>
          <button v-for="g in categorias" :key="g.id" :class="{ on: !verZonas && grupo === g.id }" :aria-pressed="!verZonas && grupo === g.id" @click="verGrupo(g.id)">{{ g.n }}</button>
        </div>
        <div ref="tira" class="dk-fichas">
          <template v-if="verZonas">
            <button v-for="k in ZONE_KINDS" :key="k" class="ficha" :class="{ on: mode === 'zone' && zoneKind === k }" @click="pickZone(k)">
              <i class="ficha-z" :class="{ redondo: k === 'macetero' }" :style="muestra(k)" /><span>{{ ZK[k].l }}</span>
            </button>
          </template>
          <template v-else>
            <button v-for="c in palette" :key="c.id" class="ficha" :class="{ on: mode === 'place' && armed === c.id }" @click="arm(c.id)">
              <PlantIcon :def="c" :size="46" /><span>{{ c.n }}</span>
              <b v-if="result.counts[c.id]" class="ficha-n">{{ result.counts[c.id] }}</b>
            </button>
            <p v-if="!palette.length" class="muted small dk-nada">Ninguna planta coincide.</p>
          </template>
        </div>
      </aside>

      <aside v-else class="jd-pal card">
        <p class="jd-lbl">Zonas</p>
        <div class="chips">
          <button v-for="k in ZONE_KINDS" :key="k" class="chip" :class="{ on: mode === 'zone' && zoneKind === k }" @click="pickZone(k)">
            <i :class="{ redondo: k === 'macetero' }" :style="muestra(k)" />{{ ZK[k].l }}
          </button>
        </div>
        <p class="jd-lbl">Plantas</p>
        <input v-model="q" type="search" placeholder="Buscar planta" autocomplete="off" />
        <div class="filtros">
          <select v-model="grupo" aria-label="Grupo de plantas"><option v-for="g in gruposVer" :key="g.id" :value="g.id">{{ g.n }}</option></select>
          <select v-model="luzF" aria-label="Luz"><option value="todas">Toda luz</option><option v-for="(l, k) in LUZ" :key="k" :value="k">{{ l }}</option></select>
        </div>
        <div class="plist">
          <button
            v-for="c in palette"
            :key="c.id"
            class="pitem"
            :class="{ on: mode === 'place' && armed === c.id }"
            @click="arm(c.id)"
          >
            <PlantIcon :def="c" :size="38" />
            <span class="pname"><b>{{ c.n }}</b><small>{{ LUZ[c.luz] }} · {{ num(c.d, 2) }} m</small></span>
            <span v-if="result.counts[c.id]" class="pcount"><b class="code">{{ result.codes.get(c.id) }}</b>× {{ result.counts[c.id] }}</span>
          </button>
          <p v-if="!palette.length" class="muted small">Ninguna planta coincide.</p>
          <RouterLink to="/jardines/catalogo" class="small jd-catlink">Editar catálogo</RouterLink>
        </div>
      </aside>

      <div class="jd-stage card">
        <div class="jd-tools">
          <template v-if="!vert">
            <button class="btn small" :class="{ on: mode === 'select' }" @click="done()">Mover</button>
            <button class="btn small" :class="{ on: mode === 'zone' }" @click="pickZone(zoneKind)">Dibujar zona</button>
          </template>
          <button class="btn small" :disabled="!hist.length" aria-label="Deshacer" @click="undo"><svg class="ic" viewBox="0 0 20 20" aria-hidden="true"><path d="M7.5 4 3.5 8l4 4M4 8h7.5a4.5 4.5 0 0 1 0 9H9" /></svg><span>Deshacer</span></button>
          <button class="btn small" :disabled="!fut.length" aria-label="Rehacer" @click="redo"><svg class="ic" viewBox="0 0 20 20" aria-hidden="true"><path d="m12.5 4 4 4-4 4M16 8H8.5a4.5 4.5 0 0 0 0 9H11" /></svg><span>Rehacer</span></button>
          <span class="sp" />
          <template v-if="sel && !movil">
            <button class="btn small" @click="duplicateSel">Duplicar</button>
            <button class="btn small danger" @click="removeSel">Borrar</button>
          </template>
          <button v-if="!movil" class="btn small" @click="verAno"><svg viewBox="0 0 20 20" width="11" height="11" aria-hidden="true"><path d="M5 2.5v15l12-7.5z" fill="currentColor" /></svg> Ver el año</button>
          <button class="btn small" :class="{ on: showNames }" :aria-pressed="showNames" @click="showNames = !showNames">Nombres</button>
          <button class="btn small" aria-label="Encuadrar" title="Ver el terreno completo" @click="canvas?.fit()"><svg class="ic" viewBox="0 0 20 20" aria-hidden="true"><path d="M3 7V3h4M13 3h4v4M17 13v4h-4M7 17H3v-4M7.5 7.5h5v5h-5z" /></svg><span>Encuadrar</span></button>
          <button class="btn small" :class="{ on: amplio }" :aria-pressed="amplio" :aria-label="amplio ? 'Achicar' : 'Ampliar'" :title="amplio ? 'Volver al panel' : 'Usar toda la pantalla'" @click="amplio = !amplio">
            <svg class="ic" viewBox="0 0 20 20" aria-hidden="true"><path :d="amplio ? 'M16.5 3.5 12 8M12 4v4h4M3.5 16.5 8 12M4 12h4v4' : 'm11.5 8.5 5-5M12 3.5h4.5V8M8.5 11.5l-5 5M3.5 12v4.5H8'" /></svg><span>{{ amplio ? 'Achicar' : 'Ampliar' }}</span>
          </button>
        </div>
        <div class="jd-canvas">
          <PlanCanvas
            ref="canvas"
            :data="data"
            :settings="settings"
            :sel="sel"
            :mode="mode"
            :armed="armed"
            :zone-kind="zoneKind"
            :warn-ids="warnIds"
            :show-names="showNames"
            @select="sel = $event"
            @commit="pushHist"
            @place="onPlace"
            @draw="onDraw"
          />
          <div v-if="mode !== 'select'" class="jd-hint">
            <span v-if="mode === 'place'">Toca el plano para plantar <b>{{ cat.get(armed!)?.n }}</b></span>
            <span v-else-if="zoneKind === 'macetero'">Toca donde va el <b>macetero</b></span>
            <span v-else>Arrastra para dibujar: <b>{{ ZK[zoneKind].n.toLowerCase() }}</b></span>
            <button class="btn small" @click="done()">Listo</button>
          </div>
        </div>
      </div>

      <!-- Lo elegido: al lado en pantallas grandes, en una hoja inferior en el celular -->
      <aside v-if="haySel" class="jd-insp card" :class="{ hoja: movil, abierta }" @focusin="onFieldFocus" @change="onFieldChange">
        <div v-if="movil" class="hoja-top" @pointerdown="asaBaja" @pointerup="asaSube">
          <button class="hoja-asa" :aria-expanded="abierta" @click="asaToca">
            <PlantIcon v-if="selDef" :key="selDef.id" :def="selDef" :size="44" ya />
            <i v-else-if="selZone" class="ficha-z" :class="{ redondo: selZone.redondo }" :style="muestra(selZone.k)" />
            <span class="hoja-n"><b>{{ selDef ? selDef.n : ZK[selZone!.k].n }}</b>
              <small>{{ abierta ? 'Bajar' : selDef ? 'Ver ficha' : conPlantas(selZone!.k) ? 'Llenar y medidas' : 'Ver medidas' }}
                <svg class="ic" :class="{ abajo: abierta }" viewBox="0 0 20 20" aria-hidden="true"><path d="m5 12.5 5-5 5 5" /></svg></small></span>
          </button>
          <button class="btn small" @click="duplicateSel">Duplicar</button>
          <button class="btn small danger" @click="removeSel">Borrar</button>
          <button class="icon-btn" aria-label="Cerrar" @click="sel = null">×</button>
        </div>
        <div v-show="!movil || abierta" class="insp-cuerpo">
        <template v-if="selPlant && selDef">
          <PlantaFicha :def="selDef" />
          <label class="field compact" style="margin-top: 0.875rem"><span class="label">Cambiar esta por</span>
            <select v-model="selPlant.c"><option v-for="c in settings.plants" :key="c.id" :value="c.id">{{ c.n }}</option></select>
          </label>
          <label v-if="result.counts[selDef.id] > 1" class="field compact"><span class="label">Cambiar las {{ result.counts[selDef.id] }} por</span>
            <select :value="selDef.id" @change.stop="cambiarTodas(selDef.id, ($event.target as HTMLSelectElement).value)"><option v-for="c in settings.plants" :key="c.id" :value="c.id">{{ c.n }}</option></select>
          </label>
          <div v-if="!movil" class="jd-row">
            <button class="btn small" @click="duplicateSel">Duplicar</button>
            <button class="btn small danger" @click="removeSel">Borrar</button>
            <button class="btn small ghost" @click="sel = null">Cerrar</button>
          </div>
        </template>

        <ZonaPanel
          v-else-if="selZone"
          :key="selZone.id"
          :z="selZone"
          :data="data"
          :settings="settings"
          @llenar="llenarZona"
          @vaciar="vaciarZona"
          @forma="formaZona"
          @medida="medidaZona"
          @borrar="removeSel"
          @duplicar="duplicateSel"
          @cerrar="sel = null"
        />
        </div>
      </aside>

      <aside v-if="movil ? !amplio : !haySel" class="jd-insp card" @focusin="onFieldFocus" @change="onFieldChange">
          <p class="jd-lbl">Proyecto</p>
          <label class="field compact"><span class="label">Cliente</span><input v-model="data.cliente" /></label>
          <label class="field compact"><span class="label">Dirección</span><input v-model="data.dir" /></label>
          <div class="two">
            <label class="field compact"><span class="label">Ancho (m)</span><input type="number" step="any" inputmode="decimal" :value="data.w" @change="setSize('w', $event)" /></label>
            <label class="field compact"><span class="label">Largo (m)</span><input type="number" step="any" inputmode="decimal" :value="data.h" @change="setSize('h', $event)" /></label>
          </div>
          <div class="est">
            <p class="muted small">Mano de obra estimada</p>
            <p class="jd-big">{{ money(result.lab) }}</p>
            <p class="muted small">≈ {{ num(result.hours) }} h · {{ result.nPlants }} plantas · {{ num(result.workArea) }} m² de zonas</p>
            <button class="as-link small" @click="tab = 'presupuesto'">Ver presupuesto →</button>
          </div>
          <template v-if="tareasHoy.length">
            <p class="jd-lbl">Este mes, {{ MESES[mesHoy - 1] }}</p>
            <ul class="hoy"><li v-for="t in tareasHoy.slice(0, 3)" :key="t.t"><b>{{ t.t }}</b><template v-if="t.plantas.length">: {{ t.plantas.slice(0, 4).map((c) => c.n).join(', ') }}{{ t.plantas.length > 4 ? '…' : '' }}</template></li></ul>
            <button class="as-link small" @click="tab = 'ano'">Ver todo el año →</button>
          </template>
          <p class="jd-lbl">Avisos</p>
          <div v-if="warns.length" class="warns">
            <button v-for="(w, i) in warns" :key="i" @click="sel = { t: 'p', id: w.id }">{{ w.t }}</button>
          </div>
          <p v-else class="muted small">Todo en orden: cada planta está en su luz y con espacio para crecer.</p>
          <p class="jd-lbl">Foto o vista satelital de fondo</p>
          <input ref="fileInput" type="file" accept="image/*" hidden @change="onPhoto" />
          <div class="jd-row">
            <button class="btn small" :disabled="uploading" @click="fileInput?.click()">{{ uploading ? 'Subiendo…' : data.foto ? 'Cambiar imagen' : 'Subir imagen' }}</button>
            <button v-if="data.foto" class="btn small ghost" @click="act(() => (data.foto = null))">Quitar</button>
          </div>
          <label v-if="data.foto" class="field compact" style="margin-top: 0.5rem"><span class="label">Transparencia</span>
            <input v-model.number="data.fotoOp" type="range" min="0.1" max="1" step="0.05" class="range" />
          </label>
          <p v-else class="muted small">Saca una foto desde arriba o una captura del mapa satelital y dibuja encima.</p>
          <div class="jd-row jd-danger">
            <button class="as-link small danger" @click="removeProject">Eliminar proyecto</button>
          </div>
      </aside>
    </section>

    <!-- ===================== Presupuesto ===================== -->
    <section v-else-if="tab === 'presupuesto'" class="jd-bud">
      <BudgetDoc :data="data" :settings="settings" :calc="result" :num="meta.num" :site-name="siteName" @price="onPrice" />
      <aside class="jd-side no-print" @focusin="onFieldFocus" @change="onFieldChange">
        <div class="card side-card">
          <h2>Enviar</h2>
          <button class="btn primary" @click="printPdf">Descargar PDF</button>
          <div class="jd-row">
            <button class="btn small" @click="copy(waText(data, result), 'Copiado: pégalo en WhatsApp')">Copiar para WhatsApp</button>
            <button class="btn small" @click="copy(xlsText(data, result, meta.num), 'Copiado: pégalo en una hoja de Excel')">Copiar para Excel</button>
          </div>
          <p class="muted small">PDF: en la ventana de impresión elige «Guardar como PDF».</p>
        </div>
        <div class="card side-card">
          <h2>Tarifas de este proyecto</h2>
          <div class="two">
            <label class="field compact"><span class="label">Valor hora</span><input type="number" inputmode="numeric" :value="data.cobros.hora" @change="setNum(data.cobros, 'hora', $event)" /></label>
            <label class="field compact"><span class="label">Horas por jornada</span><input type="number" inputmode="numeric" :value="data.cobros.jornada" @change="setNum(data.cobros, 'jornada', $event, { min: 1 })" /></label>
          </div>
          <label class="field compact"><span class="label">Visita y diseño</span><input type="number" inputmode="numeric" :value="data.cobros.visita" @change="setNum(data.cobros, 'visita', $event)" /></label>
          <label class="switch"><input v-model="data.cobros.visitaPagada" type="checkbox" /><span class="switch-track" /><span class="label">La visita ya está pagada</span></label>
          <label class="field compact">
            <span class="label">Plantación</span>
            <input type="number" inputmode="numeric" :placeholder="`Calculado: ${Math.round(result.auto)}`" :value="data.cobros.labOverride ?? ''" @change="setNum(data.cobros, 'labOverride', $event, { nullable: true })" />
            <span class="help">Vacío = calculado desde el plano ({{ money(result.auto) }}).</span>
          </label>
          <label class="field compact"><span class="label">Traslado</span><input type="number" inputmode="numeric" :value="data.cobros.traslado" @change="setNum(data.cobros, 'traslado', $event)" /></label>
          <details class="advanced">
            <summary>Cómo se calcula la plantación</summary>
            <dl class="kv">
              <dt>Plantar {{ result.nPlants }} plantas</dt><dd>{{ result.minP }} min</dd>
              <template v-for="(m, k) in result.mins" :key="k">
                <template v-if="m">
                  <dt>{{ ZK[k].n }}: {{ settings.zmin[k] }} min por {{ k === 'macetero' ? 'unidad' : 'm²' }}</dt><dd>{{ Math.round(m) }} min</dd>
                </template>
              </template>
              <dt><b>Total</b></dt><dd><b>{{ num(result.hours) }} h × {{ money(data.cobros.hora) }}</b></dd>
            </dl>
            <p class="muted small">Los minutos por planta y por m² se ajustan en el <RouterLink to="/jardines/catalogo">catálogo</RouterLink>.</p>
          </details>
        </div>
        <div class="card side-card">
          <h2>Otros cobros</h2>
          <div v-for="(x, i) in data.cobros.extras" :key="i" class="xrow">
            <input v-model="x.t" placeholder="Ej: retiro de escombros" />
            <input type="number" inputmode="numeric" placeholder="Monto" :value="x.m ?? ''" @change="setNum(x, 'm', $event, { nullable: true })" />
            <button class="icon-btn" aria-label="Quitar" @click="removeExtra(i)">×</button>
          </div>
          <button class="btn small" style="align-self: flex-start" @click="addExtra">+ Agregar cobro</button>
          <label class="switch"><input v-model="data.cobros.mant" type="checkbox" /><span class="switch-track" /><span class="label">Ofrecer mantención mensual</span></label>
          <label v-if="data.cobros.mant" class="field compact"><span class="label">Mantención por mes</span><input type="number" inputmode="numeric" :value="data.cobros.mantMonto" @change="setNum(data.cobros, 'mantMonto', $event)" /></label>
          <label class="field compact"><span class="label">Condiciones</span><textarea v-model="data.cobros.cond" rows="5" /></label>
        </div>
      </aside>
    </section>

    <!-- ===================== El año ===================== -->
    <AnoView v-if="tab === 'ano'" :data="data" :settings="settings" :tocar="tocarAno" @clima="setClima" />

    <!-- ===================== Pauta de cuidado ===================== -->
    <section v-if="tab === 'pauta'" class="jd-bud">
      <PautaDoc :data="data" :settings="settings" :site-name="siteName" @cui="setCui" @riego="setRiego" />
      <aside class="jd-side no-print" @focusin="onFieldFocus" @change="onFieldChange">
        <div class="card side-card">
          <h2>Enviar</h2>
          <button class="btn primary" @click="printPdf">Descargar PDF</button>
          <div class="jd-row"><button class="btn small" @click="copy(pautaTexto(data, settings, mesHoy), 'Copiado: pégalo en WhatsApp')">Copiar este mes para WhatsApp</button></div>
          <p class="muted small">PDF: en la ventana de impresión elige «Guardar como PDF».</p>
        </div>
        <div class="card side-card">
          <h2>Mensaje para el cliente</h2>
          <label class="field compact"><span class="label">Aparece al inicio</span><textarea v-model="data.nota" rows="6" placeholder="Ej: Qué gusto haber hecho este huerto juntos. Los primeros dos meses son los más importantes…" /></label>
        </div>
        <div class="card side-card">
          <h2>Corregir los textos</h2>
          <p class="muted small">Toca el riego o los cuidados de una planta y escribe encima. El cambio queda en el catálogo y sirve para todos los clientes.</p>
        </div>
      </aside>
    </section>
  </div>
</template>

<style scoped>
.jd { max-width: 1500px; margin: 0 auto; }
.jd-head { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 0.75rem 1.25rem; margin-bottom: 1rem; }
.jd-title { margin-right: auto; min-width: 0; }
.jd-title .back { margin-bottom: 0.25rem; }
.jd-title h1 { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.jd-num { font-size: 1rem; font-weight: 500; }
.jd-tabs { display: flex; gap: 2px; padding: 3px; background: var(--line); border-radius: 10px; }
.jd-tabs button { min-height: 38px; padding: 0 1rem; border: 0; border-radius: 8px; background: transparent; font: inherit; font-weight: 550; color: var(--muted); cursor: pointer; }
.jd-tabs button.on { background: var(--surface); color: var(--ink); box-shadow: var(--shadow); }
.jd-meta { display: flex; align-items: center; gap: 0.75rem; }
.jd-status { width: auto; min-height: 42px; }
.jd-save { font-size: 0.85rem; color: var(--muted); white-space: nowrap; }
.jd-save.dirty, .jd-save.saving { color: var(--warn); }
.jd-save.error, .jd-save.conflict { color: var(--danger); font-weight: 600; }

.jd-plan { display: grid; grid-template-columns: 236px minmax(0, 1fr) 296px; gap: 0.75rem; height: max(540px, calc(100vh - 10rem)); }
.jd-pal, .jd-insp { position: relative; overflow-y: auto; padding: 1rem; }
.jd-plan.amplio { position: fixed; inset: 0; z-index: 40; height: auto; padding: 0.625rem; background: var(--bg); }
.filtros { display: grid; grid-template-columns: 1.3fr 1fr; gap: 0.375rem; margin-top: 0.5rem; }
.filtros select { min-height: 38px; padding: 0 0.5rem; font-size: 0.875rem; }
.hoy { display: grid; gap: 0.25rem; margin: 0 0 0.25rem; padding-left: 1.1rem; font-size: 0.875rem; line-height: 1.4; }
.jd-lbl { margin: 1rem 0 0.375rem; font-size: 0.8rem; font-weight: 600; color: var(--muted); }
.jd-lbl:first-child { margin-top: 0; }
.chips { display: flex; flex-wrap: wrap; gap: 0.375rem; }
.chip { display: inline-flex; align-items: center; gap: 0.375rem; min-height: 34px; padding: 0 0.7rem 0 0.4rem; border: 1px solid var(--line-strong); border-radius: 999px; background: var(--surface); font: inherit; font-size: 0.875rem; cursor: pointer; color: var(--ink); }
.chip.on { background: var(--accent); border-color: var(--accent); color: var(--accent-ink); }
.chip i { flex: none; width: 18px; height: 18px; border-radius: 5px; background-position: center; }
.chip i.redondo { border-radius: 50%; box-shadow: inset 0 0 0 3px #c56a45, inset 0 0 0 9px #4b3527; }
.plist { display: grid; gap: 2px; margin-top: 0.5rem; }
.pitem { display: grid; grid-template-columns: 38px minmax(0, 1fr) auto; align-items: center; gap: 0.625rem; min-height: 50px; padding: 0.25rem 0.5rem; border: 1px solid transparent; border-radius: 10px; background: transparent; text-align: left; font: inherit; color: var(--ink); cursor: pointer; }
.pitem:hover { background: var(--bg); }
.pitem.on { background: var(--accent-soft); border-color: var(--accent); }
.pname b { display: block; font-weight: 600; font-size: 0.95rem; line-height: 1.2; }
.pname small { color: var(--muted); font-size: 0.8rem; }
.pcount { display: inline-flex; align-items: center; gap: 0.25rem; font-size: 0.8rem; color: var(--muted); font-variant-numeric: tabular-nums; white-space: nowrap; }
.code { display: inline-grid; place-items: center; min-width: 20px; height: 20px; padding: 0 4px; border: 1.5px solid #17321f; border-radius: 999px; background: #fff; color: #17321f; font-size: 0.72rem; font-weight: 700; }
.jd-catlink { margin: 0.75rem 0.5rem 0; }

.jd-stage { display: flex; flex-direction: column; min-height: 0; overflow: hidden; }
.jd-tools { display: flex; flex-wrap: wrap; gap: 0.375rem; padding: 0.5rem; border-bottom: 1px solid var(--line); }
.jd-tools .sp { flex: 1; }
.btn.on { background: var(--accent-soft); border-color: var(--accent); color: var(--accent); }
.jd-canvas { position: relative; flex: 1; min-height: 0; background: #f7f8f1; }
.jd-hint { position: absolute; top: 0.75rem; left: 50%; transform: translateX(-50%); display: flex; align-items: center; gap: 0.75rem; width: max-content; max-width: calc(100% - 1.5rem); padding: 0.375rem 0.375rem 0.375rem 1rem; border-radius: 999px; background: #17321f; color: #f1f4e8; box-shadow: 0 6px 20px rgb(0 0 0 / 0.2); font-size: 0.95rem; }
.jd-hint .btn { background: #d6ee6e; border-color: #d6ee6e; color: #17321f; }

.jd-h { font-size: 1.4rem; }
.jd-big { margin: 0.25rem 0 0.5rem; font-size: 1.75rem; font-weight: 700; font-variant-numeric: tabular-nums; letter-spacing: -0.02em; }
.kv { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 0.25rem 0.75rem; margin: 0.75rem 0; font-size: 0.9rem; }
.kv dt { color: var(--muted); }
.kv dd { margin: 0; text-align: right; font-variant-numeric: tabular-nums; }
.two { display: grid; grid-template-columns: 1fr 1fr; gap: 0.5rem; }
.jd-insp .field, .jd-side .field { margin-bottom: 0.625rem; }
.jd-row { display: flex; flex-wrap: wrap; gap: 0.375rem; margin-top: 0.5rem; }
.jd-danger { margin-top: 1.5rem; padding-top: 0.75rem; border-top: 1px solid var(--line); }
.est { background: var(--accent-soft); border-radius: 10px; padding: 0.75rem 0.875rem; margin-top: 0.25rem; }
.est p { margin: 0; }
.warns { display: grid; gap: 0.375rem; }
.warns button { text-align: left; border: 0; background: var(--warn-soft); color: var(--warn); padding: 0.625rem 0.75rem; border-radius: 8px; cursor: pointer; font: inherit; font-size: 0.875rem; line-height: 1.35; }
.range { padding: 0 !important; border: 0 !important; box-shadow: none !important; }

.jd-bud { display: grid; grid-template-columns: minmax(0, 1fr) 330px; gap: 1.5rem; align-items: start; max-width: 1200px; }
.jd-side { position: sticky; top: 1rem; display: flex; flex-direction: column; gap: 1rem; }
.jd-side h2 { font-size: 1rem; }
.xrow { display: grid; grid-template-columns: minmax(0, 1fr) 100px 34px; gap: 0.375rem; align-items: center; }

.ic { flex: none; width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
.jd:not(.dock) .jd-tools .ic { display: none; }
.dock .jd-tools .ic + span { display: none; }
.dock .jd-tools .btn { min-height: 38px; }
.dock .jd-tools .btn:has(.ic) { width: 40px; padding: 0; }

/* Paleta en fichas */
.jd-dock { display: flex; flex-direction: column; gap: 0.5rem; padding: 0.75rem; overflow: hidden; }
.dk-busca { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 0.375rem; }
.dk-busca input, .dk-busca select { min-height: 40px; padding: 0 0.625rem; font-size: 1rem; }
.dk-busca select { width: 6.5rem; }
.dk-cats { flex: none; display: flex; gap: 0.25rem; margin: 0 -0.75rem; padding: 0 0.75rem; overflow-x: auto; scrollbar-width: none; }
.dk-cats button { flex: none; min-height: 36px; padding: 0 0.75rem; border: 0; border-radius: 999px; background: var(--bg); color: var(--ink); font: inherit; font-size: 0.875rem; font-weight: 550; white-space: nowrap; cursor: pointer; }
.dk-cats button.on { background: var(--accent); color: var(--accent-ink); }
.dk-fichas { flex: 1; min-height: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(78px, 1fr)); align-content: start; gap: 0.25rem; margin: 0 -0.375rem -0.75rem; padding: 0 0.375rem 0.75rem; overflow-y: auto; overscroll-behavior: contain; }
.ficha { position: relative; display: flex; flex-direction: column; align-items: center; gap: 0.25rem; min-width: 0; min-height: 88px; padding: 0.375rem 0.25rem; border: 1px solid transparent; border-radius: 12px; background: transparent; color: var(--ink); font: inherit; cursor: pointer; }
.ficha > span:not(.plant-icon) { flex: none; display: -webkit-box; max-width: 100%; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 2; font-size: 0.78rem; line-height: 1.15; text-align: center; overflow-wrap: break-word; }
.ficha.on { background: var(--accent-soft); border-color: var(--accent); }
.ficha-z { flex: none; display: block; width: 46px; height: 46px; border-radius: 10px; background-position: center; }
.ficha-z.redondo { border-radius: 50%; }
.ficha .ficha-z.redondo { box-shadow: inset 0 0 0 5px #c56a45, inset 0 0 0 30px #4b3527; }
.ficha-n { position: absolute; top: 2px; right: 4px; min-width: 20px; padding: 0 5px; border-radius: 999px; background: #17321f; color: #fff; font-size: 0.7rem; line-height: 20px; text-align: center; }
.dk-nada { grid-column: 1 / -1; margin: 0.5rem; white-space: nowrap; }
@media (hover: hover) { .ficha:not(.on):hover { background: var(--bg); } }

/* Laptop y tablet horizontal: plantas y detalle apilados a la derecha. */
.dock .jd-plan { grid-template-columns: minmax(0, 1fr) 296px; grid-template-rows: minmax(0, 1fr) minmax(0, 1fr); }
.dock .jd-stage { grid-column: 1; grid-row: 1 / 3; }
.dock .jd-pal { grid-column: 2; grid-row: 1; }
.dock .jd-insp { grid-column: 2; grid-row: 2; }

/* Tablet vertical: todo en una pantalla, con el plano arriba y los dos paneles debajo. */
.vert .jd-plan { grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr); grid-template-rows: minmax(0, 1fr) minmax(280px, 36%); height: max(700px, calc(100svh - var(--arriba) - 1rem)); }
.vert .jd-stage { grid-column: 1 / -1; grid-row: 1; }
.vert .jd-pal { grid-column: 1; grid-row: 2; }
.vert .jd-insp { grid-column: 2; grid-row: 2; }
.jd-plan.amplio { height: auto !important; }

/* Celular: plano y tira de plantas en la primera pantalla; el proyecto, más abajo. */
.movil .jd-head { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 0.25rem 0.75rem; margin-bottom: 0.75rem; }
.movil .jd-title { display: contents; }
.movil .jd-title .back { grid-area: 1 / 1; align-self: center; margin: 0; }
.movil .jd-title h1 { grid-area: 2 / 1 / 3 / 3; font-size: 1.5rem; }
.movil .jd-meta { grid-area: 1 / 2; flex-direction: row-reverse; gap: 0.5rem; }
.movil .jd-status { min-height: 38px; }
.movil .jd-tabs { grid-area: 3 / 1 / 4 / 3; margin-top: 0.25rem; }
.movil .jd-tabs button { flex: 1 1 auto; padding: 0 0.375rem; font-size: 0.92rem; white-space: nowrap; }
.movil .jd-plan { display: flex; flex-direction: column; height: auto; }
.movil .jd-stage { order: -1; flex: none; height: max(300px, calc(100svh - var(--arriba) - 224px - 1.5rem)); }
.movil .jd-pal { flex: none; }
.movil .jd-insp:not(.hoja) { overflow: visible; }
.movil .jd-plan.amplio { padding: 0; gap: 0; }
.movil .amplio .jd-stage { flex: 1; height: auto; border: 0; border-radius: 0; }
.movil .amplio .jd-pal { border-width: 1px 0 0; border-radius: 0; padding-bottom: calc(0.75rem + env(safe-area-inset-bottom)); }
.movil .dk-fichas { flex: none; grid-template-columns: none; grid-auto-flow: column; grid-auto-columns: 76px; margin: 0 -0.75rem; padding: 0 0.75rem; overflow: auto hidden; scrollbar-width: none; }

.hoja { position: fixed; inset: auto 0 0; z-index: 35; display: flex; flex-direction: column; max-height: 60svh; padding: 0 0 env(safe-area-inset-bottom); overflow: hidden; border-width: 1px 0 0; border-radius: 18px 18px 0 0; box-shadow: 0 -10px 32px rgb(15 40 25 / 0.22); animation: hoja 0.22s ease-out; }
@keyframes hoja { from { transform: translateY(100%); } }
.hoja-top { position: relative; flex: none; display: flex; align-items: center; gap: 0.375rem; padding: 1.125rem 0.5rem 0.75rem 1rem; touch-action: none; }
.hoja-top::before { content: ''; position: absolute; top: 7px; left: 50%; width: 40px; height: 4px; margin-left: -20px; border-radius: 4px; background: var(--line-strong); opacity: 0.6; }
.hoja-asa { flex: 1; min-width: 0; display: flex; align-items: center; gap: 0.625rem; padding: 0; border: 0; background: none; color: var(--ink); font: inherit; text-align: left; cursor: pointer; }
.hoja-asa .ficha-z { width: 40px; height: 40px; }
.hoja-n { min-width: 0; }
.hoja-n b { display: block; overflow: hidden; font-size: 1.05rem; line-height: 1.2; text-overflow: ellipsis; white-space: nowrap; }
.hoja-n small { white-space: nowrap; display: flex; align-items: center; gap: 0.125rem; color: var(--accent); font-size: 0.8rem; line-height: 1.25; }
.hoja-n .ic { width: 14px; height: 14px; }
.hoja-n .abajo { transform: rotate(180deg); }
.hoja .insp-cuerpo { overflow-y: auto; overscroll-behavior: contain; padding: 0.25rem 1rem 1.25rem; }
/* El nombre y los botones ya están en la cabecera de la hoja. */
.hoja :deep(.fi-dib), .hoja :deep(.fi h2), .hoja :deep(.zp-top h2), .hoja :deep(.acc) { display: none; }
.hoja :deep(.fi-top) { grid-template-columns: 1fr; }
.hoja :deep(.usos) { grid-template-columns: 1fr 1fr; column-gap: 0.75rem; }
.hoja :deep(.usos li) { grid-template-columns: 22px minmax(0, 1fr) auto 26px; gap: 0.25rem; min-height: 38px; font-size: 0.85rem; line-height: 1.1; }

@media (max-width: 900px) {
  .jd-bud { grid-template-columns: minmax(0, 1fr); gap: 1rem; }
  /* Enviar va primero: el documento es largo. */
  .jd-side { display: contents; }
  .jd-side > :first-child { order: -1; }
}
@media (prefers-reduced-motion: reduce) { .hoja { animation: none; } }
</style>

<style>
/* En tablet el menú del panel se recoge mientras se trabaja en un jardín, igual que en el celular. */
@media (min-width: 761px) and (max-width: 1024px) {
  body:has(.jd) .shell { grid-template-columns: minmax(0, 1fr); grid-template-rows: auto 1fr; }
  body:has(.jd) .topbar { display: flex; align-items: center; gap: 0.5rem; position: sticky; top: 0; z-index: 30; padding: 0.375rem 1rem; background: var(--deep); }
  body:has(.jd) .topbar .icon-btn { width: 44px; height: 44px; color: #fff; }
  body:has(.jd) .topbar .brand { font-size: 1.1rem; --atilio-line: var(--deep-ink); }
  body:has(.jd) .topbar .brand-mark { width: 32px; height: 36px; }
  body:has(.jd) .sidebar { display: none; }
  body:has(.jd) .menu-open .sidebar, body:has(.jd) .menu-open.shell .sidebar { display: flex; position: fixed; inset: 56px auto 0 0; z-index: 46; width: 280px; height: auto; box-shadow: 0 10px 40px rgb(0 0 0 / 0.3); }
  body:has(.jd) .brand-side { display: none; }
  body:has(.jd) .main { padding: 1.25rem 1.5rem 2rem; }
  body:has(.jd.tab-plano) .main { padding-bottom: 1rem; }
}
/* El PDF es la impresión del presupuesto: se oculta todo el panel menos el documento. */
@media print {
  @page { margin: 14mm; }
  .sidebar, .topbar, .toasts, .no-print { display: none !important; }
  .shell { display: block !important; }
  .main { padding: 0 !important; }
  .jd-bud { display: block !important; }
  body { background: #fff !important; }
}
</style>
