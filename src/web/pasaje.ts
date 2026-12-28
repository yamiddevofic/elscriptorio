import { useSyncExternalStore } from 'react';
import { type Adjunto, adjuntar } from '../dominio/adjunto.ts';
import type { AnotacionAstete, RangoAstete } from '../dominio/anotacion-astete.ts';

/** Un pasaje del Catecismo con el que se va a hacer algo. */
export interface Pasaje {
  numero: number;
  cita: string;
  inicio: number;
  /** Dirección oficial del numeral. */
  pagina: string;
}

/** El pasaje sobre el que están las herramientas: lo seleccionado, o un subrayado ya hecho. */
export interface PasajeActivo extends Pasaje {
  apunte?: number;
  lugar: { x: number; arriba: number; abajo: number };
}

/** Lo que se está escribiendo sobre un pasaje, o un comentario que se cambia. */
export interface Comentario extends Pasaje {
  apunte?: number;
}

/** Lo que se comparte, sea una cita, un numeral, una respuesta o un ensayo. */
export interface Compartible {
  titulo: string;
  texto: string;
  /** De dónde sale: va siempre junto al texto. */
  referencia: string;
  /** Dónde leerlo; nula si solo existe en este equipo. */
  url: string | null;
}

/** Un trozo seleccionado de una respuesta de la IA. */
export interface Fragmento {
  /** La pregunta a la que responde, para no sacarlo de contexto. */
  pregunta: string;
  texto: string;
  /** Página oficial del primer numeral que cita el trozo, si cita alguno. */
  pagina: string | null;
  lugar: PasajeActivo['lugar'];
}

/** Un trozo seleccionado de algo propio o de un catecismo antiguo: lo marcado con `data-origen`. */
export interface TextoActivo extends Adjunto {
  lugar: PasajeActivo['lugar'];
  /** Astete es una fuente propia; no se representa como un numeral del Catecismo actual. */
  fuente?: 'astete';
  rango?: RangoAstete;
}

export interface ComentarioAstete {
  seleccion: TextoActivo;
  anotacion?: AnotacionAstete;
}

function almacen<T>() {
  let valor: T | null = null;
  const oyentes = new Set<() => void>();
  const suscribir = (avisar: () => void) => {
    oyentes.add(avisar);
    return () => oyentes.delete(avisar);
  };
  const leer = () => valor;
  return {
    leer,
    poner(nuevo: T | null) {
      if (nuevo === valor) return;
      valor = nuevo;
      for (const avisar of oyentes) avisar();
    },
    usar: () => useSyncExternalStore(suscribir, leer),
  };
}

export const activo = almacen<PasajeActivo>();
export const fragmento = almacen<Fragmento>();
export const textoActivo = almacen<TextoActivo>();
/** Lo que la persona quiere preguntarle a Antonio: el chat lo recoge y lo muestra. */
export const preguntando = almacen<Adjunto>();
export const comentando = almacen<Comentario>();
export const compartiendo = almacen<Compartible>();
export const comentandoAstete = almacen<ComentarioAstete>();

/** De un numeral entero basta el comienzo: Antonio lo abre completo por su número. */
const COMIENZO = 300;

export const adjuntoDe = ({ numero, cita }: Pasaje, entero = false): Adjunto =>
  adjuntar(`Catecismo, numeral ${numero}`, cita, numero, entero ? COMIENZO : undefined);

const lugarDeRect = (r: DOMRect) => ({
  x: r.left + r.width / 2 + window.scrollX,
  arriba: r.top + window.scrollY,
  abajo: r.bottom + window.scrollY,
});

export const lugarDeNodo = (nodo: Element) => lugarDeRect(nodo.getBoundingClientRect());

const parrafoDe = (nodo: Node) =>
  (nodo instanceof Element ? nodo : nodo.parentElement)?.closest<HTMLElement>('[data-inicio]') ??
  null;

/** Posición, dentro del texto del numeral, de un extremo de la selección. */
function posicion(parrafo: HTMLElement, nodo: Node, desplazamiento: number) {
  const tramo = document.createRange();
  tramo.selectNodeContents(parrafo);
  tramo.setEnd(nodo, desplazamiento);
  return Number(parrafo.dataset.inicio) + tramo.toString().length;
}

/** Convierte lo seleccionado en un pasaje. Si la selección pasa a otro numeral, se recorta. */
export function leerSeleccion(): PasajeActivo | null {
  const seleccion = window.getSelection();
  if (!seleccion || seleccion.isCollapsed || seleccion.rangeCount === 0) return null;
  const tramo = seleccion.getRangeAt(0);
  const primero = parrafoDe(tramo.startContainer);
  if (!primero) return null;
  const { numero, pagina = '' } = primero.dataset;
  const parrafos = [
    ...(primero.parentElement?.querySelectorAll<HTMLElement>(`[data-numero="${numero}"]`) ?? []),
  ].filter((p) => tramo.intersectsNode(p));
  const ultimo = parrafos.at(-1) ?? primero;

  const base = Number(primero.dataset.inicio);
  const desde = posicion(primero, tramo.startContainer, tramo.startOffset);
  const hasta =
    parrafoDe(tramo.endContainer) === ultimo
      ? posicion(ultimo, tramo.endContainer, tramo.endOffset)
      : Number(ultimo.dataset.inicio) + (ultimo.textContent?.length ?? 0);
  const texto = parrafos
    .map((p) => p.textContent ?? '')
    .join('\n')
    .slice(desde - base, hasta - base);
  const cita = texto.trim();
  if (cita.length < 2) return null;
  return {
    numero: Number(numero),
    cita,
    inicio: desde + texto.length - texto.trimStart().length,
    pagina,
    lugar: lugarDeRect(tramo.getBoundingClientRect()),
  };
}

const elementoDe = (nodo: Node) => (nodo instanceof Element ? nodo : nodo.parentElement);
const respuestaDe = (nodo: Node) => elementoDe(nodo)?.closest<HTMLElement>('[data-pregunta]');

/** Al copiar un trozo del documento, los párrafos quedarían pegados unos a otros. */
function enParrafos(trozo: DocumentFragment): string {
  const parrafos = trozo.querySelectorAll('p, li, h1, h2');
  return (parrafos.length ? [...parrafos] : [trozo])
    .map((p) => (p.textContent ?? '').replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join('\n\n');
}

/** Lee lo seleccionado en una nota, un recurso, un ensayo o un catecismo antiguo. */
export function leerTexto(): TextoActivo | null {
  const seleccion = window.getSelection();
  if (!seleccion || seleccion.isCollapsed || seleccion.rangeCount === 0) return null;
  const tramo = seleccion.getRangeAt(0).cloneRange();
  const marco = elementoDe(tramo.startContainer)?.closest<HTMLElement>('[data-origen]');
  if (!marco) return null;
  if (!marco.contains(tramo.endContainer)) tramo.setEnd(marco, marco.childNodes.length);
  const texto = enParrafos(tramo.cloneContents());
  if (texto.length < 2) return null;
  const { origen = '', delNumeral } = marco.dataset;
  const fuente = marco.dataset.fuente;
  let rango: RangoAstete | undefined;
  if (fuente === 'astete' && marco.dataset.seccion) {
    const bloques = [...marco.querySelectorAll<HTMLElement>('[data-bloque]')].filter((bloque) =>
      tramo.intersectsNode(bloque),
    );
    const primero = bloques[0];
    const ultimo = bloques.at(-1);
    if (primero && ultimo) {
      const posicionEn = (bloque: HTMLElement, nodo: Node, desplazamiento: number) => {
        if (!bloque.contains(nodo)) return nodo === bloque ? 0 : (bloque.textContent?.length ?? 0);
        const medida = document.createRange();
        medida.selectNodeContents(bloque);
        medida.setEnd(nodo, desplazamiento);
        return medida.toString().length;
      };
      rango = {
        seccion: marco.dataset.seccion,
        desdeBloque: Number(primero.dataset.bloque),
        desde: primero.contains(tramo.startContainer)
          ? posicionEn(primero, tramo.startContainer, tramo.startOffset)
          : 0,
        hastaBloque: Number(ultimo.dataset.bloque),
        hasta: ultimo.contains(tramo.endContainer)
          ? posicionEn(ultimo, tramo.endContainer, tramo.endOffset)
          : (ultimo.textContent?.length ?? 0),
      };
    }
  }
  return {
    ...adjuntar(origen, texto, Number(delNumeral ?? 0)),
    lugar: lugarDeRect(tramo.getBoundingClientRect()),
    ...(fuente === 'astete' && rango && { fuente: 'astete' as const, rango }),
  };
}

/** Lee lo seleccionado en una respuesta de la IA. Las citas se escriben con su numeral. */
export function leerFragmento(): Fragmento | null {
  const seleccion = window.getSelection();
  if (!seleccion || seleccion.isCollapsed || seleccion.rangeCount === 0) return null;
  const tramo = seleccion.getRangeAt(0).cloneRange();
  const respuesta = respuestaDe(tramo.startContainer) ?? respuestaDe(tramo.endContainer);
  // La cifra de una cita, sola, no es un fragmento.
  if (!respuesta || elementoDe(tramo.commonAncestorContainer)?.closest('[data-cita]')) return null;
  // Si la selección se sale de la respuesta, se queda con la parte que es suya.
  if (!respuesta.contains(tramo.startContainer)) tramo.setStart(respuesta, 0);
  if (!respuesta.contains(tramo.endContainer)) tramo.setEnd(respuesta, respuesta.childNodes.length);

  const trozo = tramo.cloneContents();
  const citas = [...trozo.querySelectorAll<HTMLElement>('[data-cita]')];
  for (const cita of citas)
    cita.replaceWith(` (${cita.dataset.referencia ?? `CEC ${cita.dataset.cita}`})`);
  for (const fuente of trozo.querySelectorAll('a[title]'))
    fuente.replaceWith(`(${fuente.getAttribute('title')})`);
  const texto = enParrafos(trozo);
  if (texto.length < 2) return null;
  return {
    pregunta: respuesta.dataset.pregunta ?? '',
    texto,
    pagina: citas.find((c) => c.dataset.pagina)?.dataset.pagina ?? null,
    lugar: lugarDeRect(tramo.getBoundingClientRect()),
  };
}
