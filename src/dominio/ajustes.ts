/** Lo que la persona decide en Configuración. Las claves no están aquí: tienen su propio almacén. */
export interface Ajustes {
  /** Quién redacta las respuestas. */
  origen: 'local' | 'nube';
  /** Modelo de Ollama; nulo para usar el más ligero de los instalados. */
  modeloLocal: string | null;
  proveedor: string;
  /** Último modelo elegido de cada proveedor de nube. */
  modelosNube: Record<string, string>;
  /** Dirección del proveedor «otro». */
  urlPropia: string;
  busquedaPorSignificado: boolean;
  modeloEmbeddings: string;
  /** Guarda en el cuaderno lo que se pregunta, se busca y se abre. */
  guardarHistorial: boolean;
  /** Deja que la IA lea los apuntes, ensayos y preguntas relacionados con lo que se pregunta. */
  usarCuaderno: boolean;
  /** Lo mismo cuando responde un proveedor de nube: el cuaderno saldría del equipo. */
  cuadernoEnNube: boolean;
}

/** El cuaderno es personal: solo sale del equipo si la persona lo permite expresamente. */
export const compartirCuaderno = (a: Ajustes): boolean =>
  a.usarCuaderno && (a.origen === 'local' || a.cuadernoEnNube);

export const AJUSTES_INICIALES: Ajustes = {
  origen: 'local',
  modeloLocal: null,
  proveedor: 'anthropic',
  modelosNube: {},
  urlPropia: '',
  busquedaPorSignificado: true,
  modeloEmbeddings: 'embeddinggemma',
  guardarHistorial: true,
  usarCuaderno: true,
  cuadernoEnNube: false,
};

export interface RepositorioAjustes {
  leer(): Ajustes;
  cambiar(cambio: Partial<Ajustes>): Ajustes;
}
