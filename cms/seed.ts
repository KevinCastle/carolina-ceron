/**
 * El contenido publicado del sitio (../src/content/atril.json, que se actualiza con
 * `npm run contenido`), para cargarlo en una base vacía (`pnpm seed`, o `pnpm seed --remote`
 * en producción). Si la base ya tiene contenido, no hace nada.
 */
import content from '../src/content/atril.json' with { type: 'json' }

export default content
