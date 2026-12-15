import { defineConfig, f } from 'atril-cms'

/**
 * Todo lo que Caro ve en su sitio se edita aquí. Solo los textos de interfaz (menú, "desliza →",
 * "Antes / Después", etiquetas para lectores de pantalla) siguen en ../src/i18n/es.json.
 */

/** Los servicios, para elegir el tipo de cada trabajo. */
const SERVICIOS = {
  diagnostico: 'Diagnóstico y rescate de plantas',
  plagas: 'Control de plagas',
  trasplantes: 'Trasplantes',
  mantencion: 'Mantención de jardines',
  huertos: 'Huertos y hortalizas',
  nutricion: 'Nutrición y fertilización',
  asesoria: 'Asesoría y plan de cuidado',
}

const RESALTADO =
  'Cada línea del título va en un renglón. Encierra entre llaves {así} las palabras que van destacadas en verde.'

export default defineConfig({
  site: {
    name: 'Caro Cerón',
    url: 'https://carolinaceron.cl',
  },
  collections: {
    portada: {
      type: 'single',
      label: 'Portada',
      description: 'Lo primero que ve quien entra al sitio.',
      fields: {
        etiqueta: f.text({ label: 'Etiqueta sobre el título (opcional)', help: 'Si la dejas vacía, no aparece.', max: 50, placeholder: 'Visitas a domicilio · Santiago' }),
        titulo: f.textarea({ label: 'Título', help: RESALTADO, required: true, rows: 3, max: 60 }),
        bajada: f.textarea({ label: 'Texto bajo el título', help: 'Dos o tres frases sobre lo que haces.', required: true, max: 260, rows: 4 }),
        bajada_movil: f.textarea({
          label: 'Texto bajo el título, versión corta para celular (opcional)',
          help: 'Si lo dejas vacío, en el celular se muestra el texto completo.',
          max: 180,
          rows: 3,
        }),
        nota: f.text({ label: 'Nota escrita a mano', help: 'La frase con letra manuscrita junto al botón.', max: 40 }),
        boton: f.text({ label: 'Botón de WhatsApp', required: true, max: 30 }),
        boton_secundario: f.text({ label: 'Botón para ver servicios', required: true, max: 24 }),
        cinta: f.textarea({
          label: 'Palabras de la cinta',
          help: 'La franja que se mueve bajo la portada. Una palabra o frase corta por línea.',
          rows: 6,
        }),
        sello: f.textarea({
          label: 'Sello que gira',
          help: 'Dos frases cortas, una por línea. Se escriben en mayúsculas alrededor del sello.',
          rows: 2,
          max: 40,
        }),
        ficha_titulo: f.text({ label: 'Título de la ficha', help: 'La ficha de herbario junto a la planta.', required: true, max: 24 }),
        ficha: f.list({
          label: 'Líneas de la ficha',
          itemLabel: 'etiqueta',
          min: 1,
          max: 4,
          fields: {
            etiqueta: f.text({ label: 'Etiqueta', required: true, max: 12, placeholder: 'Nombre' }),
            valor: f.text({ label: 'Valor', required: true, max: 24 }),
          },
        }),
      },
    },

    secciones: {
      type: 'single',
      label: 'Títulos de secciones',
      description: 'Los títulos de Servicios y Trabajos. Los de las otras secciones están en cada una.',
      fields: {
        servicios_titulo: f.text({ label: 'Título de Servicios', required: true, max: 40 }),
        servicios_nota: f.text({ label: 'Nota a mano junto al título de Servicios', max: 20 }),
        servicios_bajada: f.textarea({ label: 'Texto junto al título de Servicios', max: 160, rows: 2 }),
        trabajos_titulo: f.text({ label: 'Título de Trabajos', required: true, max: 40 }),
      },
    },

    servicios: {
      type: 'list',
      label: 'Servicios',
      singular: 'servicio',
      titleField: 'titulo',
      description: 'Las tarjetas de servicios, en el orden en que aparecen.',
      fields: {
        titulo: f.text({ label: 'Nombre del servicio', required: true, max: 40 }),
        texto: f.textarea({ label: 'Descripción', required: true, max: 180, rows: 3 }),
        texto_movil: f.textarea({
          label: 'Descripción corta para celular (opcional)',
          help: 'Si la dejas vacía, en el celular se muestra la descripción completa.',
          max: 110,
          rows: 2,
        }),
        precio: f.text({ label: 'Precio', placeholder: 'Precio según visita', help: 'Por ejemplo "Precio según visita" o "Desde $15.000".', max: 30 }),
        nota: f.text({ label: 'Nota escrita a mano (opcional)', max: 30 }),
        icono: f.select({
          label: 'Ícono',
          required: true,
          options: {
            diagnostico: 'Diagnóstico',
            plagas: 'Control de plagas',
            nutricion: 'Nutrición',
            trasplantes: 'Trasplantes',
            mantencion: 'Mantención',
            huertos: 'Huertos',
            asesoria: 'Asesoría',
          },
        }),
      },
    },

    plano: {
      type: 'single',
      label: 'Plano y presupuesto',
      description: 'La franja bajo los servicios que ofrece el plano y presupuesto de un jardín.',
      fields: {
        mostrar: f.boolean({ label: 'Mostrar en el sitio' }),
        titulo: f.text({ label: 'Título', required: true, max: 50 }),
        texto: f.textarea({ label: 'Texto', required: true, max: 260, rows: 4 }),
        nota: f.text({ label: 'Nota escrita a mano (opcional)', max: 40 }),
        boton: f.text({ label: 'Texto del botón', required: true, max: 30 }),
        mensaje: f.text({
          label: 'Mensaje inicial de WhatsApp',
          help: 'Lo que aparece escrito cuando alguien aprieta el botón.',
          max: 120,
        }),
      },
    },

    proceso: {
      type: 'single',
      label: 'Cómo trabajo',
      fields: {
        titulo: f.text({ label: 'Título', required: true, max: 40 }),
        pasos: f.list({
          label: 'Pasos',
          itemLabel: 'titulo',
          min: 1,
          max: 5,
          fields: {
            titulo: f.text({ label: 'Paso', required: true, max: 40 }),
            texto: f.textarea({ label: 'Explicación', required: true, max: 160, rows: 3 }),
          },
        }),
      },
    },

    trabajos: {
      type: 'list',
      label: 'Trabajos',
      singular: 'trabajo',
      titleField: 'titulo',
      description: 'Fotos de antes y después de tus trabajos. En el sitio solo aparecen los que tienen las dos fotos.',
      fields: {
        titulo: f.text({ label: 'Título', required: true, max: 50, placeholder: 'Jardín seco → verde otra vez' }),
        categoria: f.select({ label: 'Servicio', required: true, options: SERVICIOS }),
        comuna: f.text({ label: 'Comuna', max: 30 }),
        antes: f.image({ label: 'Foto de antes' }),
        despues: f.image({ label: 'Foto de después' }),
      },
    },

    sobre_mi: {
      type: 'single',
      label: 'Sobre mí',
      fields: {
        titulo: f.textarea({ label: 'Título', help: RESALTADO, required: true, rows: 2, max: 60 }),
        texto: f.textarea({
          label: 'Presentación',
          help: 'Deja una línea en blanco entre párrafos.',
          required: true,
          rows: 8,
          max: 1200,
        }),
        foto: f.image({ label: 'Tu foto' }),
        saludo: f.text({ label: 'Saludo junto a la foto', max: 16, placeholder: '¡hola!' }),
        datos: f.list({
          label: 'Datos',
          help: 'Las líneas cortas junto a tu foto.',
          itemLabel: 'etiqueta',
          max: 4,
          fields: {
            etiqueta: f.text({ label: 'Etiqueta', required: true, max: 30, placeholder: 'Formación' }),
            valor: f.text({ label: 'Valor', required: true, max: 60 }),
            cursiva: f.boolean({ label: 'En cursiva (por ejemplo, un nombre científico)' }),
          },
        }),
        firma: f.text({ label: 'Firma', max: 20, placeholder: '— Caro' }),
      },
    },

    contacto: {
      type: 'single',
      label: 'Contacto',
      fields: {
        whatsapp: f.text({ label: 'WhatsApp', help: 'Con código de país, por ejemplo 56912345678.', required: true, max: 20 }),
        mensaje: f.text({
          label: 'Mensaje inicial de WhatsApp',
          help: 'Lo que aparece escrito cuando alguien aprieta el botón.',
          max: 120,
        }),
        correo: f.text({ label: 'Correo', max: 80 }),
        comunas: f.text({ label: 'Comunas donde atiendes', max: 120 }),
        titulo: f.textarea({ label: 'Título de la sección', help: RESALTADO, required: true, rows: 2, max: 50 }),
        bajada: f.textarea({ label: 'Texto de la sección', max: 200, rows: 3 }),
        boton: f.text({ label: 'Botón de WhatsApp', required: true, max: 30 }),
        nota: f.text({ label: 'Nota escrita a mano (opcional)', help: 'Bajo la vista previa del chat. Si la dejas vacía, no aparece.', max: 30 }),
        chat_nombre: f.text({ label: 'Nombre en el chat de ejemplo', required: true, max: 30 }),
        chat_respuesta: f.textarea({
          label: 'Tu respuesta en el chat de ejemplo',
          help: 'El primer mensaje es el de WhatsApp de arriba.',
          required: true,
          max: 120,
          rows: 2,
        }),
      },
    },

    datos_sitio: {
      type: 'single',
      label: 'Google',
      description: 'Cómo aparece el sitio en Google y al compartirlo.',
      fields: {
        titulo: f.text({ label: 'Título', required: true, max: 65 }),
        descripcion: f.textarea({ label: 'Descripción', required: true, max: 160, rows: 3 }),
      },
    },

    marca: {
      type: 'single',
      label: 'Nombre y pie de página',
      fields: {
        nombre: f.text({ label: 'Nombre', help: 'En el logo, el pie y la ficha para Google.', required: true, max: 30 }),
        profesion: f.text({ label: 'Profesión bajo el nombre', help: 'Va con letra manuscrita junto al logo.', required: true, max: 30 }),
        pie: f.text({
          label: 'Línea del pie',
          help: 'Va después de "© año · tu nombre ·".',
          required: true,
          max: 60,
          placeholder: 'Ingeniera agrónoma · Santiago, Chile',
        }),
        pie_nota: f.text({ label: 'Nota escrita a mano del pie', max: 50 }),
      },
    },
  },
})
