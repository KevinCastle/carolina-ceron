# CMS de Caro Cerón

Panel donde Caro edita los textos y fotos del sitio. Es una copia de
[Atril](https://github.com/KevinCastle/atril) con su esquema en `atril.config.ts`
(la documentación completa está en ese repo).

Corre en Cloudflare como un Worker aparte del sitio, en la misma cuenta:
D1 (contenido), R2 (fotos) y KV (asistentes conectados).

## Local

```sh
pnpm install
cp .dev.vars.example .dev.vars
pnpm db:migrate:local
pnpm importar                                             # carga el contenido de ../src/i18n/es.json
pnpm user:create --email tu@correo.cl --name "Tu nombre"   # muestra una contraseña
pnpm dev                                                    # http://localhost:8787
```

El sitio lee de aquí con `ATRIL_URL=http://localhost:8787 npm run dev` (desde la carpeta de arriba).

## Producción (una vez)

```sh
npx wrangler login
npx wrangler d1 create carolina-ceron-cms        # copia el database_id en wrangler.jsonc
npx wrangler r2 bucket create carolina-ceron-media
npx wrangler kv namespace create OAUTH_KV        # copia el id en wrangler.jsonc
pnpm run deploy                                  # compila el panel, migra D1 y publica el Worker
pnpm importar --remote                           # carga el contenido actual del sitio, ya publicado
pnpm user:create --email caro@correo.cl --name "Caro" --remote
npx wrangler secret put DEPLOY_HOOK_URL          # deploy hook del sitio: lo reconstruye al publicar
```

Después, en Cloudflare: *Workers → carolina-ceron-cms → Settings → Domains & Routes* →
`cms.carolinaceron.cl`.

## Cambiar lo que se puede editar

1. Edita `atril.config.ts` (campos y secciones).
2. Ajusta `withAtril()` en `../src/lib/content.ts`, que traduce lo de Atril al formato del sitio.
3. `pnpm run deploy` aquí y vuelve a publicar el sitio.
