import { reactive } from 'vue'
import { defaultSettings, type Settings } from '../../shared/jardin.ts'
import { api, ApiError } from '../api.ts'
import { toast } from '../store.ts'

/** Catálogo y tarifas: se cargan una vez y se comparten entre el editor y el catálogo. */
export const garden = reactive<{ settings: Settings; loaded: boolean; saving: boolean }>({
  settings: defaultSettings(),
  loaded: false,
  saving: false,
})

export async function loadSettings(force = false) {
  if (garden.loaded && !force) return garden.settings
  const { settings } = await api.get<{ settings: Settings }>('/jardines/ajustes')
  garden.settings = settings
  garden.loaded = true
  return settings
}

let timer: ReturnType<typeof setTimeout> | undefined
/** Guarda el catálogo poco después del último cambio. */
export function saveSettingsSoon(delay = 800) {
  clearTimeout(timer)
  timer = setTimeout(async () => {
    garden.saving = true
    try {
      await api.put('/jardines/ajustes', { settings: garden.settings })
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'No se pudo guardar el catálogo.', 'error')
    } finally {
      garden.saving = false
    }
  }, delay)
}
