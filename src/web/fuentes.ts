import type { DocumentoVista, MaterialVista } from './consultas.ts';
import { rutaDeTermino } from './diccionario.ts';
import { rutaDeRecurso } from './recursos.ts';

/** Lo que complementa al Catecismo en una respuesta: documentos de la Biblioteca, notas y recursos propios. */
export interface Complemento {
  etiqueta: string;
  nombre: string;
  /** Dirección pública; las notas no la tienen. */
  url: string | null;
  /** Dónde está dentro de la aplicación. */
  ruta: string | null;
}

export interface ConComplementos {
  materiales?: MaterialVista[];
  documentos?: DocumentoVista[];
  documentosConsultados?: boolean;
}

export const ETIQUETAS = /(\[[FN]\d+\])/g;

function nombreDeNota({ clase, titulo, numero }: MaterialVista) {
  if (clase === 'ensayo') return `tu ensayo «${titulo}»`;
  if (clase === 'investigacion') return `tu investigación «${titulo}»`;
  if (clase === 'recurso') return `tu recurso «${titulo}»`;
  if (clase === 'termino') return `tu diccionario, «${titulo}»`;
  return numero ? `tu nota sobre el numeral ${numero}` : 'tu nota';
}

export function rutaDe({ clase, id, numero, texto }: MaterialVista): string {
  if (clase === 'ensayo') return `/cuaderno/ensayos/${id}`;
  if (clase === 'investigacion') return '/cuaderno/preguntas';
  if (clase === 'recurso') return rutaDeRecurso(id);
  if (clase === 'termino') return rutaDeTermino(id);
  if (clase === 'seccion') return `/biblioteca/${id}`;
  if (clase === 'pregunta') return `/cuaderno/historial?contiene=${encodeURIComponent(texto)}`;
  return numero ? `/catecismo/${numero}` : `/cuaderno?contiene=${encodeURIComponent(texto)}`;
}

export const documentosCitables = ({ documentos, documentosConsultados }: ConComplementos) =>
  documentosConsultados ? (documentos ?? []) : [];

export const complementosDe = (turno: ConComplementos): Complemento[] => [
  ...documentosCitables(turno).map((d) => ({
    etiqueta: d.etiqueta,
    nombre: `${d.titulo}, ${d.referencia}`,
    url: d.url,
    ruta: null,
  })),
  ...(turno.materiales ?? []).flatMap((m) =>
    m.etiqueta
      ? [{ etiqueta: m.etiqueta, nombre: nombreDeNota(m), url: null, ruta: rutaDe(m) }]
      : [],
  ),
];

/** Cambia cada etiqueta por el nombre de su fuente: fuera de la respuesta, [F1] no dice nada. */
export const conNombres = (texto: string, complementos: Complemento[]) =>
  texto.replace(ETIQUETAS, (marca) => {
    const fuente = complementos.find((c) => marca === `[${c.etiqueta}]`);
    return fuente ? `(${fuente.nombre})` : marca;
  });

export const comoLinea = ({ etiqueta, nombre, url }: Complemento) =>
  `[${etiqueta}] ${nombre}${url ? ` · ${url}` : ''}`;
