import { DOCUMENTOS } from '../conocimiento/catalogo-fuentes.ts';
import {
  CATECISMOS_ANTIGUOS,
  catecismoAntiguo,
  rutaAntigua,
} from '../conocimiento/catecismos-antiguos.ts';
import type { RepositorioCatecismo } from '../dominio/catecismo.ts';
import { TOTAL_NUMERALES } from '../dominio/catecismo.ts';
import { leerTramo, referencia, tramo } from '../dominio/cita.ts';
import type { RepositorioSecciones } from '../dominio/seccion.ts';

/** Lo que buscadores y vistas previas saben de una página antes de ejecutar nada. */
interface Pagina {
  titulo: string;
  descripcion: string;
  estado?: 404;
  /** Solo se ofrece a los buscadores lo que tiene contenido propio y público. */
  indexable?: boolean;
  /** El camino hasta la página, para los datos estructurados. */
  migas?: [nombre: string, ruta: string][];
}

interface Dependencias {
  catecismo: Pick<RepositorioCatecismo, 'numeral'>;
  secciones: Pick<RepositorioSecciones, 'todas'>;
  /** Si los derechos permiten enseñar el texto (ADR-006). */
  muestraTexto: boolean;
  /** En este equipo no hay nada que ofrecer a un buscador. */
  modoLocal: boolean;
  /** Dirección pública, sin barra final. Sin ella no se dan direcciones absolutas. */
  urlPublica: string | null;
  /** El `index.html` construido, que cambia si se vuelve a compilar. */
  plantilla: () => string;
}

const NOMBRE = 'El Scriptorio';
const LARGO_DESCRIPCION = 155;

const FIJAS: Record<string, Pagina> = {
  '/': {
    titulo: `${NOMBRE}: estudia el Catecismo de la Iglesia Católica`,
    descripcion:
      'Pregunta, busca y estudia la fe católica en sus catecismos, con respuestas que muestran de dónde sale cada cosa.',
    indexable: true,
  },
  '/catecismo': {
    titulo: `Catecismo de la Iglesia Católica · ${NOMBRE}`,
    descripcion:
      'Los 2865 numerales del Catecismo por partes y capítulos: la fe, los sacramentos, la vida en Cristo y la oración.',
    indexable: true,
  },
  '/biblioteca': {
    titulo: `Biblioteca · ${NOMBRE}`,
    descripcion:
      'Sagrada Escritura, liturgia, santos, arte sacro, simbología e historia de la Iglesia.',
    indexable: true,
  },
  '/preguntas-frecuentes': {
    titulo: `Preguntas frecuentes · ${NOMBRE}`,
    descripcion:
      'En qué se basan las respuestas, de dónde sale el texto del Catecismo y qué pasa con lo que preguntas.',
    indexable: true,
  },
  '/contacto': {
    titulo: `Contacto · ${NOMBRE}`,
    descripcion: 'Escribe para pedir soporte o enviar una petición, queja, reclamo o sugerencia.',
    indexable: true,
  },
  '/acerca': {
    titulo: `Acerca de · ${NOMBRE}`,
    descripcion: 'Qué es El Scriptorio, de dónde salen sus respuestas y qué hace con tus datos.',
    indexable: true,
  },
};

const PERSONAL: Pagina = { titulo: NOMBRE, descripcion: 'Tu espacio de estudio en este equipo.' };
const PERSONALES =
  /^\/(?:estudio$|cuaderno(?:\/|$)|biblioteca\/(?:recursos|diccionario)$|configuracion(?:\/|$))/;

const recortar = (texto: string) => {
  const limpio = texto.replace(/\s+/g, ' ');
  if (limpio.length <= LARGO_DESCRIPCION) return limpio;
  return `${limpio.slice(0, limpio.lastIndexOf(' ', LARGO_DESCRIPCION))}…`;
};

const escapar = (texto: string) =>
  texto
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');

export function crearPaginas(d: Dependencias) {
  const describir = (ruta: string): Pagina => {
    const fija = FIJAS[ruta];
    if (fija) return fija;
    if (PERSONALES.test(ruta)) return PERSONAL;
    const idFuente = /^\/biblioteca\/fuentes\/([^/]+)$/.exec(ruta)?.[1];
    const fuente = DOCUMENTOS.find((d) => d.id === idFuente);
    if (fuente) {
      return {
        titulo: `${fuente.titulo} · ${NOMBRE}`,
        descripcion: `${fuente.institucion}. Temas relacionados: ${fuente.temas.join(', ')}.`,
      };
    }

    const [, idAntiguo, idSeccion] =
      /^\/biblioteca\/antiguos\/([^/]+)(?:\/([^/]+))?$/.exec(ruta) ?? [];
    const antiguo = catecismoAntiguo(idAntiguo);
    const parte = antiguo?.secciones.find((s) => s.id === idSeccion);
    if (antiguo && (parte || !idSeccion)) {
      const portada = rutaAntigua(antiguo.id);
      return {
        titulo: `${parte?.titulo ?? antiguo.titulo} · ${antiguo.autor} · ${NOMBRE}`,
        descripcion: `${antiguo.titulo}, de ${antiguo.autor}. ${antiguo.edicion}. ${antiguo.resumen}`,
        indexable: true,
        migas: [
          ['Biblioteca', '/biblioteca'],
          [antiguo.titulo, portada],
          ...(parte ? [[parte.titulo, ruta] satisfies [string, string]] : []),
        ],
      };
    }

    const [, coleccion, resto = ''] = ruta.match(/^\/(catecismo|biblioteca)\/([^/]+)$/) ?? [];
    if (coleccion === 'biblioteca') {
      const seccion = d.secciones.todas().find((s) => s.slug === resto);
      // Aún no tienen contenido: no se indexan hasta que lo tengan.
      if (seccion) {
        return { titulo: `${seccion.nombre} · ${NOMBRE}`, descripcion: seccion.resumen };
      }
    }
    const leido = coleccion === 'catecismo' ? leerTramo(resto) : null;
    const numeral = leido && d.catecismo.numeral(leido.desde);
    if (leido && numeral) {
      const { epigrafe, titulo, texto } = numeral;
      const lugar = epigrafe && epigrafe !== 'Resumen' ? epigrafe : titulo;
      const cual = tramo(leido.desde, leido.hasta);
      return {
        titulo: `Catecismo ${cual}: ${lugar} · ${NOMBRE}`,
        descripcion: d.muestraTexto
          ? recortar(texto)
          : `${referencia(leido.desde, leido.hasta)}. ${lugar}.`,
        // Los tramos repiten numerales que ya tienen su página.
        indexable: d.muestraTexto && leido.desde === leido.hasta,
        migas: [
          ['Catecismo', '/catecismo'],
          [cual, ruta],
        ],
      };
    }
    return {
      titulo: `Página no encontrada · ${NOMBRE}`,
      descripcion: 'Esta dirección no existe en El Scriptorio.',
      estado: 404,
    };
  };

  const estructurados = (ruta: string, { descripcion, migas }: Pagina) => {
    if (ruta === '/') {
      return {
        '@type': 'WebSite',
        name: NOMBRE,
        url: `${d.urlPublica}/`,
        description: descripcion,
        inLanguage: 'es-CO',
      };
    }
    return (
      migas && {
        '@type': 'BreadcrumbList',
        itemListElement: migas.map(([name, destino], i) => ({
          '@type': 'ListItem',
          position: i + 1,
          name,
          item: `${d.urlPublica}${destino}`,
        })),
      }
    );
  };

  const cabecera = (ruta: string, pagina: Pagina): string => {
    const { titulo, descripcion } = pagina;
    const meta = (clave: 'name' | 'property', nombre: string, valor: string) =>
      `<meta ${clave}="${nombre}" content="${escapar(valor)}" />`;
    const etiquetas = [
      `<title>${escapar(titulo)}</title>`,
      meta('name', 'description', descripcion),
      meta('property', 'og:site_name', NOMBRE),
      meta('property', 'og:type', pagina.migas ? 'article' : 'website'),
      meta('property', 'og:locale', 'es_CO'),
      meta('property', 'og:title', titulo),
      meta('property', 'og:description', descripcion),
      meta('name', 'twitter:card', 'summary_large_image'),
    ];
    if (d.modoLocal || !pagina.indexable) etiquetas.push(meta('name', 'robots', 'noindex'));
    if (d.urlPublica && !pagina.estado) {
      const datos = estructurados(ruta, pagina);
      etiquetas.push(
        `<link rel="canonical" href="${escapar(d.urlPublica + ruta)}" />`,
        meta('property', 'og:url', d.urlPublica + ruta),
        meta('property', 'og:image', `${d.urlPublica}/compartir.png`),
        meta('property', 'og:image:width', '1200'),
        meta('property', 'og:image:height', '630'),
        meta('property', 'og:image:alt', 'El Scriptorio, para estudiar el Catecismo'),
      );
      if (datos) {
        const json = JSON.stringify({ '@context': 'https://schema.org', ...datos });
        etiquetas.push(
          `<script type="application/ld+json">${json.replaceAll('<', '\\u003c')}</script>`,
        );
      }
    }
    return etiquetas.join('\n    ');
  };

  const sinCabecera = (plantilla: string) =>
    plantilla
      .replace(/\s*<title>.*?<\/title>/s, '')
      .replace(/\s*<meta name="description"[^>]*>/, '');

  return {
    html(ruta: string): { cuerpo: string; estado: 200 | 404 } {
      const limpia = ruta.length > 1 ? ruta.replace(/\/+$/, '') : ruta;
      const pagina = describir(limpia);
      const cuerpo = sinCabecera(d.plantilla()).replace(
        '</head>',
        () => `  ${cabecera(limpia, pagina)}\n  </head>`,
      );
      return { cuerpo, estado: pagina.estado ?? 200 };
    },

    robots(): string {
      if (d.modoLocal) return 'User-agent: *\nDisallow: /\n';
      const mapa = d.urlPublica ? `\nSitemap: ${d.urlPublica}/sitemap.xml\n` : '';
      return `User-agent: *\nDisallow: /graphql\nDisallow: /estudio\n${mapa}`;
    },

    /** Nulo cuando no hay direcciones públicas que listar. */
    sitemap(): string | null {
      if (d.modoLocal || !d.urlPublica) return null;
      const numerales = d.muestraTexto
        ? Array.from({ length: TOTAL_NUMERALES }, (_, i) => `/catecismo/${i + 1}`)
        : [];
      const antiguos = CATECISMOS_ANTIGUOS.flatMap((c) => [
        rutaAntigua(c.id),
        ...c.secciones.map((s) => rutaAntigua(c.id, s.id)),
      ]);
      const direcciones = [...Object.keys(FIJAS), ...antiguos, ...numerales]
        .map((ruta) => `  <url><loc>${escapar(d.urlPublica + ruta)}</loc></url>`)
        .join('\n');
      return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${direcciones}\n</urlset>\n`;
    },
  };
}
