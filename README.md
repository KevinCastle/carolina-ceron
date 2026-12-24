# carolina-ceron

Sitio de Caro Cerón, ingeniera agrónoma. Astro, estático, una página.

## Desarrollo

```bash
npm install
npm run dev      # http://localhost:4321
npm run build    # genera dist/
```

Requiere Node >= 22.23.4.

## Contenidos

Caro edita el contenido en su panel ([Atril](https://github.com/KevinCastle/atril), en `cms/`).
Ver `cms/README.md` para levantarlo y desplegarlo.

- Todo lo que se ve en la página se edita en el panel. `src/lib/content.ts` → `getContent(locale)`
  es el único punto de lectura: con `ATRIL_URL` (por ejemplo `https://atril.carolinaceron.cl`) trae
  lo publicado; sin ella usa `src/content/atril.json`, una copia de lo publicado.
  Si Atril no responde, el build falla y queda en línea la versión anterior.
- `npm run contenido` actualiza esa copia desde el panel. No se edita a mano. El CMS la usa
  también para cargar una base vacía (`cms/seed.ts`).
- `src/i18n/es.json` tiene solo los textos de interfaz que no pasan por el panel: menú,
  "desliza →", "Antes / Después", etiquetas para lectores de pantalla y la parte fija de los
  encabezados de sección.
- El estilo de cada tarjeta de servicio sale de su posición (la primera oscura, la última ancha),
  así el diseño aguanta que Caro agregue o reordene servicios.
- Palabras resaltadas en títulos: `{texto}`, también en el panel.
- `meta.theme` en `es.json`: `sol` (principal) | `musgo` | `brote` | `flor` | `tierra` | `arcilla` (paletas del design system).

### Imagen para compartir

`public/og.png` (1200×630) es la vista previa al compartir el enlace por WhatsApp o redes. Se arma
desde `scripts/og/og.html`: ábrela en el navegador a 1200×630 y captúrala, o con Chromium:
`chrome --headless --window-size=1200,630 --screenshot=public/og.png scripts/og/og.html`.

### Datos pendientes

Lo que falta se escribe entre corchetes, `[Comuna]` o `Desde $[PRECIO]`. El sitio publicado no lo
muestra: un precio pendiente dice "Cotiza por WhatsApp", la comuna o el dato desaparece, y en
Trabajos solo salen los que tienen foto de antes y de después. Para verlos en local:
`MOSTRAR_PENDIENTES=1 npm run dev`.

### Publicar

El sitio es estático: cuando Caro publica, Atril llama al deploy hook del sitio
(`DEPLOY_HOOK_URL` en el CMS) y se reconstruye. En el proyecto de Pages hay que definir
`ATRIL_URL` como variable de entorno del build.

## Estructura

```
src/
  content/atril.json  copia de lo publicado en el panel (npm run contenido)
  i18n/es.json        textos de interfaz
  lib/                tipos y carga de contenido
  styles/             tokens del design system + estilos base
  components/         una sección por componente
  layouts/Base.astro  <head>, fuentes, tema
  pages/index.astro
cms/                  panel de contenidos (Atril), se despliega aparte
```
