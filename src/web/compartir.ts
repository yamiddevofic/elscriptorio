import { referencia, tramo } from '../dominio/cita.ts';
import { citaDe, direccionDeCita } from './citas.ts';
import type { NumeralVista } from './consultas.ts';
import type { Turno } from './estudio.ts';
import { comoLinea, complementosDe } from './fuentes.ts';
import type { Compartible, Fragmento, Pasaje, TextoActivo } from './pasaje.ts';

const EN_ESTE_EQUIPO =
  /^(?:localhost|127\.|\[?::1\]?|10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)/i;
const direccionLocal = (host: string) =>
  EN_ESTE_EQUIPO.test(host) || host.includes(':') || host.endsWith('.local');

/** Desde este equipo, la dirección propia no le sirve a nadie más: se da la de la edición oficial. */
export const direccionDe = (desde: number, hasta: number, pagina: string) =>
  direccionLocal(location.hostname)
    ? pagina
    : `${location.origin}/catecismo/${tramo(desde, hasta)}`;

export const compartirPasaje = ({ numero, cita, pagina }: Pasaje): Compartible => ({
  titulo: `Catecismo ${numero}`,
  texto: `«${cita}»`,
  referencia: referencia(numero),
  url: direccionDe(numero, numero, pagina),
});

/** Un pasaje de un catecismo antiguo viaja con su libro y su año: no debe pasar por el actual. */
export const compartirAntiguo = (numeral: NumeralVista): Compartible => ({
  titulo: numeral.titulo,
  texto: `«${numeral.texto ?? ''}»`,
  referencia: `Catecismo antiguo de ${numeral.antiguo?.libro}. ${numeral.titulo}`,
  url: direccionDeCita(numeral),
});

/** Una selección de Astete conserva la referencia a la sección y al bloque de origen. */
export function compartirTextoAstete({ origen, texto, rango }: TextoActivo): Compartible {
  const local = direccionLocal(location.hostname);
  const url = rango
    ? `${location.origin}/biblioteca/antiguos/astete/${rango.seccion}#p-${rango.desdeBloque}`
    : null;
  return {
    titulo: 'Fragmento de Astete',
    texto: `«${texto}»`,
    referencia: `${origen}. Gaspar Astete, Catecismo de la doctrina cristiana, edición de 1787.`,
    url: local ? null : url,
  };
}

/** De varios numerales se comparte dónde están; el texto se lee en su sitio. */
export const compartirTramo = (numerales: NumeralVista[]): Compartible | null => {
  const [primero] = numerales;
  const ultimo = numerales.at(-1);
  if (!primero || !ultimo) return null;
  const cita = referencia(primero.numero, ultimo.numero);
  return {
    titulo: `Catecismo ${tramo(primero.numero, ultimo.numero)}`,
    texto: primero.epigrafe ?? primero.titulo,
    referencia: cita,
    url: direccionDe(primero.numero, ultimo.numero, primero.pagina),
  };
};

/** Quien la reciba debe saber quién la escribió, en qué se apoya y si está completa. */
export function compartirRespuesta(turno: Turno): Compartible {
  const { texto, partes, numerales, cierre } = turno;
  const antiguo = numerales[0]?.antiguo;
  const respuesta = partes
    .map((p) => (p.tipo === 'texto' ? p.texto : ` (${citaDe(p.numero, numerales).referencia})`))
    .join('')
    .replace(/\[(N\d+)\]/g, (_, etiqueta) =>
      turno.materiales.some((m) => m.etiqueta === etiqueta && m.clase === 'recurso')
        ? '(recurso personal)'
        : '(nota personal)',
    )
    .trim();
  // Las notas y los recursos son personales: al compartir se dice que hay uno, no cuál.
  const fuentes = complementosDe({ ...turno, materiales: [] }).map(comoLinea);
  return {
    titulo: texto,
    texto: [
      texto,
      respuesta,
      ...(cierre === 'cortada' ? ['(La respuesta quedó incompleta.)'] : []),
      ...(fuentes.length ? [fuentes.join('\n')] : []),
    ].join('\n\n'),
    referencia: antiguo
      ? `Respuesta redactada por IA a partir de un catecismo antiguo: ${antiguo.libro}`
      : numerales.length
        ? 'Respuesta redactada por IA a partir del Catecismo de la Iglesia Católica'
        : 'Respuesta redactada por IA, sin citas del Catecismo',
    url: numerales[0] ? direccionDeCita(numerales[0]) : null,
  };
}

/** Un trozo suelto dice menos que la respuesta: lleva la pregunta y quién lo escribió. */
export const compartirFragmento = ({ pregunta, texto, pagina }: Fragmento): Compartible => ({
  titulo: pregunta,
  // Suelta, una etiqueta como [F1] no lleva a ninguna parte.
  texto: `«${texto.replace(/\s*\[[FN]\d+\]/g, '')}»`,
  referencia: `Fragmento de una respuesta redactada por IA a «${pregunta}»`,
  url: pagina,
});

export const comoTexto = ({ texto, referencia: de }: Compartible) => `${texto}\n— ${de}`;

/** Un enlace más largo falla en varios servicios. */
const MAX_ENLACE = 1200;

const acortar = (texto: string) =>
  texto.length > MAX_ENLACE ? `${texto.slice(0, MAX_ENLACE)}…` : texto;

/** Un texto recortado solo sirve si va con la dirección donde leerlo entero. */
export const cabeEnRedes = (c: Compartible) => !!c.url || c.texto.length <= MAX_ENLACE;

/** Enlaces normales: nada se envía a estos servicios hasta que la persona los abre. */
export function redes(c: Compartible): { nombre: string; url: string }[] {
  const texto = comoTexto({ ...c, texto: acortar(c.texto) });
  const conEnlace = c.url ? `${texto}\n${c.url}` : texto;
  const con = (base: string, datos: Record<string, string>) =>
    `${base}?${Object.entries(datos)
      .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
      .join('&')}`;
  return [
    { nombre: 'WhatsApp', url: con('https://wa.me/', { text: conEnlace }) },
    {
      nombre: 'Telegram',
      url: con('https://t.me/share/url', { url: c.url ?? c.referencia, text: texto }),
    },
    { nombre: 'X', url: con('https://x.com/intent/post', { text: conEnlace }) },
    { nombre: 'Correo', url: con('mailto:', { subject: c.titulo, body: conEnlace }) },
  ];
}

const LADO = 1080;
const MARGEN = 96;
/** Un texto más largo no se leería en una imagen. */
export const MAX_IMAGEN = 700;

function enLineas(lienzo: CanvasRenderingContext2D, texto: string, ancho: number): string[][] {
  return texto
    .split(/\n+/u)
    .map((parrafo) => parrafo.trim())
    .filter(Boolean)
    .map((parrafo) => {
      const lineas: string[] = [];
      let actual = '';
      for (const palabra of parrafo.split(/\s+/u)) {
        if (lienzo.measureText(palabra).width > ancho) {
          if (actual) lineas.push(actual);
          actual = '';
          let parte = '';
          for (const caracter of palabra) {
            if (parte && lienzo.measureText(parte + caracter).width > ancho) {
              lineas.push(parte);
              parte = caracter;
            } else parte += caracter;
          }
          actual = parte;
          continue;
        }
        const prueba = actual ? `${actual} ${palabra}` : palabra;
        if (actual && lienzo.measureText(prueba).width > ancho) {
          lineas.push(actual);
          actual = palabra;
        } else actual = prueba;
      }
      if (actual) lineas.push(actual);
      return lineas;
    });
}

/** Dibuja la cita en un cuadrado con los colores del tema actual. */
export async function comoImagen({ texto, referencia: de }: Compartible): Promise<Blob | null> {
  const lienzo = document.createElement('canvas');
  lienzo.width = LADO;
  lienzo.height = LADO;
  const c = lienzo.getContext('2d');
  if (!c) return null;
  const { color, backgroundColor } = getComputedStyle(document.documentElement);
  await Promise.all([
    document.fonts.load('500 68px "Literata Variable"', texto),
    document.fonts.load('600 24px "Schibsted Grotesk Variable"', de),
  ]);
  c.fillStyle = backgroundColor;
  c.fillRect(0, 0, LADO, LADO);
  c.fillStyle = color;

  const ancho = LADO - 2 * MARGEN;
  const tamanoPie = 24;
  const altoLineaPie = tamanoPie * 1.4;
  c.font = `600 ${tamanoPie}px "Schibsted Grotesk Variable", system-ui, sans-serif`;
  const lineasPie = enLineas(c, de, ancho).flat();
  const altoPie = 3 + 20 + lineasPie.length * altoLineaPie;
  const yRegla = LADO - MARGEN - altoPie;
  const inicioTexto = MARGEN + 24;
  const finTexto = yRegla - 48;
  const altoDisponible = finTexto - inicioTexto;

  let cuerpo = 68;
  let parrafos: string[][] = [];
  let altoTexto = 0;
  for (let tamano = 68; tamano >= 24; tamano -= 2) {
    cuerpo = tamano;
    c.font = `500 ${cuerpo}px "Literata Variable", Georgia, serif`;
    parrafos = enLineas(c, texto, ancho);
    const interlineado = cuerpo * 1.32;
    altoTexto = parrafos.reduce(
      (alto, lineas, indice) =>
        alto + lineas.length * interlineado + (indice > 0 ? cuerpo * 0.55 : 0),
      0,
    );
    if (altoTexto <= altoDisponible) break;
  }

  c.textBaseline = 'top';
  let y = inicioTexto + Math.max(0, (altoDisponible - altoTexto) / 2);
  parrafos.forEach((lineas, indice) => {
    if (indice > 0) y += cuerpo * 0.55;
    for (const linea of lineas) {
      c.fillText(linea, MARGEN, y);
      y += cuerpo * 1.32;
    }
  });

  c.font = `600 ${tamanoPie}px "Schibsted Grotesk Variable", system-ui, sans-serif`;
  c.fillRect(MARGEN, yRegla, 64, 3);
  lineasPie.forEach((linea, indice) => {
    c.fillText(linea, MARGEN, yRegla + 22 + indice * altoLineaPie);
  });
  return new Promise((resolver) => lienzo.toBlob(resolver, 'image/png'));
}

export function descargar(contenido: Blob, nombre: string) {
  const enlace = document.createElement('a');
  enlace.href = URL.createObjectURL(contenido);
  enlace.download = nombre;
  enlace.click();
  setTimeout(() => URL.revokeObjectURL(enlace.href), 10_000);
}
