import type { Numeral } from '../dominio/catecismo.ts';
import {
  crearReconocedor,
  type DatosTermino,
  definicionDe,
  type RepositorioTerminos,
  reunirTerminos,
  type Termino,
} from '../dominio/diccionario.ts';

export interface Diccionario {
  /** En orden alfabético, con lo propio por encima de lo que trae la aplicación. */
  todos(): Termino[];
  termino(clave: string): Termino | undefined;
  /** Los que nombra un texto, en el orden en que aparecen. */
  nombrados(texto: string): Termino[];
  /** Vacía si no la escribió nadie y aquí no se puede mostrar el texto del Catecismo. */
  definicion(termino: DatosTermino): string;
  guardar(datos: DatosTermino): Termino | undefined;
  borrar(clave: string): void;
}

/** El diccionario de una persona. Lo reunido se recuerda: buscar pregunta por él cada vez. */
export function crearDiccionario(
  partida: DatosTermino[],
  propios: RepositorioTerminos,
  numeral: (numero: number) => Numeral | undefined,
): Diccionario {
  const preparar = () => {
    const todos = reunirTerminos(partida, propios.listar());
    return {
      todos,
      porClave: new Map(todos.map((t) => [t.clave, t])),
      reconocer: crearReconocedor(todos),
    };
  };
  let memoria: ReturnType<typeof preparar> | null = null;
  const actual = () => {
    memoria ??= preparar();
    return memoria;
  };

  return {
    todos: () => actual().todos,
    termino: (clave) => actual().porClave.get(clave),
    nombrados: (texto) => actual().reconocer(texto),
    definicion: (termino) => definicionDe(termino, numeral(termino.numerales[0] ?? 0)),
    guardar(datos) {
      const clave = propios.guardar(datos);
      memoria = null;
      return actual().porClave.get(clave);
    },
    borrar(clave) {
      propios.borrar(clave);
      memoria = null;
    },
  };
}
