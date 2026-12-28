import { useSyncExternalStore } from 'react';
import type { Adjunto } from '../dominio/adjunto.ts';
import { interpretar, MAX_TEXTO } from '../dominio/intencion.ts';
import { cliente } from './cliente.ts';
import {
  BUSCAR,
  type DocumentoVista,
  type MaterialVista,
  type NumeralVista,
  PREGUNTAR,
  type SucesoVista,
} from './consultas.ts';
import { recordar } from './cuaderno.ts';
import { comoLinea, complementosDe, conNombres } from './fuentes.ts';
import { conexionPropia } from './ia-propia.ts';

export type Parte = { tipo: 'texto'; texto: string } | { tipo: 'cita'; numero: number };

export interface Turno {
  id: number;
  tipo: 'pregunta' | 'consulta';
  /** Lo que escribió la persona. */
  texto: string;
  /** El fragmento o la nota sobre la que preguntó. */
  adjunto: Adjunto | null;
  estado: 'en-curso' | 'lista' | 'detenida' | 'fallo';
  /** Respuesta redactada por la IA, con las citas en su sitio. */
  partes: Parte[];
  /** Numerales citados o encontrados, según el tipo. */
  numerales: NumeralVista[];
  /** Lo del cuaderno que acompañó a la pregunta. */
  materiales: MaterialVista[];
  documentos?: DocumentoVista[];
  documentosConsultados?: boolean;
  /** Lo que la IA está buscando ahora mismo. */
  consultando: string | null;
  /** Un modelo local está leyendo estos numerales antes de escribir. */
  leyendo: number | null;
  /** Lo que en el equipo puede frenar la respuesta. */
  avisos: string[];
  /** Se espera a que otros programas dejen libre el equipo. */
  ocupado: boolean;
  /** Por qué no hay redacción de IA, si es el caso. */
  sinIa: string | null;
  cierre: string | null;
  respaldada: boolean;
  /** Sin redacción de IA: son palabras copiadas de la fuente. */
  literal?: boolean;
}

/** La conversación vive en esta pestaña; lo que se conserva de ella es el historial del cuaderno. */
let turnos: Turno[] = [];
let siguienteId = 1;
/**
 * Los estudios de antes, para poder regresar a ellos con las flechas o el botón del navegador. El
 * historial guarda solo su número: ni la dirección ni el navegador saben qué se preguntó.
 */
const anteriores = new Map<number, Turno[]>();
const CUANTOS_ANTERIORES = 20;
let estudio = Date.now();
let cancelar: (() => void) | null = null;
const oyentes = new Set<() => void>();

const publicar = (nuevos: Turno[]) => {
  turnos = nuevos;
  for (const avisar of oyentes) avisar();
};

const cambiar = (id: number, cambio: (turno: Turno) => Partial<Turno>) => {
  const cambiado = (t: Turno) => (t.id === id ? { ...t, ...cambio(t) } : t);
  if (turnos.some((t) => t.id === id)) return publicar(turnos.map(cambiado));
  // Una búsqueda puede terminar cuando ya se mira otro estudio.
  for (const [cual, suyos] of anteriores)
    if (suyos.some((t) => t.id === id)) anteriores.set(cual, suyos.map(cambiado));
};

/** Aplica un suceso del asistente a un turno. Es pura para poder probarla sin red. */
export function aplicar(turno: Turno, suceso: SucesoVista): Partial<Turno> {
  switch (suceso.tipo) {
    case 'equipo':
      return { avisos: suceso.avisos ?? [], ocupado: suceso.ocupado ?? false };
    case 'contexto':
      return { materiales: suceso.materiales };
    case 'documentos':
      return {
        documentos: suceso.documentos ?? [],
        documentosConsultados: suceso.consultados ?? false,
      };
    case 'consulta':
      return { consultando: suceso.texto };
    case 'leyendo':
      return { consultando: null, leyendo: suceso.cuantos };
    case 'texto': {
      const ultima = turno.partes.at(-1);
      const texto = suceso.texto ?? '';
      const partes: Parte[] =
        ultima?.tipo === 'texto'
          ? [...turno.partes.slice(0, -1), { tipo: 'texto', texto: ultima.texto + texto }]
          : [...turno.partes, { tipo: 'texto', texto }];
      return { partes, consultando: null, leyendo: null };
    }
    case 'cita': {
      const numeral = suceso.numerales[0];
      if (!numeral) return {};
      const conocido = turno.numerales.some((n) => n.numero === numeral.numero);
      return {
        partes: [...turno.partes, { tipo: 'cita', numero: numeral.numero }],
        numerales: conocido ? turno.numerales : [...turno.numerales, numeral],
      };
    }
    case 'borrador':
      return { partes: [], numerales: [] };
    case 'fuentes':
      return {
        estado: 'lista',
        partes: [],
        consultando: null,
        sinIa: suceso.motivo,
        numerales: suceso.numerales,
      };
    case 'fin':
      return {
        estado: 'lista',
        consultando: null,
        cierre: suceso.motivo,
        respaldada: suceso.respaldada ?? false,
        ...(suceso.literal && { literal: true }),
      };
    default:
      return {};
  }
}

/** Reparte la respuesta en párrafos sin separar cada cita de la frase que apoya. */
export function aParrafos(partes: Parte[]): Parte[][] {
  const parrafos: Parte[][] = [[]];
  for (const parte of partes) {
    if (parte.tipo === 'cita') {
      // Una cita que llega tras el salto de línea pertenece al párrafo anterior.
      const destino = parrafos.at(-1)?.length ? parrafos.at(-1) : parrafos.at(-2);
      destino?.push(parte);
      continue;
    }
    parte.texto.split(/\n+/).forEach((texto, i) => {
      if (i > 0 && parrafos.at(-1)?.length) parrafos.push([]);
      if (texto.trim()) parrafos.at(-1)?.push({ tipo: 'texto', texto });
    });
  }
  return parrafos.filter((p) => p.length > 0);
}

const textoDe = (turno: Turno) =>
  conNombres(
    turno.partes.map((p) => (p.tipo === 'texto' ? p.texto : '')).join(''),
    complementosDe(turno),
  );

/** «Explícame este fragmento» no dice nada fuera de su turno: se nombra de dónde salió. */
export function preguntaDe({ texto, adjunto }: Pick<Turno, 'texto' | 'adjunto'>): string {
  if (!adjunto) return texto;
  const origen = ` (${adjunto.origen})`;
  return `${texto.slice(0, MAX_TEXTO - origen.length)}${origen}`;
}

/** Lo ya conversado, para que la IA entienda un seguimiento. */
export const vueltasDe = (conversacion: Turno[]) =>
  conversacion
    .filter((t) => t.tipo === 'pregunta' && t.estado === 'lista' && textoDe(t).trim())
    .slice(-4)
    .map((t) => ({ pregunta: preguntaDe(t), respuesta: textoDe(t) }));

const crearTurno = (tipo: Turno['tipo'], texto: string, adjunto: Adjunto | null = null): Turno => ({
  id: siguienteId++,
  tipo,
  texto,
  adjunto,
  estado: 'en-curso',
  partes: [],
  numerales: [],
  materiales: [],
  consultando: null,
  leyendo: null,
  avisos: [],
  ocupado: false,
  sinIa: null,
  cierre: null,
  respaldada: false,
});

/** Sigue la respuesta de la IA y avisa de cada cambio. Devuelve cómo detenerla. */
function seguir(
  turno: Turno,
  previas: ReturnType<typeof vueltasDe>,
  avisar: (t: Turno) => void,
  seccion?: string,
) {
  let actual = turno;
  const recordada = preguntaDe(turno);
  recordar('pregunta', recordada);
  const { unsubscribe } = cliente
    .subscription(PREGUNTAR, {
      pregunta: turno.texto,
      historial: previas,
      seccion,
      conexion: conexionPropia(),
      adjunto: turno.adjunto,
    })
    .subscribe(({ data, error }) => {
      if (error) actual = { ...actual, estado: 'fallo', consultando: null };
      else if (data) actual = { ...actual, ...aplicar(actual, data.preguntar) };
      else return;
      avisar(actual);
      if (actual.cierre === 'completa') {
        const fuentes = complementosDe(actual).map(comoLinea);
        recordar('pregunta', recordada, [
          ...actual.partes,
          ...(fuentes.length
            ? [
                {
                  tipo: 'texto' as const,
                  texto: `\n\nFuentes complementarias\n${fuentes.join('\n')}`,
                },
              ]
            : []),
        ]);
      }
    });
  return unsubscribe;
}

/** Una pregunta suelta, fuera de la conversación del estudio. */
export function consultarIA(
  pregunta: string,
  avisar: (t: Turno) => void,
  previas: { pregunta: string; respuesta: string }[] = [],
  seccion?: string,
  adjunto: Adjunto | null = null,
): () => void {
  const turno = crearTurno('pregunta', pregunta, adjunto);
  avisar(turno);
  return seguir(turno, previas.slice(-4), avisar, seccion);
}

async function buscar(id: number, consulta: string) {
  const { data } = await cliente.query(BUSCAR, { consulta }).toPromise();
  cambiar(id, () => (data ? { estado: 'lista', numerales: data.buscar } : { estado: 'fallo' }));
}

/** Pregunta o busca. Los numerales se leen en su propia página, no aquí. */
export function enviar(texto: string, modo?: Turno['tipo'], seccion?: string) {
  const limpio = texto.trim();
  if (!limpio) return;
  detener();
  const tipo = modo ?? (interpretar(limpio).tipo === 'pregunta' ? 'pregunta' : 'consulta');
  const nuevo = crearTurno(tipo, limpio);
  const previas = vueltasDe(turnos);
  publicar([...turnos, nuevo]);
  if (tipo === 'pregunta') {
    cancelar = seguir(nuevo, previas, (t) => cambiar(t.id, () => t), seccion);
  } else {
    recordar(tipo, limpio);
    buscar(nuevo.id, limpio);
  }
}
export function detener() {
  cancelar?.();
  cancelar = null;
  const abierto = turnos.find((t) => t.estado === 'en-curso' && t.tipo === 'pregunta');
  if (abierto)
    cambiar(abierto.id, () => ({ estado: 'detenida', consultando: null, leyendo: null }));
}

/** Deja aparte la conversación que haya, y abre otra. */
function cambiarA(nuevo: number, suyos: Turno[]) {
  detener();
  if (turnos.length) {
    anteriores.set(estudio, turnos);
    const [masViejo] = anteriores.keys();
    if (anteriores.size > CUANTOS_ANTERIORES && masViejo !== undefined) anteriores.delete(masViejo);
  }
  anteriores.delete(nuevo);
  estudio = nuevo;
  publicar(suyos);
}

export const empezarDeNuevo = () => cambiarA(Math.max(Date.now(), estudio + 1), []);

/** Lo que se guarda en el historial para volver justo aquí. */
export interface Visita {
  estudio: number;
  turno?: number;
}
export const visitaActual = (): Visita => {
  const turno = turnos.at(-1)?.id;
  return { estudio, ...(turno !== undefined && { turno }) };
};

export const seConserva = (visita: Partial<Visita> | null) =>
  visita?.estudio !== undefined && anteriores.has(visita.estudio);

/** Vuelve al estudio de esa visita, si todavía se conserva. */
export function retomar(visita: Partial<Visita> | null) {
  const suyos = visita?.estudio === undefined ? undefined : anteriores.get(visita.estudio);
  if (visita?.estudio !== undefined && suyos) cambiarA(visita.estudio, suyos);
}

export const useTurnos = () =>
  useSyncExternalStore(
    (avisar) => {
      oyentes.add(avisar);
      return () => oyentes.delete(avisar);
    },
    () => turnos,
  );
