// Rutas propias del panel de Caro: /api/admin/jardines (exigen sesión, como el resto del panel).
import { defineApi } from 'atril-cms/worker'
import { jardines } from './jardines/api.ts'

export default defineApi({ admin: { jardines } })
