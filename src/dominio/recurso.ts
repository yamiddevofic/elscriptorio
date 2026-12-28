import { enTrozos, type Material } from './cuaderno.ts';

export const TIPOS_RECURSO = ['libro', 'articulo', 'pagina', 'video', 'audio', 'otro'] as const;
export type TipoRecurso = (typeof TIPOS_RECURSO)[number];

/** Una fuente que la persona reúne por su cuenta. No es un documento oficial de la Biblioteca. */
export interface Recurso {
  id: number;
  tipo: TipoRecurso;
  titulo: string;
  autor: string;
  /** Dirección web; nula si no la tiene. */
  enlace: string | null;
  /** Fragmento o resumen que escribió la persona: lo único que la IA puede leer del recurso. */
  texto: string;
  /** Investigación a la que pertenece; nula si está suelto. */
  investigacionId: number | null;
  creado: string;
  actualizado: string;
}

export type DatosRecurso = Omit<Recurso, 'id' | 'creado' | 'actualizado'>;

export interface RepositorioRecursos {
  /** Los últimos cambiados primero. */
  listar(): Recurso[];
  crear(datos: DatosRecurso): Recurso;
  cambiar(id: number, datos: DatosRecurso): Recurso | undefined;
  borrar(id: number): void;
}

/**
 * Admite «www.ejemplo.com» sin protocolo. Solo acepta direcciones web: un enlace de otro tipo
 * podría ejecutar algo al abrirlo.
 */
export function leerEnlace(texto: string): string | null {
  const conProtocolo = /^[a-z][a-z\d+.-]*:/i.test(texto) ? texto : `https://${texto}`;
  if (!URL.canParse(conProtocolo)) return null;
  const url = new URL(conProtocolo);
  const esWeb = url.protocol === 'https:' || url.protocol === 'http:';
  return esWeb && url.hostname.includes('.') ? url.href : null;
}

export const nombreDeRecurso = ({ titulo, autor }: Pick<Recurso, 'titulo' | 'autor'>) =>
  autor ? `${titulo}, de ${autor}` : titulo;

/** Sin fragmento ni resumen no hay nada que leer: la aplicación no abre el enlace. */
export const materialesDeRecursos = (recursos: Recurso[]): Material[] =>
  recursos.flatMap((r) =>
    enTrozos(r.texto).map(
      (texto, trozo): Material => ({
        clase: 'recurso',
        id: `${r.id}`,
        trozo,
        titulo: nombreDeRecurso(r),
        texto,
        numero: null,
      }),
    ),
  );
