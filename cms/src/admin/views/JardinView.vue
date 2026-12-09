<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import {
  LUZ, RIEGO, STATUS, ZK, ZONE_KINDS, calc as calcProject, money, num, uid, warnings as projectWarnings, waText, xlsText,
  type Luz, type Plant, type Project, type ProjectData, type ShopRow, type Status, type Zone, type ZoneKind,
} from '../../shared/jardin.ts'
import { api, ApiError } from '../api.ts'
import BudgetDoc from '../jardin/BudgetDoc.vue'
import PlanCanvas, { type Mode, type Sel } from '../jardin/PlanCanvas.vue'
import PlantIcon from '../jardin/PlantIcon.vue'
import { garden, loadSettings, saveSettingsSoon } from '../jardin/settings.ts'
import { session, toast } from '../store.ts'
import { uploadImage } from '../upload.ts'

const route = useRoute()
const router = useRouter()
const projectId = String(route.params.id)

const loading = ref(true)
const data = reactive({}) as ProjectData
const meta = reactive({ num: 1, status: 'borrador' as Status, version: 0 })
const tab = ref<'plano' | 'presupuesto'>(route.query.vista === 'presupuesto' ? 'presupuesto' : 'plano')
watch(tab, (v) => router.replace({ query: v === 'plano' ? {} : { vista: v } }))

const settings = computed(() => garden.settings)
const result = computed(() => calcProject(data, settings.value))
const warns = computed(() => projectWarnings(data, settings.value))
const warnIds = computed(() => new Set(warns.value.map((w) => w.id)))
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
  const sentVersion = meta.version
  try {
    const { project } = await api.put<{ project: Project }>(`/jardines/${projectId}`, { data, status: meta.status, version: sentVersion })
    meta.version = project.version
    // Si hubo cambios mientras se guardaba, se vuelve a guardar.
    saveState.value = JSON.stringify(project.data) === JSON.stringify(data) ? 'saved' : 'dirty'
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
  Object.assign(data, JSON.parse(s))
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
const zoneKind = ref<ZoneKind>('macizo')
const q = ref('')
const luzF = ref<Luz | 'todas'>('todas')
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

const palette = computed(() =>
  settings.value.plants.filter(
    (c) => (luzF.value === 'todas' || c.luz === luzF.value) && (!q.value || `${c.n} ${c.sci}`.toLowerCase().includes(q.value.toLowerCase())),
  ),
)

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
function removeSel() {
  const s = sel.value
  if (!s) return
  sel.value = null
  act(() => {
    if (s.t === 'p') data.plants = data.plants.filter((x) => x.id !== s.id)
    else data.zones = data.zones.filter((x) => x.id !== s.id)
  })
}
function duplicateSel() {
  const o = selObj.value
  const s = sel.value
  if (!o || !s) return
  const step = s.t === 'p' ? 0.5 : 1
  const copy = { ...o, id: uid(), x: Math.round((o.x + step) * 100) / 100, y: Math.round((o.y + step * 0.6) * 100) / 100 }
  act(() => (s.t === 'p' ? data.plants.push(copy as Plant) : data.zones.push(copy as Zone)))
  sel.value = { t: s.t, id: copy.id }
}

/** Lee un número de un campo; si viene vacío o raro deja el valor anterior. */
function setNum(target: object, key: string, e: Event, opts: { min?: number; nullable?: boolean } = {}) {
  const obj = target as Record<string, unknown>
  const raw = (e.target as HTMLInputElement).value.trim()
  const v = parseFloat(raw.replace(',', '.'))
  if (!raw && opts.nullable) obj[key] = null
  else if (!isNaN(v)) obj[key] = Math.max(opts.min ?? 0, v)
  else (e.target as HTMLInputElement).value = String(obj[key] ?? '')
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
    done()
    sel.value = null
  }
}
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))

// --- Presupuesto ---------------------------------------------------------------

function onPrice(r: ShopRow, v: number | null) {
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
function printPdf() {
  const prev = document.title
  document.title = `Presupuesto ${String(meta.num).padStart(3, '0')} - ${data.cliente || 'jardín'}`
  window.print()
  document.title = prev
}
const siteName = computed(() => session.site?.name ?? '')
</script>

<template>
  <div v-if="loading" class="page loading">Cargando…</div>
  <div v-else class="jd" :class="'tab-' + tab">
    <header class="jd-head no-print">
      <div class="jd-title">
        <RouterLink to="/jardines" class="back">← Jardines</RouterLink>
        <h1>{{ data.cliente || 'Proyecto sin nombre' }} <span class="muted jd-num">N° {{ String(meta.num).padStart(3, '0') }}</span></h1>
      </div>
      <div class="jd-tabs" role="tablist">
        <button role="tab" :aria-selected="tab === 'plano'" :class="{ on: tab === 'plano' }" @click="tab = 'plano'">Plano</button>
        <button role="tab" :aria-selected="tab === 'presupuesto'" :class="{ on: tab === 'presupuesto' }" @click="tab = 'presupuesto'">Presupuesto</button>
      </div>
      <div class="jd-meta">
        <select v-model="meta.status" aria-label="Estado del proyecto" class="jd-status">
          <option v-for="(l, k) in STATUS" :key="k" :value="k">{{ l }}</option>
        </select>
        <span class="jd-save" :class="saveState">{{ saveLabel }}</span>
      </div>
    </header>

    <!-- ===================== Plano ===================== -->
    <section v-if="tab === 'plano'" class="jd-plan">
      <aside class="jd-pal card">
        <p class="jd-lbl">Zonas</p>
        <div class="chips">
          <button v-for="k in ZONE_KINDS" :key="k" class="chip" :class="{ on: mode === 'zone' && zoneKind === k }" @click="pickZone(k)">
            <i :style="{ background: ZK[k].sw }" />{{ ZK[k].l }}
          </button>
        </div>
        <p class="jd-lbl">Plantas</p>
        <input v-model="q" type="search" placeholder="Buscar planta" autocomplete="off" />
        <div class="chips" style="margin-top: 0.5rem">
          <button v-for="(l, k) in { todas: 'Todas', ...LUZ }" :key="k" class="chip" :class="{ on: luzF === k }" @click="luzF = k as Luz | 'todas'">{{ l }}</button>
        </div>
        <div class="plist">
          <button
            v-for="c in palette"
            :key="c.id"
            class="pitem"
            :class="{ on: mode === 'place' && armed === c.id }"
            @click="arm(c.id)"
          >
            <PlantIcon :def="c" :size="32" />
            <span class="pname"><b>{{ c.n }}</b><small>{{ LUZ[c.luz] }} · {{ num(c.d) }} m</small></span>
            <span v-if="result.counts[c.id]" class="pcount"><b class="code">{{ result.codes.get(c.id) }}</b>× {{ result.counts[c.id] }}</span>
          </button>
          <p v-if="!palette.length" class="muted small">Ninguna planta coincide.</p>
          <RouterLink to="/jardines/catalogo" class="small jd-catlink">Editar catálogo</RouterLink>
        </div>
      </aside>

      <div class="jd-stage card">
        <div class="jd-tools">
          <button class="btn small" :class="{ on: mode === 'select' }" @click="done()">Mover</button>
          <button class="btn small" :class="{ on: mode === 'zone' }" @click="pickZone(zoneKind)">Dibujar zona</button>
          <button class="btn small" :disabled="!hist.length" @click="undo">Deshacer</button>
          <button class="btn small" :disabled="!fut.length" @click="redo">Rehacer</button>
          <span class="sp" />
          <template v-if="sel">
            <button class="btn small" @click="duplicateSel">Duplicar</button>
            <button class="btn small danger" @click="removeSel">Borrar</button>
          </template>
          <button class="btn small" :class="{ on: showNames }" :aria-pressed="showNames" @click="showNames = !showNames">Nombres</button>
          <button class="btn small" @click="canvas?.fit()">Encuadrar</button>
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
            <span v-else>Arrastra para dibujar una zona de <b>{{ ZK[zoneKind].n.toLowerCase() }}</b></span>
            <button class="btn small" @click="done()">Listo</button>
          </div>
        </div>
      </div>

      <aside class="jd-insp card" @focusin="onFieldFocus" @change="onFieldChange">
        <template v-if="selPlant && selDef">
          <p class="jd-lbl">Planta seleccionada</p>
          <h2 class="jd-h">{{ selDef.n }}</h2>
          <p class="muted small"><i>{{ selDef.sci }}</i></p>
          <dl class="kv">
            <dt>Tamaño adulto</dt><dd>{{ num(selDef.d) }} m de diámetro</dd>
            <dt>Luz</dt><dd>{{ LUZ[selDef.luz] }}</dd>
            <dt>Riego</dt><dd>{{ RIEGO[selDef.riego] }}</dd>
            <dt>Tiempo de plantación</dt><dd>{{ selDef.min }} min</dd>
            <dt>Formato</dt><dd>{{ selDef.fmt }}</dd>
          </dl>
          <label class="field compact"><span class="label">Cambiar por</span>
            <select v-model="selPlant.c"><option v-for="c in settings.plants" :key="c.id" :value="c.id">{{ c.n }}</option></select>
          </label>
          <div class="jd-row">
            <button class="btn small" @click="duplicateSel">Duplicar</button>
            <button class="btn small danger" @click="removeSel">Borrar</button>
            <button class="btn small ghost" @click="sel = null">Cerrar</button>
          </div>
        </template>

        <template v-else-if="selZone">
          <p class="jd-lbl">Zona seleccionada</p>
          <h2 class="jd-h">{{ ZK[selZone.k].n }}</h2>
          <p class="jd-big">{{ num(selZone.w * selZone.h) }} m²</p>
          <label class="field compact"><span class="label">Tipo de zona</span>
            <select v-model="selZone.k"><option v-for="k in ZONE_KINDS" :key="k" :value="k">{{ ZK[k].n }}</option></select>
          </label>
          <div class="two">
            <label class="field compact"><span class="label">Ancho (m)</span><input type="number" step="any" inputmode="decimal" :value="selZone.w" @change="setNum(selZone, 'w', $event, { min: 0.5 })" /></label>
            <label class="field compact"><span class="label">Largo (m)</span><input type="number" step="any" inputmode="decimal" :value="selZone.h" @change="setNum(selZone, 'h', $event, { min: 0.5 })" /></label>
          </div>
          <template v-if="ZK[selZone.k].mats.length">
            <p class="jd-lbl">Materiales de esta zona</p>
            <dl class="kv">
              <template v-for="[m, f] in ZK[selZone.k].mats" :key="m">
                <dt>{{ settings.mats[m].n }}</dt>
                <dd>{{ num(selZone.w * selZone.h * f, 2) }} {{ settings.mats[m].u }}<template v-if="settings.mats[m].pack"> · {{ Math.ceil((selZone.w * selZone.h * f) / settings.mats[m].packSize) }} sacos</template></dd>
              </template>
            </dl>
          </template>
          <p v-else-if="selZone.k === 'sombra'" class="muted small">Marca dónde da sombra. Te aviso si una planta de sol queda aquí, o una de sombra queda fuera.</p>
          <div class="jd-row">
            <button class="btn small danger" @click="removeSel">Borrar zona</button>
            <button class="btn small ghost" @click="sel = null">Cerrar</button>
          </div>
        </template>

        <template v-else>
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
        </template>
      </aside>
    </section>

    <!-- ===================== Presupuesto ===================== -->
    <section v-else class="jd-bud">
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
              <template v-for="(a, k) in result.areas" :key="k">
                <template v-if="settings.zmin[k] > 0">
                  <dt>{{ ZK[k].n }}: {{ num(a!) }} m² × {{ settings.zmin[k] }} min</dt><dd>{{ Math.round(a! * settings.zmin[k]) }} min</dd>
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

.jd-plan { display: grid; grid-template-columns: 240px minmax(0, 1fr) 290px; gap: 0.75rem; height: max(540px, calc(100vh - 10rem)); }
.jd-pal, .jd-insp { overflow-y: auto; padding: 1rem; }
.jd-lbl { margin: 1rem 0 0.375rem; font-size: 0.8rem; font-weight: 600; color: var(--muted); }
.jd-lbl:first-child { margin-top: 0; }
.chips { display: flex; flex-wrap: wrap; gap: 0.375rem; }
.chip { display: inline-flex; align-items: center; gap: 0.375rem; min-height: 36px; padding: 0 0.75rem; border: 1px solid var(--line-strong); border-radius: 999px; background: var(--surface); font: inherit; font-size: 0.875rem; cursor: pointer; color: var(--ink); }
.chip.on { background: var(--accent); border-color: var(--accent); color: var(--accent-ink); }
.chip i { width: 12px; height: 12px; border-radius: 3px; }
.plist { display: grid; gap: 2px; margin-top: 0.5rem; }
.pitem { display: grid; grid-template-columns: 32px minmax(0, 1fr) auto; align-items: center; gap: 0.625rem; min-height: 50px; padding: 0.25rem 0.5rem; border: 1px solid transparent; border-radius: 10px; background: transparent; text-align: left; font: inherit; color: var(--ink); cursor: pointer; }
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
.jd-hint { position: absolute; top: 0.75rem; left: 50%; transform: translateX(-50%); display: flex; align-items: center; gap: 0.75rem; max-width: calc(100% - 1.5rem); padding: 0.375rem 0.375rem 0.375rem 1rem; border-radius: 999px; background: #17321f; color: #f1f4e8; box-shadow: 0 6px 20px rgb(0 0 0 / 0.2); font-size: 0.95rem; }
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

/* Pantallas medianas (laptop, iPad horizontal): plantas y detalle apilados a la derecha. */
@media (max-width: 1400px) {
  .jd-plan { grid-template-columns: minmax(0, 1fr) 280px; grid-template-rows: minmax(0, 1fr) minmax(0, 1fr); }
  .jd-stage { grid-column: 1; grid-row: 1 / 3; }
  .jd-pal { grid-column: 2; grid-row: 1; }
  .jd-insp { grid-column: 2; grid-row: 2; }
}
@media (max-width: 900px) {
  .jd-plan { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); grid-template-rows: none; height: auto; }
  .jd-pal, .jd-insp { grid-column: auto; grid-row: auto; }
  .jd-stage { grid-column: 1 / -1; grid-row: auto; order: -1; height: 60svh; min-height: 380px; position: sticky; top: 0; z-index: 5; }
  .jd-pal, .jd-insp { overflow: visible; }
  .jd-bud { grid-template-columns: minmax(0, 1fr); }
  .jd-side { position: static; }
}
@media (max-width: 760px) {
  .jd-stage { top: 49px; height: 55svh; min-height: 330px; }
}
@media (max-width: 600px) {
  .jd-plan { grid-template-columns: minmax(0, 1fr); }
}
</style>

<style>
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
