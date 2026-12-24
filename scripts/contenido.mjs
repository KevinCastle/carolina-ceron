// Descarga lo publicado en el panel (Atril) a src/content/atril.json.
//
// Esa copia es lo que usa el sitio cuando se trabaja sin ATRIL_URL, y lo que carga el CMS en una
// base vacía (cms/seed.ts). No se edita a mano: lo que Caro cambia en el panel se trae con
// `npm run contenido` (o ATRIL_URL=http://localhost:8787 npm run contenido para el CMS local).
import { writeFile } from 'node:fs/promises';

const base = (process.env.ATRIL_URL || 'https://atril.carolinaceron.cl').replace(/\/$/, '');
const SINGLES = ['portada', 'secciones', 'plano', 'proceso', 'sobre_mi', 'contacto', 'datos_sitio', 'marca'];
const LISTS = ['servicios', 'trabajos'];

async function get(collection) {
  const res = await fetch(`${base}/api/content/${collection}`);
  if (!res.ok) throw new Error(`Atril respondió ${res.status} al pedir "${collection}" (${base})`);
  return res.json();
}

const out = {};
for (const c of SINGLES) out[c] = (await get(c)).data;
for (const c of LISTS) out[c] = (await get(c)).map((e) => e.data);

const file = new URL('../src/content/atril.json', import.meta.url);
await writeFile(file, JSON.stringify(out, null, 2) + '\n');
console.log(`Copia de ${base} guardada en src/content/atril.json`);
