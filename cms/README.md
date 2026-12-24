# CMS de Caro Cerón

Panel donde Caro edita los textos y fotos del sitio y arma los presupuestos de jardines. Usa
[Atril](https://github.com/KevinCastle/atril-cms) como paquete; aquí está solo lo propio de este sitio:

- `atril.config.ts`: qué contenido se puede editar.
- `extensions/`: el planificador de jardines (plano, año, presupuesto, pauta de cuidado y catálogo).
  - `api.ts` monta sus rutas en `/api/admin/jardines`.
  - `panel.ts` agrega "Trabajo → Jardines" al menú.
  - El código está en `jardines/`. Lo que usa de Atril pasa por `host.ts` y `host-api.ts`: para llevarlo a su
    propia app se reemplazan esos dos archivos.
  - `plantas.ts` es el catálogo inicial. Al sumar plantas o datos hay que subir `CATALOGO_V` en `shared.ts`: así
    llegan al catálogo guardado de Caro sin tocar lo que ya cambió.
  - `calendario.ts` decide cómo está cada planta en cada fecha; `glyphs.ts` y `texturas.ts` la dibujan.
- `migrations/`: las tablas del planificador. Se aplican junto con las de Atril.
- `wrangler.jsonc`: nombres e ids de Cloudflare (Worker, D1, R2, KV).
- `seed.ts`: carga en una base vacía la copia de lo publicado (`../src/content/atril.json`).

## Local

```sh
pnpm install
cp .dev.vars.example .dev.vars
pnpm seed                                                  # carga la copia de lo publicado
pnpm atril user --email tu@correo.cl --name "Tu nombre"     # muestra una contraseña
pnpm dev                                                   # http://localhost:8787
```

El sitio lee desde aquí con `ATRIL_URL=http://localhost:8787 npm run dev`, desde la carpeta de arriba.
Al editar algo en `extensions/`, el panel se recompila solo.

## Producción

Ya está desplegado en `https://atril.carolinaceron.cl` (la dirección workers.dev está apagada), con el secreto
`DEPLOY_HOOK_URL` apuntando al deploy hook de Pages. La dirección anterior, `https://cms.carolinaceron.cl`,
sigue activa para los enlaces guardados y los asistentes conectados antes del cambio.

- Publicar cambios: `pnpm run deploy`. Lleva `run`, porque `pnpm deploy` es otro comando.
- Actualizar Atril: `pnpm update atril` y luego `pnpm run deploy`.
- Crear o resetear una cuenta: `pnpm atril user --email … --name … --remote`.
- Otros comandos de wrangler: `pnpm atril wrangler …`, por ejemplo `secret put` o `tail`.

## Cambiar lo que se puede editar

1. Edita `atril.config.ts`.
2. Ajusta `withAtril()` en `../src/lib/content.ts`, que traduce lo de Atril al formato del sitio.
3. Corre `pnpm run deploy` aquí y vuelve a publicar el sitio.
