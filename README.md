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

Todos los textos viven en `src/i18n/es.json`. El esquema está tipado en
`src/lib/types.ts` (`SiteContent`) y sirve de modelo para el CMS headless.

- `src/lib/content.ts` → `getContent(locale)` es el único punto de lectura.
  Para migrar al CMS, reemplaza su cuerpo por un `fetch` que devuelva el mismo
  `SiteContent`.
- Fotos: `photo.src`, `works[].before` / `after` en `null` muestran un
  placeholder; con una URL se muestra la imagen.
- Palabras resaltadas en títulos: `{texto}` dentro de `titleLines`.
- Servicios: `icon` y `variant` controlan ícono y estilo de cada tarjeta.
- `meta.theme`: `musgo` | `tierra` | `arcilla` (paletas del design system).

## Estructura

```
src/
  i18n/es.json        contenidos
  lib/                tipos y carga de contenido
  styles/             tokens del design system + estilos base
  components/         una sección por componente
  layouts/Base.astro  <head>, fuentes, tema
  pages/index.astro
```
