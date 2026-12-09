-- Planificador de jardines: proyectos de Caro con su plano y presupuesto.
-- "data" guarda el proyecto completo (cliente, medidas, zonas, plantas y cobros) como JSON,
-- para poder agregar cosas al planificador sin migrar la base cada vez.
CREATE TABLE garden_projects (
  id         TEXT PRIMARY KEY,
  num        INTEGER NOT NULL,
  title      TEXT NOT NULL DEFAULT '',
  status     TEXT NOT NULL DEFAULT 'borrador' CHECK (status IN ('borrador', 'enviado', 'aprobado', 'terminado')),
  data       TEXT NOT NULL CHECK (json_valid(data)),
  version    INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_by TEXT REFERENCES users(id) ON DELETE SET NULL
);
CREATE INDEX garden_projects_updated ON garden_projects(updated_at);

-- Catálogo de plantas y materiales, tiempos de trabajo y tarifas por defecto. Una sola fila.
CREATE TABLE garden_settings (
  id         TEXT PRIMARY KEY CHECK (id = '_'),
  data       TEXT NOT NULL CHECK (json_valid(data)),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
