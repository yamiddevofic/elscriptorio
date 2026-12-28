import type { AnotacionAstete, RangoAstete } from './anotacion-astete.ts';
import type { Imagen, NuevaImagen } from './imagen.ts';
import { llano } from './palabras.ts';

/** Lo que la persona crea al estudiar. Se guarda solo en su equipo (ADR-008). */
export interface Apunte {
  id: number;
  /** Numeral al que pertenece; nulo en una nota suelta. */
  numero: number | null;
  /** Pasaje subrayado, tal cual; nulo si el apunte habla de todo el numeral. */
  cita: string | null;
  /** Dónde empieza la cita dentro del texto del numeral. */
  inicio: number | null;
  /** Comentario o nota; vacío en un simple subrayado. */
  texto: string;
  imagenes: Imagen[];
  creado: string;
  actualizado: string;
}

export interface Ensayo {
  id: number;
  titulo: string;
  /** Texto con marcas sencillas; véase `escrito.ts`. */
  cuerpo: string;
  creado: string;
  actualizado: string;
}

export type ParteRespuesta = { tipo: 'texto'; texto: string } | { tipo: 'cita'; numero: number };

/** Las tres cosas que se pueden hacer desde la barra; véase `intencion.ts`. */
export const TIPOS_DE_ENTRADA = ['pregunta', 'consulta', 'numeral'] as const;
export type TipoDeEntrada = (typeof TIPOS_DE_ENTRADA)[number];

/** Algo que la persona preguntó, buscó o abrió. */
export interface Entrada {
  id: number;
  tipo: TipoDeEntrada;
  texto: string;
  /** La respuesta de la IA, si la hubo. */
  partes: ParteRespuesta[];
  veces: number;
  /** La última vez. */
  fecha: string;
}

export interface FiltroHistorial {
  tipo?: TipoDeEntrada | null;
  contiene?: string | null;
  /** Continúa después de esta entrada, que es la última ya vista. */
  tras?: Pick<Entrada, 'id' | 'fecha'> | null;
}

/** Dos textos con la misma clave son la misma entrada: «¿Qué es la fe?» y «que es la fe». */
export const claveDeEntrada = llano;

export type NuevoApunte = Pick<Apunte, 'numero' | 'cita' | 'inicio' | 'texto'>;

export interface RepositorioCuaderno {
  apuntes(): Apunte[];
  crearApunte(nuevo: NuevoApunte): Apunte;
  /** Solo cambia el comentario: el pasaje de un apunte es fijo. */
  cambiarApunte(id: number, texto: string): Apunte | undefined;
  /** También borra sus imágenes. */
  borrarApunte(id: number): void;
  anotacionesAstete(): AnotacionAstete[];
  crearAnotacionAstete(
    nueva: Omit<AnotacionAstete, 'id' | 'creado' | 'actualizado'>,
  ): AnotacionAstete;
  cambiarAnotacionAstete(id: number, texto: string): AnotacionAstete | undefined;
  borrarAnotacionAstete(id: number): void;
  /** Nulo si el apunte ya no existe. */
  ponerImagen(apunteId: number, nueva: NuevaImagen): Imagen | undefined;
  /** Los datos de una imagen, para mostrarla. */
  imagen(id: number): Pick<NuevaImagen, 'tipo' | 'datos'> | undefined;
  borrarImagen(id: number): void;
  /** Lo que ocupan en total las imágenes de este cuaderno. */
  bytesEnImagenes(): number;
  ensayos(): Ensayo[];
  ensayo(id: number): Ensayo | undefined;
  crearEnsayo(titulo: string, cuerpo: string): Ensayo;
  cambiarEnsayo(id: number, titulo: string, cuerpo: string): Ensayo | undefined;
  borrarEnsayo(id: number): void;
  /** Las más recientes primero. */
  historial(filtro: FiltroHistorial, limite: number): Entrada[];
  /** Repetir algo actualiza su entrada. Sin `partes`, conserva la respuesta que ya tenía. */
  recordar(tipo: TipoDeEntrada, texto: string, partes?: ParteRespuesta[]): Entrada;
  borrarEntrada(id: number): void;
  borrarHistorial(): void;
}

export type NuevaAnotacionAstete = RangoAstete & Pick<AnotacionAstete, 'cita' | 'texto'>;

export const CLASES = [
  'apunte',
  'ensayo',
  'investigacion',
  'recurso',
  'termino',
  'pregunta',
  'seccion',
] as const;
export type Clase = (typeof CLASES)[number];

/** Un trozo de contenido que se puede encontrar por su significado, venga de donde venga. */
export interface Material {
  clase: Clase;
  /** Identifica el contenido dentro de su clase. */
  id: string;
  /** Un ensayo largo se reparte en varios trozos. */
  trozo: number;
  titulo: string;
  texto: string;
  /** Numeral con el que se relaciona, si lo hay. */
  numero: number | null;
}

const LARGO_TROZO = 1200;
/** Lo que se preguntó hace mucho dice poco de lo que se estudia ahora. */
const PREGUNTAS_RECIENTES = 200;

/** Reparte un texto largo por párrafos sin cortar ninguno por la mitad. */
export function enTrozos(texto: string, largo = LARGO_TROZO): string[] {
  const trozos: string[] = [];
  for (const parrafo of texto.split(/\n+/).filter((p) => p.trim())) {
    const ultimo = trozos.at(-1);
    if (ultimo !== undefined && ultimo.length + parrafo.length < largo) {
      trozos[trozos.length - 1] = `${ultimo}\n${parrafo}`;
    } else trozos.push(parrafo);
  }
  return trozos;
}

export function materialesDe(cuaderno: RepositorioCuaderno): Material[] {
  return [
    ...cuaderno.apuntes().map(
      (a): Material => ({
        clase: 'apunte',
        id: `${a.id}`,
        trozo: 0,
        titulo: a.numero ? `Catecismo ${a.numero}` : 'Nota',
        texto: [a.cita && `«${a.cita}»`, a.texto].filter(Boolean).join('\n'),
        numero: a.numero,
      }),
    ),
    ...cuaderno.ensayos().flatMap((e) =>
      enTrozos(e.cuerpo || e.titulo).map(
        (texto, trozo): Material => ({
          clase: 'ensayo',
          id: `${e.id}`,
          trozo,
          titulo: e.titulo,
          texto,
          numero: null,
        }),
      ),
    ),
    // Solo la pregunta: la respuesta la redactó una IA y no debe alimentar a la siguiente.
    ...cuaderno.historial({ tipo: 'pregunta' }, PREGUNTAS_RECIENTES).map(
      (p): Material => ({
        clase: 'pregunta',
        id: `${p.id}`,
        trozo: 0,
        titulo: 'Pregunta',
        texto: p.texto,
        numero: null,
      }),
    ),
  ];
}

/** Encuentra la cita en el texto, aunque una corrección posterior la haya desplazado. */
export function ubicar(texto: string, cita: string, inicio: number): number | null {
  if (texto.startsWith(cita, inicio)) return inicio;
  let mejor: number | null = null;
  for (let i = texto.indexOf(cita); i >= 0; i = texto.indexOf(cita, i + 1)) {
    if (mejor === null || Math.abs(i - inicio) < Math.abs(mejor - inicio)) mejor = i;
  }
  return mejor;
}

export interface Marca {
  id: number;
  inicio: number;
  fin: number;
}

/** Parte `texto`, que empieza en la posición `desde`, por los bordes de las marcas que lo cruzan. */
export function trocear(texto: string, desde: number, marcas: Marca[]) {
  const hasta = desde + texto.length;
  const bordes = new Set([desde, hasta]);
  for (const { inicio, fin } of marcas)
    for (const b of [inicio, fin]) if (b > desde && b < hasta) bordes.add(b);
  const orden = [...bordes].sort((a, b) => a - b);
  return orden.slice(0, -1).map((a, i) => {
    const b = orden[i + 1] ?? hasta;
    return {
      inicio: a,
      texto: texto.slice(a - desde, b - desde),
      // Si dos marcas se solapan, manda la más reciente.
      marca: marcas.findLast((m) => m.inicio < b && m.fin > a)?.id ?? null,
    };
  });
}
