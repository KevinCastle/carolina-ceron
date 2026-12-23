import { CATALOGO_V, FORMAS, MATERIALES, TIPOS, ZONAS, actualizarCatalogo, defaultSettings, newProject, type ProjectData, type Settings, type Status } from './shared.ts'
import { HTTPException, Hono, id, now, z, type AppEnv } from './host-api.ts'

// Planificador de jardines: proyectos (plano + presupuesto) y catálogo. Solo para el panel.

const MAX_JSON = 400_000

const money = z.number().finite().min(0).max(1e9)
const optMoney = money.nullable()
const coord = z.number().finite().min(-1000).max(1000)
const size = z.number().finite().min(0.1).max(1000)
const text = (max: number) => z.string().max(max)

const color = z.string().regex(/^#[0-9a-fA-F]{6}$/)
const mes = z.number().int().min(1).max(12)
const rango = z.tuple([mes, mes]).optional()
const zoneKind = z.enum(ZONAS)
const projectSchema = z.object({
  cliente: text(200),
  dir: text(300),
  w: size,
  h: size,
  // Solo fotos subidas al propio panel.
  foto: z.string().regex(/^\/media\/[\w./-]+$/).max(300).nullable(),
  fotoOp: z.number().min(0).max(1),
  zones: z
    .array(
      z.object({
        id: text(40), k: zoneKind, x: coord, y: coord, w: size, h: size,
        alto: z.number().finite().min(0.05).max(3).optional(),
        redondo: z.boolean().optional(),
        listo: z.boolean().optional(),
        precio: optMoney.optional(),
      }),
    )
    .max(500),
  plants: z.array(z.object({ id: text(40), c: text(40), x: coord, y: coord })).max(2000),
  cobros: z.object({
    hora: money,
    jornada: z.number().finite().min(1).max(24),
    visita: money,
    cond: text(4000),
    visitaPagada: z.boolean(),
    traslado: money,
    labOverride: optMoney,
    extras: z.array(z.object({ t: text(200), m: optMoney })).max(50),
    mant: z.boolean(),
    mantMonto: money,
  }),
  clima: z.enum(['urbano', 'abierto', 'costa']).optional(),
  nota: text(4000).optional(),
})

const settingsSchema = z.object({
  plants: z
    .array(
      z.object({
        id: text(40),
        n: text(120),
        sci: text(160),
        d: size,
        luz: z.enum(['sol', 'media', 'sombra']),
        riego: z.enum(['bajo', 'medio', 'alto']),
        tipo: z.enum(TIPOS),
        forma: z.enum(FORMAS).optional(),
        min: z.number().finite().min(0).max(10000),
        fmt: text(80),
        precio: optMoney,
        col: color,
        alto: z.number().finite().min(0.01).max(100).optional(),
        hoja: color.optional(),
        acento: color.optional(),
        flor: color.optional(),
        otono: color.optional(),
        cad: z.boolean().optional(),
        cal: z.object({ alm: rango, sie: rango, tra: rango, cos: rango, flo: rango, pod: rango, abo: rango }).optional(),
        prof: z.number().finite().min(0).max(300).optional(),
        tutor: z.number().int().min(0).max(10).optional(),
        pack: z.number().int().min(1).max(10000).optional(),
        fam: text(60).optional(),
        perenne: z.boolean().optional(),
        anual: z.boolean().optional(),
        hel: z.boolean().optional(),
        nat: z.boolean().optional(),
        tox: z.boolean().optional(),
        cui: text(2000).optional(),
        rev: z.boolean().optional(),
      }),
    )
    .max(1000),
  mats: z.record(
    z.enum(MATERIALES),
    z.object({
      n: text(120),
      u: z.enum(['m²', 'm³', 'm', 'u']),
      pack: text(60),
      packSize: z.number().finite().positive().max(1000),
      precio: optMoney,
    }),
  ),
  zmin: z.record(zoneKind, z.number().finite().min(0).max(1000)),
  tarifas: z.object({ hora: money, jornada: z.number().finite().min(1).max(24), visita: money, cond: text(4000) }),
  riego: z.record(z.enum(['bajo', 'medio', 'alto']), z.tuple([text(200), text(200), text(200), text(200)])),
  catV: z.number().int().optional(),
})

const statusSchema = z.enum(['borrador', 'enviado', 'aprobado', 'terminado'])

class Invalid extends HTTPException {
  constructor(message: string) {
    super(400, { res: Response.json({ error: message }, { status: 400 }) })
  }
}
async function body(c: { req: { text(): Promise<string> } }): Promise<Record<string, unknown>> {
  const raw = await c.req.text()
  if (raw.length > MAX_JSON) throw new Invalid('El proyecto es demasiado grande para guardarlo.')
  try {
    return JSON.parse(raw)
  } catch {
    throw new Invalid('Los datos no se entendieron.')
  }
}
function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const r = schema.safeParse(value)
  if (!r.success) throw new Invalid('Hay datos que no son válidos: revisa medidas y montos.')
  return r.data
}

async function loadSettings(db: D1Database): Promise<Settings> {
  const row = await db.prepare(`SELECT data FROM garden_settings WHERE id = '_'`).first<{ data: string }>()
  if (!row) return defaultSettings()
  // Se completa con los valores por defecto lo que se haya agregado después.
  const saved = JSON.parse(row.data) as Settings
  const def = defaultSettings()
  return { ...def, ...saved, plants: actualizarCatalogo(saved.plants, saved.catV), catV: CATALOGO_V, riego: { ...def.riego, ...saved.riego }, mats: { ...def.mats, ...saved.mats }, zmin: { ...def.zmin, ...saved.zmin }, tarifas: { ...def.tarifas, ...saved.tarifas } }
}

interface Row {
  id: string
  num: number
  title: string
  status: Status
  data: string
  version: number
  updated_at: string
}
const toProject = (r: Row) => ({ id: r.id, num: r.num, status: r.status, data: JSON.parse(r.data) as ProjectData, version: r.version, updatedAt: r.updated_at })

export const jardines = new Hono<AppEnv>()

jardines.get('/', async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT id, num, title, status, json_extract(data, '$.dir') AS dir, updated_at AS updatedAt
     FROM garden_projects ORDER BY updated_at DESC`,
  ).all()
  return c.json({ items: results })
})

jardines.get('/ajustes', async (c) => c.json({ settings: await loadSettings(c.env.DB) }))

jardines.put('/ajustes', async (c) => {
  const b = await body(c)
  const settings = parse(settingsSchema, b.settings)
  await c.env.DB.prepare(
    `INSERT INTO garden_settings (id, data, updated_at) VALUES ('_', ?, ?)
     ON CONFLICT(id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at`,
  )
    .bind(JSON.stringify(settings), now())
    .run()
  return c.json({ settings })
})

jardines.post('/', async (c) => {
  const b = await body(c)
  const init = (b.data ?? {}) as Partial<ProjectData>
  const tarifas = (await loadSettings(c.env.DB)).tarifas
  const data = parse(projectSchema, { ...newProject(tarifas), ...init })
  const projectId = id()
  const ts = now()
  const max = await c.env.DB.prepare('SELECT COALESCE(MAX(num), 0) AS n FROM garden_projects').first<{ n: number }>()
  await c.env.DB.prepare(
    `INSERT INTO garden_projects (id, num, title, data, created_at, updated_at, updated_by) VALUES (?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(projectId, (max?.n ?? 0) + 1, data.cliente, JSON.stringify(data), ts, ts, c.get('user').id)
    .run()
  const row = await c.env.DB.prepare('SELECT * FROM garden_projects WHERE id = ?').bind(projectId).first<Row>()
  return c.json({ project: toProject(row!) }, 201)
})

jardines.get('/:id', async (c) => {
  const row = await c.env.DB.prepare('SELECT * FROM garden_projects WHERE id = ?').bind(c.req.param('id')).first<Row>()
  if (!row) return c.json({ error: 'No encontramos este proyecto.' }, 404)
  return c.json({ project: toProject(row) })
})

jardines.put('/:id', async (c) => {
  const b = await body(c)
  if (typeof b.version !== 'number') return c.json({ error: 'Falta la versión.' }, 400)
  const data = parse(projectSchema, b.data)
  const status = parse(statusSchema, b.status ?? 'borrador')
  const res = await c.env.DB.prepare(
    `UPDATE garden_projects SET data = ?, title = ?, status = ?, version = version + 1, updated_at = ?, updated_by = ?
     WHERE id = ? AND version = ?`,
  )
    .bind(JSON.stringify(data), data.cliente, status, now(), c.get('user').id, c.req.param('id'), b.version)
    .run()
  if (!res.meta.changes) {
    const exists = await c.env.DB.prepare('SELECT 1 FROM garden_projects WHERE id = ?').bind(c.req.param('id')).first()
    if (!exists) return c.json({ error: 'Este proyecto ya no existe.' }, 404)
    return c.json({ error: 'Este proyecto se cambió en otra pestaña o dispositivo. Recarga para ver la última versión.', conflict: true }, 409)
  }
  const row = await c.env.DB.prepare('SELECT * FROM garden_projects WHERE id = ?').bind(c.req.param('id')).first<Row>()
  return c.json({ project: toProject(row!) })
})

jardines.delete('/:id', async (c) => {
  await c.env.DB.prepare('DELETE FROM garden_projects WHERE id = ?').bind(c.req.param('id')).run()
  return c.json({ ok: true })
})
