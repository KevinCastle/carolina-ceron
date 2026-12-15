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

- `src/lib/content.ts` → `getContent(locale)` es el único punto de lectura. Con la variable
  `ATRIL_URL` (por ejemplo `https://cms.carolinaceron.cl`) trae lo publicado en el panel y lo
  monta sobre `src/i18n/es.json`. Sin ella usa `es.json` tal cual, para trabajar en el diseño.
  Si Atril no responde, el build falla y queda en línea la versión anterior.
- `src/i18n/es.json` sigue teniendo los textos de interfaz que Caro no edita (menú,
  "desliza →", "Antes / Después", la ficha del hero, el footer) y sirve de respaldo.
- El estilo de cada tarjeta de servicio sale de su posición (la primera oscura, la última ancha),
  así el diseño aguanta que Caro agregue o reordene servicios.
- Palabras resaltadas en títulos: `{texto}`, también en el panel.
- `meta.theme`: `sol` (principal) | `musgo` | `brote` | `flor` | `tierra` | `arcilla` (paletas del design system), en `es.json`.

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
  i18n/es.json        contenidos
  lib/                tipos y carga de contenido
  styles/             tokens del design system + estilos base
  components/         una sección por componente
  layouts/Base.astro  <head>, fuentes, tema
  pages/index.astro
cms/                  panel de contenidos (Atril), se despliega aparte
```
