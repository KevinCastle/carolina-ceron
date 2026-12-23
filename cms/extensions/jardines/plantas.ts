import type { Calendario, Forma, Luz, PlantDef, Riego, Tipo } from './shared.ts'

// Catálogo inicial: ornamentales, nativas, frutales, aromáticas y hortalizas para la zona central
// de Chile. Tamaños, fechas y cuidados son un punto de partida: cada planta lleva "rev: true"
// hasta que Caro la revise en el catálogo.
//
// Calendario: meses (1 = enero) por etapa, "desde-hasta", y puede cruzar el año ("11-2").
//   alm almácigo · sie siembra directa · tra trasplante o plantación · cos cosecha
//   flo floración · pod poda · abo abono

type Extra = Partial<Omit<PlantDef, 'id' | 'n' | 'sci' | 'tipo' | 'd' | 'alto' | 'luz' | 'riego' | 'col' | 'cal'>>

export function cal(s: string): Calendario {
  const out: Calendario = {}
  for (const part of s.split(',')) {
    const m = part.trim().match(/^(alm|sie|tra|cos|flo|pod|abo) (\d+)(?:-(\d+))?$/)
    if (!m) throw new Error(`Calendario mal escrito: "${part}"`)
    out[m[1] as keyof Calendario] = [+m[2], +(m[3] ?? m[2])]
  }
  return out
}

const MIN: Record<Tipo, number> = {
  arbol: 60, frutal: 50, arbusto: 15, trepadora: 15, perenne: 10, bulbo: 4, anual: 4, graminea: 8,
  cubresuelo: 5, helecho: 12, suculenta: 8, aromatica: 8, hortaliza: 4,
}
const FMT: Record<Tipo, string> = {
  arbol: 'Bolsa 25 L', frutal: 'Bolsa 15 L', arbusto: 'Bolsa 3 L', trepadora: 'Bolsa 3 L', perenne: 'Bolsa 3 L',
  bulbo: 'Bulbo', anual: 'Maceta 12 cm', graminea: 'Bolsa 1 L', cubresuelo: 'Bolsa 1 L', helecho: 'Bolsa 3 L',
  suculenta: 'Maceta 14 cm', aromatica: 'Maceta 12 cm', hortaliza: 'Almácigo',
}

function p(
  id: string, n: string, sci: string, tipo: Tipo, forma: Forma, d: number, alto: number,
  luz: Luz, riego: Riego, col: string, c = '', x: Extra = {},
): PlantDef {
  return {
    id, n, sci, d, luz, riego, tipo, min: MIN[tipo], fmt: FMT[tipo], precio: null, col, forma, alto,
    ...(c ? { cal: cal(c) } : {}),
    ...x,
    rev: true,
  }
}
/** Se siembra directo: se compra en sobres que alcanzan para varios lugares del plano. */
const sobre = (pack: number): Extra => ({ fmt: 'Sobre de semillas', pack, min: 2 })

const ARBOLES: PlantDef[] = [
  p('oli', 'Olivo', 'Olea europaea', 'arbol', 'arbol', 3.5, 5, 'sol', 'bajo', '#8a9a6b', 'flo 10-11, cos 4-6, pod 8-9', { fmt: 'Maceta 25 L' }),
  p('qui', 'Quillay', 'Quillaja saponaria', 'arbol', 'arbol', 4, 10, 'sol', 'bajo', '#5b7d43', 'flo 10-12, tra 5-8', { nat: true, acento: '#e9ecc4', cui: 'Riega los dos o tres primeros veranos; después vive casi solo.\nSus flores alimentan a las abejas.' }),
  p('peu', 'Peumo', 'Cryptocarya alba', 'arbol', 'arbol', 4, 10, 'media', 'medio', '#3f6b3a', 'flo 11-1, tra 5-8', { nat: true, acento: '#c8545a' }),
  p('mai', 'Maitén', 'Maytenus boaria', 'arbol', 'arbol', 4.5, 12, 'sol', 'medio', '#7da552', 'flo 8-10, tra 5-8', { nat: true }),
  p('mol', 'Molle', 'Schinus latifolius', 'arbol', 'arbol', 4, 8, 'sol', 'bajo', '#64803f', 'flo 9-11, tra 5-8', { nat: true }),
  p('pim', 'Pimiento', 'Schinus areira', 'arbol', 'arbol', 5, 10, 'sol', 'bajo', '#86a45a', 'flo 10-1, tra 5-8', { nat: true, acento: '#d8606a' }),
  p('esp', 'Espino', 'Vachellia caven', 'arbol', 'arbol', 3.5, 5, 'sol', 'bajo', '#7f9350', 'flo 8-9, tra 5-8', { nat: true, acento: '#f0b92c', cui: 'Tiene espinas: déjalo lejos de pasos y juegos.' }),
  p('bol', 'Boldo', 'Peumus boldus', 'arbol', 'arbol', 3, 6, 'sol', 'bajo', '#4f7248', 'flo 7-10, tra 5-8', { nat: true, acento: '#eef0d8' }),
  p('patag', 'Patagua', 'Crinodendron patagua', 'arbol', 'arbol', 4, 9, 'media', 'alto', '#4a7a44', 'flo 11-2, tra 5-8', { nat: true, acento: '#ffffff' }),
  p('arr', 'Arrayán', 'Luma apiculata', 'arbol', 'arbol', 2.5, 5, 'media', 'medio', '#3e6f3f', 'flo 12-3, tra 5-8', { nat: true, acento: '#fdfaf0' }),
  p('jac', 'Jacarandá', 'Jacaranda mimosifolia', 'arbol', 'arbol', 5, 10, 'sol', 'medio', '#7aa35a', 'flo 11-12, tra 8-10', { cad: true, acento: '#8a74cf' }),
  p('lir', 'Liquidámbar', 'Liquidambar styraciflua', 'arbol', 'arbol', 4.5, 12, 'sol', 'medio', '#5d9148', 'tra 6-8', { cad: true, otono: '#c4472c' }),
  p('acj', 'Arce japonés', 'Acer palmatum', 'arbol', 'arbol', 2.5, 4, 'media', 'medio', '#a63a3c', 'tra 6-8, pod 7', { cad: true, otono: '#d9441f', cui: 'Protégelo del sol de la tarde y del viento: se le queman las puntas.' }),
  p('gin', 'Ginkgo', 'Ginkgo biloba', 'arbol', 'arbol', 4, 12, 'sol', 'medio', '#8db653', 'tra 6-8', { cad: true, otono: '#efc02f' }),
  p('cic', 'Ciruelo de flor', 'Prunus cerasifera', 'arbol', 'arbol', 3.5, 6, 'sol', 'medio', '#7b2f45', 'flo 8-9, tra 6-8', { cad: true, acento: '#f3b6c8', otono: '#8a3a34' }),
  p('cef', 'Cerezo de flor', 'Prunus serrulata', 'arbol', 'arbol', 3.5, 6, 'sol', 'medio', '#6f9d4c', 'flo 9-10, tra 6-8', { cad: true, acento: '#f6a9c3', otono: '#dd7a35' }),
  p('magn', 'Magnolio', 'Magnolia grandiflora', 'arbol', 'arbol', 4.5, 12, 'sol', 'medio', '#3b6b3c', 'flo 11-2, tra 5-9', { acento: '#fffaf0' }),
  p('mags', 'Magnolia de invierno', 'Magnolia × soulangeana', 'arbol', 'arbol', 3, 5, 'media', 'medio', '#7ba255', 'flo 7-9, tra 6-8', { cad: true, acento: '#e59ab8', otono: '#c9a13b' }),
  p('cre', 'Crespón', 'Lagerstroemia indica', 'arbol', 'arbol', 2.5, 5, 'sol', 'medio', '#6b9a4b', 'flo 12-3, pod 7-8, tra 6-8', { cad: true, acento: '#e0568f', otono: '#d9682c' }),
  p('cip', 'Ciprés italiano', 'Cupressus sempervirens', 'arbol', 'conifera', 1.2, 10, 'sol', 'bajo', '#3d6243', 'tra 5-9'),
  p('pal', 'Palma chilena', 'Jubaea chilensis', 'arbol', 'palma', 5, 12, 'sol', 'bajo', '#5f8a4a', 'tra 9-11', { nat: true, cui: 'Crece muy lento: déjale su espacio definitivo desde el principio.' }),
]

const FRUTALES: PlantDef[] = [
  p('lim', 'Limonero', 'Citrus × limon', 'frutal', 'arbol', 3, 3.5, 'sol', 'medio', '#4f8a3f', 'flo 9-11, cos 5-10, abo 9-2, tra 9-11, pod 9', { acento: '#f4d73b', prof: 50, hel: true, cui: 'Riega profundo y deja secar la superficie entre riegos.\nHojas amarillas con nervios verdes: suele faltarle hierro.' }),
  p('nar', 'Naranjo', 'Citrus × sinensis', 'frutal', 'arbol', 3, 4, 'sol', 'medio', '#4a823c', 'flo 9-11, cos 6-10, abo 9-2, tra 9-11, pod 10', { acento: '#f08a24', prof: 50, hel: true }),
  p('man', 'Mandarino', 'Citrus reticulata', 'frutal', 'arbol', 2.5, 3, 'sol', 'medio', '#54903f', 'flo 9-11, cos 5-8, abo 9-2, tra 9-11, pod 10', { acento: '#f49a1f', prof: 50, hel: true }),
  p('palto', 'Palto', 'Persea americana', 'frutal', 'arbol', 4.5, 7, 'sol', 'alto', '#3f7440', 'flo 9-11, cos 8-1, abo 9-2, tra 9-11', { acento: '#39492c', hel: true, cui: 'No tolera el agua estancada: plántalo sobre un camellón si el suelo es pesado.\nProtégelo de heladas los primeros inviernos.' }),
  p('dur', 'Duraznero', 'Prunus persica', 'frutal', 'arbol', 3, 4, 'sol', 'medio', '#76a349', 'flo 8-9, cos 12-2, pod 6-7, abo 9-11, tra 6-8', { cad: true, acento: '#f08f6b', flor: '#f4a6c0', otono: '#dba23a' }),
  p('dam', 'Damasco', 'Prunus armeniaca', 'frutal', 'arbol', 3, 4.5, 'sol', 'medio', '#6f9f47', 'flo 8-9, cos 11-1, pod 2-3, abo 9-11, tra 6-8', { cad: true, acento: '#f2a23c', flor: '#fbdfe6', otono: '#e2a733' }),
  p('cir', 'Ciruelo', 'Prunus domestica', 'frutal', 'arbol', 3, 4.5, 'sol', 'medio', '#6b9848', 'flo 8-9, cos 12-3, pod 6-7, abo 9-11, tra 6-8', { cad: true, acento: '#7a3f86', flor: '#fdf6f4', otono: '#d69b33' }),
  p('cer', 'Cerezo', 'Prunus avium', 'frutal', 'arbol', 3.5, 6, 'sol', 'medio', '#639646', 'flo 9-10, cos 11-12, pod 1-2, abo 9-11, tra 6-8', { cad: true, acento: '#b3202f', flor: '#fff6f8', otono: '#d8702f', cui: 'Se poda en verano, después de cosechar, para evitar enfermedades de la madera.' }),
  p('maz', 'Manzano', 'Malus domestica', 'frutal', 'arbol', 3, 4, 'sol', 'medio', '#6d9b46', 'flo 9-10, cos 2-4, pod 6-8, abo 9-11, tra 6-8', { cad: true, acento: '#cf3a32', flor: '#fce4ea', otono: '#cfa640' }),
  p('per', 'Peral', 'Pyrus communis', 'frutal', 'arbol', 3, 5, 'sol', 'medio', '#709d4a', 'flo 9-10, cos 1-3, pod 6-8, abo 9-11, tra 6-8', { cad: true, acento: '#c6cc4c', flor: '#fdfdf8', otono: '#d47b32' }),
  p('hig', 'Higuera', 'Ficus carica', 'frutal', 'arbol', 3.5, 4.5, 'sol', 'bajo', '#5d9145', 'cos 12-4, pod 6-7, tra 6-8', { cad: true, acento: '#5b3a63', otono: '#d9b43c' }),
  p('gra', 'Granado', 'Punica granatum', 'frutal', 'arbol', 2.2, 3, 'sol', 'bajo', '#74a04a', 'flo 10-12, cos 3-5, pod 7, tra 6-8', { cad: true, acento: '#c8372d', flor: '#ee5a34', otono: '#e8bd3a' }),
  p('memb', 'Membrillo', 'Cydonia oblonga', 'frutal', 'arbol', 2.8, 4, 'sol', 'medio', '#7ba353', 'flo 9-10, cos 3-5, pod 7, tra 6-8', { cad: true, acento: '#e9cf3d', flor: '#f9d5dd', otono: '#d8a63a' }),
  p('nis', 'Níspero', 'Eriobotrya japonica', 'frutal', 'arbol', 3, 5, 'sol', 'medio', '#4d7a42', 'flo 4-6, cos 10-12, tra 9-11', { acento: '#f1a632', flor: '#fbf4e2' }),
  p('alme', 'Almendro', 'Prunus dulcis', 'frutal', 'arbol', 3.2, 5, 'sol', 'bajo', '#7aa14f', 'flo 7-8, cos 2-3, pod 6-7, tra 6-8', { cad: true, acento: '#b98f5a', flor: '#fce6ee', otono: '#d3a43c' }),
  p('vid', 'Parrón', 'Vitis vinifera', 'frutal', 'trepadora', 2.5, 2.2, 'sol', 'medio', '#6b3b74', 'flo 10-11, cos 2-4, pod 7-8, abo 9-11, tra 6-8', { cad: true, hoja: '#7aa845', acento: '#6b3b74', otono: '#d4712f', cui: 'Necesita estructura firme. Poda en pleno invierno, dejando pocas yemas.' }),
  p('fram', 'Frambuesa', 'Rubus idaeus', 'frutal', 'hortaliza', 0.7, 1.5, 'sol', 'alto', '#cf2f56', 'cos 12-3, pod 6-7, abo 8-10, tra 6-8', { cad: true, tutor: 1, min: 12, fmt: 'Bolsa 3 L', prof: 35 }),
  p('ara', 'Arándano', 'Vaccinium corymbosum', 'frutal', 'arbusto', 1.1, 1.5, 'sol', 'alto', '#5f9150', 'flo 9-10, cos 11-2, pod 6-7, abo 9-11, tra 5-8', { cad: true, acento: '#4757a5', flor: '#fbf7ee', otono: '#c23d2e', min: 18, fmt: 'Bolsa 5 L', prof: 40, cui: 'Pide suelo ácido: usa sustrato para acidófilas y corteza encima.\nCon dos variedades distintas da más fruta.' }),
  p('maq', 'Maqui', 'Aristotelia chilensis', 'frutal', 'arbusto', 2, 4, 'media', 'medio', '#4f8547', 'flo 10-11, cos 12-1, tra 5-8', { nat: true, acento: '#3b2a55', min: 25, fmt: 'Bolsa 5 L' }),
  p('mur', 'Murtilla', 'Ugni molinae', 'frutal', 'arbusto', 0.9, 1.2, 'media', 'medio', '#4c7d48', 'flo 11-1, cos 3-5, tra 5-8', { nat: true, acento: '#c04a5b', flor: '#fbe3e8', min: 15, fmt: 'Bolsa 3 L' }),
]

const ARBUSTOS: PlantDef[] = [
  p('lav', 'Lavanda', 'Lavandula angustifolia', 'arbusto', 'espiga', 0.8, 0.6, 'sol', 'bajo', '#8d7bc0', 'flo 10-2, pod 3-4, tra 3-5', { hoja: '#8fa58a', cui: 'Poda después de la flor, sin llegar a la madera vieja.\nSe pudre con exceso de agua: riega poco y con buen drenaje.' }),
  p('lad', 'Lavanda dentada', 'Lavandula dentata', 'arbusto', 'espiga', 0.9, 0.8, 'sol', 'bajo', '#8568b8', 'flo 7-12, pod 1-2, tra 3-5', { hoja: '#8aa37e' }),
  p('rom', 'Romero', 'Salvia rosmarinus', 'arbusto', 'arbusto', 1, 1, 'sol', 'bajo', '#5f8a6a', 'flo 7-11, pod 12-1, cos 1-12, tra 3-5', { acento: '#8fa4dc', prof: 30 }),
  p('ror', 'Romero rastrero', 'Salvia rosmarinus ‘Prostratus’', 'arbusto', 'cubresuelo', 1.2, 0.3, 'sol', 'bajo', '#64906c', 'flo 7-11, pod 12-1, tra 3-5', { acento: '#8fa4dc' }),
  p('sal', 'Salvia azul', 'Salvia leucantha', 'arbusto', 'espiga', 1, 1, 'sol', 'bajo', '#7a5aa6', 'flo 1-6, pod 7-8, tra 9-11', { hoja: '#7f9c70' }),
  p('sag', 'Salvia guaranítica', 'Salvia guaranitica', 'arbusto', 'espiga', 0.9, 1.2, 'sol', 'medio', '#3b4fb4', 'flo 11-4, pod 7-8, tra 9-11', { hoja: '#5b9148' }),
  p('sam', 'Salvia roja', 'Salvia microphylla', 'arbusto', 'espiga', 0.8, 0.8, 'sol', 'bajo', '#d23454', 'flo 9-4, pod 7-8, tra 9-11', { hoja: '#6c9a50' }),
  p('hor', 'Hortensia', 'Hydrangea macrophylla', 'arbusto', 'pompon', 1.2, 1.2, 'media', 'alto', '#6f8fd6', 'flo 11-3, pod 7-8, abo 9-11, tra 4-9', { hoja: '#4f8b45', cad: true, tox: true, min: 20, fmt: 'Bolsa 5 L', cui: 'Riega seguido en verano y protégela del sol de la tarde.\nEn invierno corta solo las flores secas, sobre un par de yemas gordas.' }),
  p('hoq', 'Hortensia de roble', 'Hydrangea quercifolia', 'arbusto', 'pompon', 1.5, 1.6, 'media', 'medio', '#f2ecd6', 'flo 11-2, pod 2-3, tra 4-9', { hoja: '#5e8f49', cad: true, otono: '#a83a34', tox: true, min: 20, fmt: 'Bolsa 5 L' }),
  p('chi', 'Chilco', 'Fuchsia magellanica', 'arbusto', 'flor', 1.2, 1.8, 'media', 'medio', '#c22f55', 'flo 10-4, pod 7-8, tra 4-9', { nat: true, hoja: '#4e8445', min: 20, fmt: 'Bolsa 5 L', cui: 'Los picaflores la visitan toda la temporada.' }),
  p('pit', 'Pitosporo', 'Pittosporum tobira', 'arbusto', 'arbusto', 1.5, 1.8, 'sol', 'medio', '#41703f', 'flo 9-11, pod 12-1, tra 3-10', { acento: '#fbf6df', min: 25, fmt: 'Bolsa 10 L' }),
  p('pie', 'Pitosporo enano', 'Pittosporum tobira ‘Nana’', 'arbusto', 'arbusto', 0.8, 0.6, 'sol', 'medio', '#558a47', 'flo 9-11, tra 3-10', { min: 15 }),
  p('lan', 'Lantana', 'Lantana camara', 'arbusto', 'flor', 1, 1, 'sol', 'bajo', '#eba032', 'flo 11-5, pod 8, tra 9-11', { hoja: '#5f8f45', hel: true, tox: true }),
  p('bux', 'Boj', 'Buxus sempervirens', 'arbusto', 'arbusto', 0.7, 0.8, 'media', 'medio', '#4b7a3a', 'pod 10-3, tra 3-10', { tox: true, cui: 'Recorta poco y seguido en vez de una sola poda fuerte.' }),
  p('cam', 'Camelia', 'Camellia japonica', 'arbusto', 'rosal', 1.5, 2, 'sombra', 'medio', '#d8456a', 'flo 5-9, abo 10-12, tra 3-5', { hoja: '#356a3b', min: 25, fmt: 'Bolsa 10 L' }),
  p('aza', 'Azalea', 'Rhododendron simsii', 'arbusto', 'flor', 0.8, 0.8, 'media', 'alto', '#e1488b', 'flo 8-10, abo 11-12, tra 4-8', { hoja: '#467c40', tox: true, cui: 'Necesita suelo ácido y humedad pareja, sin encharcar.' }),
  p('gar', 'Gardenia', 'Gardenia jasminoides', 'arbusto', 'rosal', 0.8, 0.9, 'media', 'alto', '#fffaf0', 'flo 11-3, abo 9-12, tra 9-11', { hoja: '#3a7139', hel: true }),
  p('ros', 'Rosa arbustiva', 'Rosa × hybrida', 'arbusto', 'rosal', 0.9, 1.1, 'sol', 'medio', '#e0526e', 'flo 10-5, pod 7-8, abo 9-2, tra 6-8', { hoja: '#4d8143', cad: true, cui: 'Corta las flores secas para que siga dando.\nRiega abajo, sin mojar las hojas, para evitar hongos.' }),
  p('rob', 'Rosa Iceberg', 'Rosa ‘Iceberg’', 'arbusto', 'rosal', 0.9, 1.2, 'sol', 'medio', '#fffdf6', 'flo 10-5, pod 7-8, abo 9-2, tra 6-8', { hoja: '#54883f', cad: true }),
  p('lau', 'Laurentina', 'Viburnum tinus', 'arbusto', 'pompon', 1.6, 2.2, 'media', 'medio', '#f9eef0', 'flo 6-10, pod 11-12, tra 3-9', { hoja: '#3f6f3d', min: 20, fmt: 'Bolsa 5 L' }),
  p('abe', 'Abelia', 'Abelia × grandiflora', 'arbusto', 'flor', 1.3, 1.5, 'sol', 'medio', '#f6dfe6', 'flo 11-4, pod 7-8, tra 3-9', { hoja: '#6f8d47' }),
  p('eue', 'Evónimo', 'Euonymus japonicus', 'arbusto', 'arbusto', 1, 1.4, 'sol', 'medio', '#86a845', 'pod 10-3, tra 3-9', { tox: true }),
  p('pho', 'Fotinia', 'Photinia × fraseri', 'arbusto', 'arbusto', 1.6, 2.5, 'sol', 'medio', '#6a8640', 'flo 9-10, pod 12-2, tra 3-9', { acento: '#c43d35', min: 25, fmt: 'Bolsa 10 L' }),
  p('ber', 'Berberis púrpura', 'Berberis thunbergii ‘Atropurpurea’', 'arbusto', 'arbusto', 0.9, 1, 'sol', 'bajo', '#7c2f3f', 'pod 7, tra 5-8', { cad: true, otono: '#c4392c' }),
  p('nan', 'Nandina', 'Nandina domestica', 'arbusto', 'arbusto', 0.8, 1.2, 'media', 'medio', '#7f9a4b', 'flo 11-12, tra 3-9', { acento: '#cc3a30', tox: true }),
  p('hib', 'Hibisco', 'Hibiscus rosa-sinensis', 'arbusto', 'flor', 1.3, 1.8, 'sol', 'medio', '#e4432f', 'flo 11-5, pod 9, tra 10-12', { hoja: '#45813c', hel: true }),
  p('ade', 'Laurel de flor', 'Nerium oleander', 'arbusto', 'flor', 1.8, 2.8, 'sol', 'bajo', '#ec7fa3', 'flo 11-4, pod 7-8, tra 3-10', { hoja: '#5b8455', tox: true, min: 25, fmt: 'Bolsa 10 L', cui: 'Toda la planta es muy tóxica: evítala donde haya niños o mascotas.' }),
  p('teu', 'Teucrium', 'Teucrium fruticans', 'arbusto', 'arbusto', 1.2, 1.2, 'sol', 'bajo', '#9fb3a6', 'flo 9-1, pod 2-3, tra 3-9', { acento: '#8ea3e0' }),
  p('wes', 'Westringia', 'Westringia fruticosa', 'arbusto', 'arbusto', 1.2, 1.2, 'sol', 'bajo', '#93a98f', 'flo 9-2, pod 2-3, tra 3-9', { acento: '#fbf9ff' }),
  p('gre', 'Grevillea', 'Grevillea rosmarinifolia', 'arbusto', 'espiga', 1.4, 1.5, 'sol', 'bajo', '#d64a4a', 'flo 6-11, pod 12, tra 3-9', { hoja: '#73905e', cui: 'No le pongas abonos con fósforo: la dañan.' }),
  p('cor', 'Corcolén', 'Azara dentata', 'arbusto', 'flor', 1.6, 2.5, 'media', 'medio', '#f2c230', 'flo 9-11, tra 5-8', { nat: true, hoja: '#4f7f43' }),
  p('rue', 'Colliguay', 'Colliguaja odorifera', 'arbusto', 'arbusto', 1.3, 1.5, 'sol', 'bajo', '#7f8f5a', 'flo 7-10, tra 5-8', { nat: true, tox: true }),
  p('bac', 'Romerillo', 'Baccharis linearis', 'arbusto', 'arbusto', 1.3, 1.6, 'sol', 'bajo', '#8fa66a', 'flo 11-3, tra 5-8', { nat: true, acento: '#f6f3e6' }),
  p('mal', 'Malva del cerro', 'Sphaeralcea obtusiloba', 'arbusto', 'flor', 1.1, 1.3, 'sol', 'bajo', '#b58ad6', 'flo 9-3, pod 5-6, tra 5-9', { nat: true, hoja: '#8ba383' }),
  p('dur2', 'Mitique', 'Podanthus mitiqui', 'arbusto', 'flor', 1.2, 1.4, 'sol', 'bajo', '#efc93d', 'flo 10-1, tra 5-8', { nat: true, hoja: '#668c4a' }),
]

const PERENNES: PlantDef[] = [
  p('aga', 'Agapanto', 'Agapanthus africanus', 'perenne', 'bulbo', 0.6, 0.8, 'media', 'medio', '#5d78c9', 'flo 11-2, tra 3-8', { hoja: '#4d8c47', tox: true }),
  p('agb', 'Agapanto blanco', 'Agapanthus africanus ‘Albus’', 'perenne', 'bulbo', 0.6, 0.8, 'media', 'medio', '#fbfbf6', 'flo 11-2, tra 3-8', { hoja: '#4d8c47', tox: true }),
  p('gau', 'Gaura', 'Oenothera lindheimeri', 'perenne', 'flor', 0.7, 0.9, 'sol', 'bajo', '#f0bcd4', 'flo 10-5, pod 7-8, tra 9-11', { hoja: '#7d9a58' }),
  p('ech', 'Equinácea', 'Echinacea purpurea', 'perenne', 'margarita', 0.5, 0.9, 'sol', 'medio', '#d4649a', 'flo 12-3, pod 6-7, tra 9-11', { hoja: '#55893f' }),
  p('rud', 'Rudbeckia', 'Rudbeckia fulgida', 'perenne', 'margarita', 0.5, 0.7, 'sol', 'medio', '#f2b01e', 'flo 12-4, pod 6-7, tra 9-11', { hoja: '#54863d' }),
  p('mar', 'Margarita', 'Leucanthemum × superbum', 'perenne', 'margarita', 0.5, 0.7, 'sol', 'medio', '#fdfdf8', 'flo 10-2, pod 3, tra 3-9', { hoja: '#4c8440' }),
  p('gaz', 'Gazania', 'Gazania rigens', 'perenne', 'margarita', 0.35, 0.2, 'sol', 'bajo', '#ee7d22', 'flo 9-4, tra 3-10', { hoja: '#7fa06a' }),
  p('dim', 'Dimorfoteca', 'Dimorphotheca ecklonis', 'perenne', 'margarita', 0.6, 0.4, 'sol', 'bajo', '#c9a2dc', 'flo 8-12, pod 1, tra 3-9', { hoja: '#6d9a50' }),
  p('aca', 'Aquilea', 'Achillea millefolium', 'perenne', 'pompon', 0.5, 0.6, 'sol', 'bajo', '#f1d24b', 'flo 11-3, pod 4-5, tra 3-9', { hoja: '#8ba878' }),
  p('per2', 'Perovskia', 'Salvia yangii', 'perenne', 'espiga', 0.9, 1.1, 'sol', 'bajo', '#7f86d2', 'flo 12-4, pod 7-8, tra 9-11', { hoja: '#a5b5a4', cad: true }),
  p('nep', 'Nepeta', 'Nepeta × faassenii', 'perenne', 'espiga', 0.6, 0.45, 'sol', 'bajo', '#8b90d8', 'flo 10-3, pod 1, tra 3-9', { hoja: '#93ab86' }),
  p('ver', 'Verbena bonariensis', 'Verbena bonariensis', 'perenne', 'espiga', 0.5, 1.3, 'sol', 'bajo', '#9a5cc0', 'flo 11-4, pod 7, tra 9-11', { hoja: '#6b9150' }),
  p('kni', 'Tritoma', 'Kniphofia uvaria', 'perenne', 'espiga', 0.7, 1.1, 'sol', 'medio', '#f0642a', 'flo 11-2, pod 6, tra 3-9', { hoja: '#6a9a4d' }),
  p('hem', 'Lirio de día', 'Hemerocallis hybrida', 'perenne', 'bulbo', 0.6, 0.8, 'sol', 'medio', '#f2a433', 'flo 11-2, pod 6-7, tra 3-9', { hoja: '#65a045' }),
  p('iri', 'Lirio barbado', 'Iris × germanica', 'perenne', 'bulbo', 0.4, 0.8, 'sol', 'bajo', '#6d55b8', 'flo 9-11, tra 2-4', { hoja: '#7fa57b', tox: true }),
  p('acan', 'Acanto', 'Acanthus mollis', 'perenne', 'acanto', 1, 1, 'sombra', 'medio', '#cdb6cf', 'flo 10-12, pod 1-2, tra 3-8', { hoja: '#38743a' }),
  p('hos', 'Hosta', 'Hosta sieboldiana', 'perenne', 'acanto', 0.7, 0.5, 'sombra', 'alto', '#c9bfe3', 'flo 12-2, tra 8-10', { hoja: '#6c9f73', cad: true, tox: true, cui: 'Los caracoles la adoran: revísala en primavera.' }),
  p('heu', 'Heuchera', 'Heuchera hybrida', 'perenne', 'acanto', 0.4, 0.35, 'media', 'medio', '#f0c3cb', 'flo 10-12, tra 3-9', { hoja: '#7b3346' }),
  p('hele', 'Eléboro', 'Helleborus orientalis', 'perenne', 'flor', 0.45, 0.4, 'sombra', 'medio', '#b98aa0', 'flo 6-9, tra 3-5', { hoja: '#426e42', tox: true }),
  p('cli', 'Clivia', 'Clivia miniata', 'perenne', 'bulbo', 0.6, 0.5, 'sombra', 'medio', '#f0702a', 'flo 8-10, tra 3-5', { hoja: '#2f6b35', hel: true, tox: true }),
  p('cal', 'Cala', 'Zantedeschia aethiopica', 'perenne', 'acanto', 0.7, 0.9, 'media', 'alto', '#fffef6', 'flo 8-12, tra 3-6', { hoja: '#3f8740', tox: true }),
  p('jap', 'Anémona japonesa', 'Anemone × hybrida', 'perenne', 'flor', 0.6, 1, 'media', 'medio', '#f0b7cb', 'flo 2-5, pod 6-7, tra 8-10', { hoja: '#4b7f42' }),
  p('gera', 'Geranio', 'Pelargonium × hortorum', 'perenne', 'pompon', 0.45, 0.5, 'sol', 'medio', '#e2383f', 'flo 9-5, pod 8, tra 9-11', { hoja: '#62994a', hel: true, tox: true }),
  p('gevr', 'Geranio Rozanne', 'Geranium ‘Rozanne’', 'perenne', 'flor', 0.7, 0.4, 'media', 'medio', '#6c6fd0', 'flo 10-4, pod 6-7, tra 3-9', { hoja: '#5a9247' }),
  p('dia', 'Clavel del poeta', 'Dianthus barbatus', 'perenne', 'flor', 0.3, 0.4, 'sol', 'medio', '#d63d6d', 'flo 9-12, tra 3-6', { hoja: '#6f9c6d' }),
  p('als', 'Alstroemeria', 'Alstroemeria ligtu', 'perenne', 'flor', 0.5, 0.7, 'sol', 'bajo', '#f39a86', 'flo 10-1, tra 4-7', { nat: true, hoja: '#6f9a4e', cui: 'En verano se seca y descansa bajo tierra: no la riegues ni la saques.' }),
  p('hua', 'Huilmo', 'Sisyrinchium striatum', 'perenne', 'espiga', 0.4, 0.6, 'sol', 'bajo', '#f3e8a6', 'flo 9-12, tra 4-8', { nat: true, hoja: '#81a066' }),
  p('cap', 'Capachito', 'Calceolaria integrifolia', 'perenne', 'flor', 0.7, 0.8, 'media', 'medio', '#f5c820', 'flo 9-2, pod 4, tra 4-8', { nat: true, hoja: '#6d9a4c' }),
  p('don', 'Doñita', 'Loasa tricolor', 'perenne', 'flor', 0.5, 0.5, 'sol', 'bajo', '#f3cc3c', 'flo 9-12, tra 4-7', { nat: true, hoja: '#6d9150', cui: 'Sus pelos producen ardor al tocarla: plántala lejos de los pasos.' }),
]

const ANUALES: PlantDef[] = [
  p('zin', 'Zinnia', 'Zinnia elegans', 'anual', 'margarita', 0.3, 0.6, 'sol', 'medio', '#e8467c', 'alm 9-10, tra 10-12, flo 12-4', { hoja: '#5f9947', hel: true }),
  p('cos', 'Cosmos', 'Cosmos bipinnatus', 'anual', 'margarita', 0.4, 1, 'sol', 'bajo', '#e58ac2', 'sie 9-11, flo 12-4', { hoja: '#77a55a', hel: true, ...sobre(30) }),
  p('gir', 'Girasol', 'Helianthus annuus', 'anual', 'margarita', 0.5, 1.8, 'sol', 'medio', '#f6bc1c', 'sie 9-12, flo 12-3', { hoja: '#5d9441', hel: true, ...sobre(25) }),
  p('tag', 'Clavel de moro', 'Tagetes patula', 'anual', 'pompon', 0.25, 0.3, 'sol', 'medio', '#f0861c', 'alm 8-9, tra 9-12, flo 11-5', { hoja: '#558c40', hel: true }),
  p('petu', 'Petunia', 'Petunia × atkinsiana', 'anual', 'flor', 0.35, 0.25, 'sol', 'medio', '#a04cc0', 'tra 9-12, flo 10-5', { hoja: '#649c4b', hel: true }),
  p('pens', 'Pensamiento', 'Viola × wittrockiana', 'anual', 'flor', 0.2, 0.15, 'sol', 'medio', '#5a3da8', 'tra 3-6, flo 5-10', { hoja: '#568c43' }),
  p('prim', 'Prímula', 'Primula × polyantha', 'anual', 'flor', 0.2, 0.15, 'media', 'medio', '#f6d13a', 'tra 4-7, flo 6-10', { hoja: '#5f9b45' }),
  p('caln', 'Caléndula', 'Calendula officinalis', 'anual', 'margarita', 0.3, 0.4, 'sol', 'medio', '#f59a1b', 'sie 3-9, flo 7-12', { hoja: '#76a552', ...sobre(30) }),
  p('dedal', 'Dedal de oro', 'Eschscholzia californica', 'anual', 'flor', 0.3, 0.35, 'sol', 'bajo', '#f7941d', 'sie 3-8, flo 9-1', { hoja: '#8fb08a', ...sobre(40) }),
  p('ant', 'Perritos', 'Antirrhinum majus', 'anual', 'espiga', 0.25, 0.5, 'sol', 'medio', '#f0708e', 'alm 2-4, tra 4-8, flo 9-1', { hoja: '#5b9245' }),
  p('impa', 'Alegría del hogar', 'Impatiens walleriana', 'anual', 'flor', 0.3, 0.3, 'sombra', 'alto', '#f0577f', 'tra 10-12, flo 11-5', { hoja: '#5fa24b', hel: true }),
  p('beg', 'Begonia de flor', 'Begonia semperflorens', 'anual', 'flor', 0.25, 0.25, 'media', 'medio', '#f28fa6', 'tra 10-12, flo 11-5', { hoja: '#7d5b3d', hel: true, tox: true }),
  p('lob', 'Lobelia', 'Lobelia erinus', 'anual', 'cubresuelo', 0.25, 0.15, 'media', 'medio', '#6ba04e', 'tra 8-11, flo 10-2', { acento: '#4052c8' }),
]

const BULBOS: PlantDef[] = [
  p('tul', 'Tulipán', 'Tulipa gesneriana', 'bulbo', 'tulipan', 0.15, 0.4, 'sol', 'medio', '#e23b45', 'tra 4-6, flo 8-10', { hoja: '#7aa770', tox: true }),
  p('narc', 'Narciso', 'Narcissus pseudonarcissus', 'bulbo', 'tulipan', 0.15, 0.4, 'sol', 'medio', '#f7d32c', 'tra 3-5, flo 7-9', { hoja: '#6fa45d', tox: true }),
  p('jacb', 'Jacinto', 'Hyacinthus orientalis', 'bulbo', 'tulipan', 0.15, 0.25, 'sol', 'medio', '#6a6bd0', 'tra 4-5, flo 8-9', { hoja: '#67a052', tox: true }),
  p('fres', 'Fresia', 'Freesia × hybrida', 'bulbo', 'tulipan', 0.12, 0.35, 'sol', 'medio', '#f3b52e', 'tra 3-5, flo 8-10', { hoja: '#6fa553' }),
  p('gla', 'Gladiolo', 'Gladiolus × hortulanus', 'bulbo', 'tulipan', 0.15, 1, 'sol', 'medio', '#ea5a78', 'tra 8-12, flo 11-3', { hoja: '#68a04a' }),
  p('dal', 'Dalia', 'Dahlia pinnata', 'bulbo', 'rosal', 0.6, 0.9, 'sol', 'medio', '#c42a5a', 'tra 9-11, flo 12-5', { hoja: '#558e42', hel: true, tutor: 1, tox: true, cui: 'Cuando se seque en otoño, corta y deja el tubérculo seco hasta la primavera.' }),
  p('all', 'Allium', 'Allium giganteum', 'bulbo', 'tulipan', 0.3, 1, 'sol', 'bajo', '#9a5fc6', 'tra 4-6, flo 10-12', { hoja: '#7ba768', tox: true }),
  p('ana', 'Añañuca', 'Phycella cyrtanthoides', 'bulbo', 'tulipan', 0.2, 0.4, 'sol', 'bajo', '#e5402c', 'tra 2-4, flo 9-11', { nat: true, hoja: '#6d9d55' }),
]

const GRAMINEAS: PlantDef[] = [
  p('fes', 'Festuca azul', 'Festuca glauca', 'graminea', 'graminea', 0.3, 0.25, 'sol', 'bajo', '#8fb3b0', 'pod 8, tra 3-9'),
  p('sti', 'Pelo de ángel', 'Nassella tenuissima', 'graminea', 'graminea', 0.5, 0.5, 'sol', 'bajo', '#d4c47f', 'flo 10-1, pod 7-8, tra 3-9'),
  p('pen', 'Cola de zorro', 'Pennisetum alopecuroides', 'graminea', 'graminea', 0.8, 0.9, 'sol', 'medio', '#a9b161', 'flo 1-5, pod 7-8, tra 9-11', { acento: '#e6cfa8' }),
  p('per3', 'Pennisetum púrpura', 'Pennisetum setaceum ‘Rubrum’', 'graminea', 'graminea', 0.7, 0.9, 'sol', 'bajo', '#7d3a4e', 'flo 12-5, pod 8, tra 9-11', { acento: '#d79aa6', hel: true }),
  p('mis', 'Miscanthus', 'Miscanthus sinensis', 'graminea', 'graminea', 1.2, 1.8, 'sol', 'medio', '#94ad5a', 'flo 2-5, pod 7-8, tra 9-11', { acento: '#ecdcc4' }),
  p('caa', 'Calamagrostis', 'Calamagrostis × acutiflora', 'graminea', 'graminea', 0.7, 1.4, 'sol', 'medio', '#a8ad5c', 'flo 11-4, pod 7-8, tra 3-9', { acento: '#dcc07c' }),
  p('car', 'Carex', 'Carex oshimensis ‘Evergold’', 'graminea', 'graminea', 0.4, 0.3, 'sombra', 'medio', '#c3cc6a', 'tra 3-9'),
  p('ophn', 'Pasto negro', 'Ophiopogon planiscapus ‘Nigrescens’', 'graminea', 'graminea', 0.25, 0.2, 'media', 'medio', '#3c3846', 'tra 3-9'),
  p('lir2', 'Liriope', 'Liriope muscari', 'graminea', 'graminea', 0.4, 0.35, 'sombra', 'medio', '#4e8446', 'flo 1-4, tra 3-9', { acento: '#8a69c2' }),
  p('phor', 'Formio', 'Phormium tenax', 'graminea', 'agave', 1.3, 1.6, 'sol', 'bajo', '#7e4350', 'tra 3-10', { fmt: 'Bolsa 5 L', min: 15 }),
  p('coi', 'Coirón', 'Festuca acanthophylla', 'graminea', 'graminea', 0.5, 0.5, 'sol', 'bajo', '#c0ad63', 'flo 11-2, tra 4-8', { nat: true }),
]

const VARIAS: PlantDef[] = [
  p('hel', 'Costilla de vaca', 'Blechnum chilense', 'helecho', 'helecho', 0.8, 0.8, 'sombra', 'alto', '#3f7d45', 'pod 8, tra 3-9', { nat: true, fmt: 'Bolsa 3 L' }),
  p('hen', 'Helecho espada', 'Nephrolepis exaltata', 'helecho', 'helecho', 0.7, 0.6, 'sombra', 'alto', '#63a04a', 'tra 9-11', { hel: true }),
  p('hepe', 'Helecho hembra', 'Athyrium filix-femina', 'helecho', 'helecho', 0.7, 0.7, 'sombra', 'alto', '#75ab50', 'pod 7-8, tra 8-10', { cad: true, otono: '#b9a04a' }),
  p('cul', 'Culantrillo', 'Adiantum chilense', 'helecho', 'helecho', 0.35, 0.3, 'sombra', 'alto', '#79b058', 'tra 4-9', { nat: true }),
  p('tom', 'Tomillo', 'Thymus vulgaris', 'cubresuelo', 'cubresuelo', 0.3, 0.2, 'sol', 'bajo', '#7f9b73', 'flo 9-12, pod 1, cos 9-4, tra 3-9', { acento: '#d3a5cf', prof: 15 }),
  p('dic', 'Dichondra', 'Dichondra repens', 'cubresuelo', 'cubresuelo', 0.4, 0.05, 'media', 'medio', '#7fae5c', 'tra 9-11'),
  p('lip', 'Lippia', 'Phyla nodiflora', 'cubresuelo', 'cubresuelo', 0.5, 0.08, 'sol', 'bajo', '#83a862', 'flo 11-4, tra 9-11', { acento: '#ecd3ea', cui: 'Atrae muchas abejas: ojo si se camina a pie pelado.' }),
  p('vin', 'Vinca', 'Vinca minor', 'cubresuelo', 'cubresuelo', 0.6, 0.15, 'sombra', 'medio', '#3f7a42', 'flo 8-11, tra 3-9', { acento: '#6f7fd8', tox: true }),
  p('aju', 'Ajuga', 'Ajuga reptans', 'cubresuelo', 'cubresuelo', 0.35, 0.12, 'sombra', 'medio', '#5b4a50', 'flo 9-11, tra 3-9', { acento: '#5c6bd0' }),
  p('apt', 'Aptenia', 'Aptenia cordifolia', 'cubresuelo', 'cubresuelo', 0.5, 0.1, 'sol', 'bajo', '#6faa55', 'flo 10-4, tra 9-4', { acento: '#e03a77' }),
  p('doc', 'Doca enana', 'Delosperma cooperi', 'cubresuelo', 'cubresuelo', 0.4, 0.1, 'sol', 'bajo', '#86a964', 'flo 10-4, tra 9-4', { acento: '#d343a5' }),
  p('sed', 'Sedum rastrero', 'Sedum spurium', 'cubresuelo', 'cubresuelo', 0.3, 0.1, 'sol', 'bajo', '#93ae5a', 'flo 11-2, tra 3-11', { acento: '#e57a9d' }),
  p('fru2', 'Frutilla silvestre', 'Fragaria chiloensis', 'cubresuelo', 'cubresuelo', 0.4, 0.15, 'media', 'medio', '#4f8e47', 'flo 9-11, cos 12-1, tra 3-6', { nat: true, acento: '#fdfdf6' }),
  p('aeo', 'Aeonium', 'Aeonium arboreum', 'suculenta', 'suculenta', 0.5, 0.6, 'sol', 'bajo', '#6e8f3e', 'tra 3-10'),
  p('aeop', 'Aeonium púrpura', 'Aeonium ‘Zwartkop’', 'suculenta', 'suculenta', 0.5, 0.6, 'sol', 'bajo', '#4f2b3b', 'tra 3-10'),
  p('ecv', 'Echeveria', 'Echeveria elegans', 'suculenta', 'suculenta', 0.2, 0.1, 'sol', 'bajo', '#a9c6b8', 'flo 8-11, tra 9-4', { hel: true }),
  p('semp', 'Siempreviva', 'Sempervivum tectorum', 'suculenta', 'suculenta', 0.2, 0.08, 'sol', 'bajo', '#8fa864', 'tra 3-11', { otono: '#9a4a4a' }),
  p('alo', 'Aloe arborescens', 'Aloe arborescens', 'suculenta', 'agave', 1, 1.2, 'sol', 'bajo', '#7ea57d', 'flo 6-8, tra 9-4', { tox: true }),
  p('agv', 'Agave azul', 'Agave americana', 'suculenta', 'agave', 1.6, 1.3, 'sol', 'bajo', '#8fb0ac', 'tra 3-11', { fmt: 'Bolsa 10 L', min: 25, cui: 'Las puntas pinchan: déjalo lejos de los senderos.' }),
  p('agt', 'Agave attenuata', 'Agave attenuata', 'suculenta', 'agave', 1, 1, 'sol', 'bajo', '#a6c59a', 'tra 9-4', { hel: true, fmt: 'Bolsa 5 L', min: 15 }),
  p('quis', 'Quisco', 'Leucostele chiloensis', 'suculenta', 'cactus', 0.5, 2.5, 'sol', 'bajo', '#5d8a56', 'flo 10-12, tra 9-4', { nat: true, acento: '#fffdf4', fmt: 'Bolsa 5 L', min: 20 }),
  p('asi', 'Asiento de suegra', 'Kroenleinia grusonii', 'suculenta', 'cactus', 0.5, 0.5, 'sol', 'bajo', '#7ba05a', 'tra 9-4', { acento: '#f1cf55' }),
  p('chag', 'Chagual', 'Puya chilensis', 'suculenta', 'agave', 1.4, 1.5, 'sol', 'bajo', '#8aa680', 'flo 9-11, tra 4-9', { nat: true, fmt: 'Bolsa 5 L', min: 20 }),
  p('jaz', 'Jazmín', 'Jasminum officinale', 'trepadora', 'trepadora', 1.5, 3, 'sol', 'medio', '#fffdf6', 'flo 10-3, pod 7-8, tra 3-10', { hoja: '#4b8142' }),
  p('jac2', 'Falso jazmín', 'Trachelospermum jasminoides', 'trepadora', 'trepadora', 1.5, 3, 'media', 'medio', '#fffef2', 'flo 10-12, pod 1-2, tra 3-10', { hoja: '#35703a' }),
  p('bug', 'Buganvilla', 'Bougainvillea glabra', 'trepadora', 'trepadora', 2, 4, 'sol', 'bajo', '#cf2c8a', 'flo 10-5, pod 8-9, tra 9-12', { hoja: '#538a42', hel: true }),
  p('gli', 'Glicina', 'Wisteria sinensis', 'trepadora', 'trepadora', 2.5, 5, 'sol', 'medio', '#a08bd8', 'flo 9-10, pod 7, tra 6-8', { hoja: '#7aa653', cad: true, tox: true, cui: 'Pide una estructura muy firme y dos podas: una en verano y otra en invierno.' }),
  p('cle', 'Clemátide', 'Clematis × jackmanii', 'trepadora', 'trepadora', 1, 3, 'media', 'medio', '#6a4bb5', 'flo 10-2, pod 7-8, tra 4-9', { hoja: '#578e47', cad: true, tox: true }),
  p('hie', 'Hiedra', 'Hedera helix', 'trepadora', 'trepadora', 1.5, 4, 'sombra', 'medio', '#3b6f3c', 'pod 9-3, tra 3-10', { hoja: '#3b6f3c', tox: true }),
  p('cop', 'Copihue', 'Lapageria rosea', 'trepadora', 'trepadora', 1, 3, 'sombra', 'alto', '#d92b4b', 'flo 2-6, tra 4-8', { nat: true, hoja: '#3a7440', cui: 'Quiere sombra fresca, suelo ácido con mucha materia orgánica y nada de viento.' }),
  p('rot', 'Rosa trepadora', 'Rosa ‘Pierre de Ronsard’', 'trepadora', 'rosal', 1.6, 3, 'sol', 'medio', '#f2a7b6', 'flo 10-4, pod 7-8, abo 9-2, tra 6-8', { hoja: '#4c8443', cad: true }),
]

const AROMATICAS: PlantDef[] = [
  p('alb', 'Albahaca', 'Ocimum basilicum', 'aromatica', 'mata', 0.3, 0.4, 'sol', 'alto', '#5aa13c', 'alm 8-10, tra 10-12, cos 12-4', { anual: true, prof: 20, hel: true, fam: 'Labiadas', cui: 'Pellizca las puntas para que se ramifique y no la dejes florecer.\nEl frío la quema: sácala al huerto cuando las noches estén tibias.' }),
  p('per4', 'Perejil', 'Petroselinum crispum', 'aromatica', 'mata', 0.25, 0.3, 'media', 'medio', '#4a9138', 'sie 8-3, cos 11-7', { anual: true, prof: 20, fam: 'Umbelíferas', ...sobre(30), cui: 'Demora hasta un mes en salir: remoja la semilla la noche anterior.' }),
  p('cil', 'Cilantro', 'Coriandrum sativum', 'aromatica', 'mata', 0.2, 0.3, 'media', 'medio', '#6aa848', 'sie 3-10, cos 4-12', { anual: true, prof: 20, fam: 'Umbelíferas', ...sobre(30), cui: 'Con calor se sube rápido: siembra poco cada tres semanas.' }),
  p('cib', 'Ciboulette', 'Allium schoenoprasum', 'aromatica', 'aliacea', 0.25, 0.3, 'sol', 'medio', '#c08fd2', 'flo 10-11, cos 9-5, tra 3-10', { hoja: '#4d9444', prof: 20, fam: 'Aliáceas' }),
  p('ore', 'Orégano', 'Origanum vulgare', 'aromatica', 'mata', 0.4, 0.35, 'sol', 'bajo', '#7ba052', 'flo 12-2, cos 11-4, pod 6-7, tra 3-10', { acento: '#e3b9d8', prof: 20, fam: 'Labiadas' }),
  p('men', 'Menta', 'Mentha spicata', 'aromatica', 'mata', 0.5, 0.4, 'media', 'alto', '#55a052', 'cos 9-5, pod 6-7, tra 3-10', { prof: 20, fam: 'Labiadas', cui: 'Se expande mucho por la raíz: mejor sola en su macetero.' }),
  p('mels', 'Melisa', 'Melissa officinalis', 'aromatica', 'mata', 0.5, 0.5, 'media', 'medio', '#8bb84c', 'cos 10-4, pod 6-7, tra 3-10', { prof: 20, fam: 'Labiadas' }),
  p('salv', 'Salvia de cocina', 'Salvia officinalis', 'aromatica', 'mata', 0.6, 0.6, 'sol', 'bajo', '#9db096', 'flo 10-12, cos 1-12, pod 8, tra 3-10', { acento: '#8f80cc', prof: 25, fam: 'Labiadas' }),
  p('ced', 'Cedrón', 'Aloysia citrodora', 'aromatica', 'arbusto', 1.2, 1.8, 'sol', 'medio', '#8db14f', 'flo 12-3, cos 11-4, pod 8, tra 9-11', { cad: true, acento: '#f3eef7', prof: 35, min: 12, fmt: 'Bolsa 3 L' }),
  p('laur', 'Laurel', 'Laurus nobilis', 'aromatica', 'arbusto', 1.5, 3, 'sol', 'medio', '#446f3a', 'cos 1-12, pod 9, tra 3-10', { prof: 40, min: 20, fmt: 'Bolsa 5 L' }),
  p('manz', 'Manzanilla', 'Matricaria chamomilla', 'aromatica', 'margarita', 0.25, 0.35, 'sol', 'medio', '#fffdf4', 'sie 3-9, flo 9-12, cos 10-12', { anual: true, hoja: '#7fae55', prof: 15, fam: 'Compuestas', ...sobre(50) }),
  p('bor', 'Borraja', 'Borago officinalis', 'aromatica', 'flor', 0.45, 0.6, 'sol', 'medio', '#5a78dc', 'sie 3-10, flo 9-1, cos 9-1', { anual: true, hoja: '#7ba566', prof: 25, fam: 'Borragináceas', ...sobre(20), cui: 'Llama a las abejas al huerto y sus flores se comen.' }),
  p('ene', 'Eneldo', 'Anethum graveolens', 'aromatica', 'raiz', 0.25, 0.7, 'sol', 'medio', '#7aab4c', 'sie 8-11, cos 10-2', { anual: true, prof: 25, fam: 'Umbelíferas', ...sobre(30) }),
  p('rud2', 'Ruda', 'Ruta graveolens', 'aromatica', 'arbusto', 0.6, 0.7, 'sol', 'bajo', '#87a992', 'flo 10-1, pod 8, tra 3-10', { acento: '#e8d64a', tox: true }),
]

const HORTALIZAS: PlantDef[] = [
  // De verano
  p('tmt', 'Tomate', 'Solanum lycopersicum', 'hortaliza', 'hortaliza', 0.6, 1.6, 'sol', 'alto', '#d4432f', 'alm 7-9, tra 10-11, cos 1-4, abo 11-1', { tutor: 1, prof: 35, hel: true, fam: 'Solanáceas', min: 10, cui: 'Ponle tutor al plantarlo y saca los brotes que nacen entre el tallo y las ramas.\nRiega abajo y parejo: los cambios bruscos parten la fruta.\nCosecha cuando tome color completo.' }),
  p('tch', 'Tomate cherry', 'Solanum lycopersicum var. cerasiforme', 'hortaliza', 'hortaliza', 0.5, 1.7, 'sol', 'alto', '#e5532b', 'alm 7-9, tra 10-11, cos 12-4, abo 11-1', { tutor: 1, prof: 30, hel: true, fam: 'Solanáceas', min: 10 }),
  p('pimn', 'Pimentón', 'Capsicum annuum', 'hortaliza', 'hortaliza', 0.45, 0.7, 'sol', 'alto', '#d9302a', 'alm 7-9, tra 10-11, cos 1-4, abo 11-1', { tutor: 1, prof: 30, hel: true, fam: 'Solanáceas', min: 7 }),
  p('aji', 'Ají', 'Capsicum annuum var. acuminatum', 'hortaliza', 'hortaliza', 0.4, 0.6, 'sol', 'medio', '#e8621f', 'alm 7-9, tra 10-11, cos 1-5, abo 11-1', { prof: 25, hel: true, fam: 'Solanáceas' }),
  p('berj', 'Berenjena', 'Solanum melongena', 'hortaliza', 'hortaliza', 0.6, 0.8, 'sol', 'alto', '#4b2a5c', 'alm 7-9, tra 10-11, cos 1-4, abo 11-1', { tutor: 1, prof: 35, hel: true, fam: 'Solanáceas', min: 7 }),
  p('zit', 'Zapallo italiano', 'Cucurbita pepo', 'hortaliza', 'zapallo', 0.9, 0.6, 'sol', 'alto', '#4f8f3a', 'sie 9-12, cos 11-3', { acento: '#f5b81f', prof: 35, hel: true, fam: 'Cucurbitáceas', ...sobre(8), cui: 'Coséchalo chico y seguido: así sigue produciendo.' }),
  p('zag', 'Zapallo camote', 'Cucurbita maxima', 'hortaliza', 'zapallo', 1.8, 0.5, 'sol', 'alto', '#578f3e', 'sie 10-11, cos 3-5', { acento: '#ee8a24', prof: 45, hel: true, fam: 'Cucurbitáceas', ...sobre(6), cui: 'Ocupa mucho espacio: déjalo en un borde para que se extienda hacia afuera.' }),
  p('but', 'Zapallo butternut', 'Cucurbita moschata', 'hortaliza', 'zapallo', 1.4, 0.5, 'sol', 'alto', '#64964a', 'sie 10-11, cos 2-4', { acento: '#dfa766', prof: 40, hel: true, fam: 'Cucurbitáceas', ...sobre(8) }),
  p('pep', 'Pepino', 'Cucumis sativus', 'hortaliza', 'zapallo', 0.5, 1.4, 'sol', 'alto', '#579a41', 'sie 10-12, cos 12-3', { acento: '#f3cf3a', tutor: 1, prof: 30, hel: true, fam: 'Cucurbitáceas', ...sobre(12), cui: 'Hazlo trepar por una malla: ahorra espacio y la fruta sale derecha.' }),
  p('melo', 'Melón', 'Cucumis melo', 'hortaliza', 'zapallo', 1, 0.4, 'sol', 'alto', '#6b9e4a', 'sie 10-11, cos 1-3', { acento: '#e7c25a', prof: 40, hel: true, fam: 'Cucurbitáceas', ...sobre(10) }),
  p('sand', 'Sandía', 'Citrullus lanatus', 'hortaliza', 'zapallo', 1.5, 0.4, 'sol', 'alto', '#6b9c5a', 'sie 10-11, cos 1-3', { acento: '#2f6b35', prof: 45, hel: true, fam: 'Cucurbitáceas', ...sobre(8) }),
  p('mzc', 'Choclo', 'Zea mays', 'hortaliza', 'maiz', 0.35, 2, 'sol', 'alto', '#6fa83f', 'sie 9-12, cos 12-4', { acento: '#ecc94b', prof: 35, hel: true, fam: 'Gramíneas', ...sobre(30), cui: 'Siémbralo en bloque y no en una sola hilera: así se poliniza bien.' }),
  p('pov', 'Poroto verde', 'Phaseolus vulgaris', 'hortaliza', 'mata', 0.25, 0.5, 'sol', 'medio', '#5f9f3f', 'sie 10-1, cos 12-4', { acento: '#8fc24d', prof: 25, hel: true, fam: 'Leguminosas', ...sobre(40) }),
  p('pog', 'Poroto granado', 'Phaseolus vulgaris', 'hortaliza', 'mata', 0.3, 0.6, 'sol', 'medio', '#6da047', 'sie 10-12, cos 1-4', { acento: '#d9a0a8', prof: 25, hel: true, fam: 'Leguminosas', ...sobre(35) }),
  p('papa', 'Papa', 'Solanum tuberosum', 'hortaliza', 'mata', 0.35, 0.6, 'sol', 'medio', '#558b3f', 'sie 8-10, cos 12-3', { acento: '#e6dcf2', prof: 40, hel: true, fam: 'Solanáceas', fmt: 'Papa semilla', cui: 'Arrímale tierra al tallo cuando mida unos 20 cm.\nCosecha cuando las hojas se sequen.' }),
  p('camo', 'Camote', 'Ipomoea batatas', 'hortaliza', 'zapallo', 0.6, 0.3, 'sol', 'medio', '#6f8f45', 'tra 10-11, cos 3-5', { prof: 35, hel: true, fam: 'Convolvuláceas' }),
  // De todo el año o media estación
  p('lec', 'Lechuga', 'Lactuca sativa', 'hortaliza', 'lechuga', 0.25, 0.25, 'media', 'alto', '#92c04c', 'alm 2-10, tra 3-11, cos 4-12', { prof: 15, fam: 'Compuestas', cui: 'Planta unas pocas cada dos o tres semanas para tener siempre.\nEn pleno verano dale sombra: con calor se sube a flor.' }),
  p('lem', 'Lechuga morada', 'Lactuca sativa ‘Lollo Rossa’', 'hortaliza', 'lechuga', 0.25, 0.2, 'media', 'alto', '#8a3f4c', 'alm 2-10, tra 3-11, cos 4-12', { prof: 15, fam: 'Compuestas' }),
  p('rucu', 'Rúcula', 'Eruca vesicaria', 'hortaliza', 'mata', 0.15, 0.2, 'media', 'medio', '#6aa546', 'sie 3-10, cos 4-12', { prof: 15, fam: 'Crucíferas', ...sobre(60) }),
  p('acel', 'Acelga', 'Beta vulgaris var. cicla', 'hortaliza', 'acelga', 0.3, 0.5, 'media', 'medio', '#3f8a3a', 'sie 8-4, cos 10-7', { acento: '#fbfbf2', prof: 25, fam: 'Amarantáceas', ...sobre(30), cui: 'Corta las hojas de afuera y deja el centro: rebrota por meses.' }),
  p('acr', 'Acelga de colores', 'Beta vulgaris ‘Bright Lights’', 'hortaliza', 'acelga', 0.3, 0.5, 'media', 'medio', '#4a8c3b', 'sie 8-4, cos 10-7', { acento: '#e5447a', prof: 25, fam: 'Amarantáceas', ...sobre(30) }),
  p('beta', 'Betarraga', 'Beta vulgaris', 'hortaliza', 'acelga', 0.15, 0.35, 'sol', 'medio', '#5a7f3c', 'sie 8-3, cos 11-6', { acento: '#a01f4d', prof: 25, fam: 'Amarantáceas', ...sobre(50) }),
  p('zan', 'Zanahoria', 'Daucus carota', 'hortaliza', 'raiz', 0.12, 0.3, 'sol', 'medio', '#5da13f', 'sie 8-3, cos 11-7', { acento: '#ef7e1f', prof: 30, fam: 'Umbelíferas', ...sobre(80), cui: 'Siembra directo, sin trasplantar, en tierra suelta y sin piedras.\nRalea a unos 5 cm cuando tengan tres hojas.' }),
  p('rab', 'Rabanito', 'Raphanus sativus', 'hortaliza', 'raiz', 0.1, 0.15, 'sol', 'medio', '#68a845', 'sie 3-11, cos 4-12', { acento: '#d92c56', prof: 15, fam: 'Crucíferas', ...sobre(100), cui: 'Está listo en cerca de un mes. Es ideal para que partan los niños.' }),
  p('cebn', 'Cebollín', 'Allium fistulosum', 'hortaliza', 'aliacea', 0.1, 0.4, 'sol', 'medio', '#5a9b4a', 'alm 2-9, tra 4-11, cos 6-1', { prof: 20, fam: 'Aliáceas', min: 2 }),
  // De invierno
  p('hab', 'Haba', 'Vicia faba', 'hortaliza', 'mata', 0.3, 1, 'sol', 'medio', '#7ba26b', 'sie 4-7, cos 9-12, flo 7-9', { acento: '#fbf6fa', prof: 30, fam: 'Leguminosas', ...sobre(20) }),
  p('arv', 'Arveja', 'Pisum sativum', 'hortaliza', 'mata', 0.2, 0.8, 'sol', 'medio', '#7cb35a', 'sie 5-8, cos 9-12, flo 8-10', { acento: '#fdf7fb', prof: 25, fam: 'Leguminosas', ...sobre(40) }),
  p('espi', 'Espinaca', 'Spinacia oleracea', 'hortaliza', 'lechuga', 0.2, 0.2, 'media', 'medio', '#3f7f35', 'sie 3-8, cos 5-10', { prof: 20, fam: 'Amarantáceas', ...sobre(40) }),
  p('repo', 'Repollo', 'Brassica oleracea var. capitata', 'hortaliza', 'col', 0.5, 0.35, 'sol', 'medio', '#8fbf83', 'alm 12-2, tra 2-4, cos 5-9', { prof: 30, fam: 'Crucíferas' }),
  p('rem', 'Repollo morado', 'Brassica oleracea var. capitata f. rubra', 'hortaliza', 'col', 0.5, 0.35, 'sol', 'medio', '#7a5487', 'alm 12-2, tra 2-4, cos 6-9', { prof: 30, fam: 'Crucíferas' }),
  p('coli', 'Coliflor', 'Brassica oleracea var. botrytis', 'hortaliza', 'col', 0.5, 0.45, 'sol', 'medio', '#7dab75', 'alm 12-2, tra 2-4, cos 5-9', { acento: '#fbf8e9', prof: 30, fam: 'Crucíferas' }),
  p('bro', 'Brócoli', 'Brassica oleracea var. italica', 'hortaliza', 'col', 0.45, 0.5, 'sol', 'medio', '#7aa58a', 'alm 1-3, tra 2-5, cos 5-10', { acento: '#4a7d3f', prof: 30, fam: 'Crucíferas', cui: 'Después de cortar la cabeza, déjalo: siguen saliendo brotes chicos.' }),
  p('bru', 'Repollito de Bruselas', 'Brassica oleracea var. gemmifera', 'hortaliza', 'col', 0.5, 0.7, 'sol', 'medio', '#86b178', 'alm 12-1, tra 2-3, cos 6-9', { acento: '#a7cf72', prof: 35, fam: 'Crucíferas' }),
  p('kale', 'Kale', 'Brassica oleracea var. sabellica', 'hortaliza', 'lechuga', 0.4, 0.6, 'sol', 'medio', '#4b7a55', 'alm 1-4, tra 3-5, cos 5-11', { prof: 30, fam: 'Crucíferas' }),
  p('nabo', 'Nabo', 'Brassica rapa', 'hortaliza', 'raiz', 0.15, 0.3, 'sol', 'medio', '#6ba34a', 'sie 2-5, cos 5-9', { acento: '#d8b0d4', prof: 20, fam: 'Crucíferas', ...sobre(60) }),
  p('pak', 'Pak choi', 'Brassica rapa var. chinensis', 'hortaliza', 'acelga', 0.2, 0.25, 'media', 'medio', '#4f9440', 'sie 3-8, cos 5-10', { acento: '#f4f9ea', prof: 20, fam: 'Crucíferas', ...sobre(40) }),
  p('ceb', 'Cebolla', 'Allium cepa', 'hortaliza', 'aliacea', 0.12, 0.4, 'sol', 'medio', '#5f9c55', 'alm 4-6, tra 7-9, cos 12-2', { prof: 25, fam: 'Aliáceas', min: 2, cui: 'Deja de regar cuando las hojas se doblen y sécalas unos días al sol.' }),
  p('ajo', 'Ajo', 'Allium sativum', 'hortaliza', 'aliacea', 0.12, 0.4, 'sol', 'bajo', '#7aa668', 'sie 4-6, cos 11-1', { prof: 20, fam: 'Aliáceas', fmt: 'Cabeza de ajo', pack: 10, min: 2, cui: 'Planta los dientes con la punta hacia arriba.' }),
  p('pue', 'Puerro', 'Allium ampeloprasum var. porrum', 'hortaliza', 'aliacea', 0.15, 0.5, 'sol', 'medio', '#6b9f7a', 'alm 12-3, tra 3-5, cos 6-10', { prof: 30, fam: 'Aliáceas', min: 2 }),
  p('apio', 'Apio', 'Apium graveolens', 'hortaliza', 'mata', 0.3, 0.5, 'media', 'alto', '#7fb551', 'alm 11-1, tra 1-4, cos 5-9', { prof: 30, fam: 'Umbelíferas' }),
  p('hin', 'Hinojo', 'Foeniculum vulgare', 'hortaliza', 'raiz', 0.25, 0.6, 'sol', 'medio', '#7db255', 'sie 1-4, cos 5-9', { acento: '#eef5dc', prof: 30, fam: 'Umbelíferas', ...sobre(30) }),
  p('achi', 'Achicoria', 'Cichorium intybus', 'hortaliza', 'lechuga', 0.25, 0.25, 'media', 'medio', '#7a2f45', 'alm 1-3, tra 2-5, cos 5-9', { prof: 20, fam: 'Compuestas' }),
  // Perennes
  p('fru', 'Frutilla', 'Fragaria × ananassa', 'hortaliza', 'frutilla', 0.3, 0.25, 'sol', 'medio', '#d92a34', 'tra 3-6, flo 8-10, cos 10-2, pod 6', { perenne: true, prof: 20, fam: 'Rosáceas', cui: 'Pon paja o corteza debajo para que la fruta no toque la tierra.\nRenuévalas cada tres años.' }),
  p('alca', 'Alcachofa', 'Cynara cardunculus var. scolymus', 'hortaliza', 'acanto', 1.2, 1.2, 'sol', 'medio', '#8c6fae', 'tra 2-5, cos 8-11, pod 1-2', { perenne: true, hoja: '#8dab93', prof: 45, fam: 'Compuestas', min: 12, fmt: 'Hijuelo' }),
  p('espa', 'Espárrago', 'Asparagus officinalis', 'hortaliza', 'raiz', 0.4, 1.2, 'sol', 'medio', '#7fb35c', 'tra 7-9, cos 9-11', { perenne: true, prof: 45, fam: 'Asparagáceas', min: 8, fmt: 'Corona', cui: 'Ten paciencia: recién se cosecha desde el segundo o tercer año.' }),
  p('ruib', 'Ruibarbo', 'Rheum rhabarbarum', 'hortaliza', 'acelga', 0.9, 0.7, 'media', 'medio', '#4b8a3e', 'tra 6-8, cos 10-2', { perenne: true, cad: true, acento: '#cc3552', prof: 45, fam: 'Poligonáceas', min: 10, fmt: 'Bolsa 3 L', tox: true, cui: 'Se comen solo los tallos: las hojas son tóxicas.' }),
]

export const PLANTAS: PlantDef[] = [
  ...HORTALIZAS, ...AROMATICAS, ...FRUTALES, ...PERENNES, ...ANUALES, ...BULBOS, ...GRAMINEAS, ...ARBUSTOS, ...VARIAS, ...ARBOLES,
]

/** Las que venían en la primera versión: si Caro quitó alguna, no se la volvemos a poner. */
export const PLANTAS_V1 = new Set(['lav', 'rom', 'aga', 'sal', 'gau', 'fes', 'sti', 'hor', 'hel', 'chi', 'pit', 'lan', 'tom', 'aeo', 'tmt', 'dic', 'oli', 'qui'])
