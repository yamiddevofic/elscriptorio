/** Catecismos en dominio público que se pueden leer enteros aquí. */
export interface SeccionAntigua {
  id: string;
  titulo: string;
  /** Páginas del facsímil que ocupa. */
  desde: number;
  hasta: number;
}

export interface CatecismoAntiguo {
  id: string;
  titulo: string;
  autor: string;
  anio: number;
  edicion: string;
  resumen: string;
  /** La transcripción libre de la que se toma el texto. */
  origen: string;
  /** Dirección de cada página del facsímil, sin su número. */
  facsimil: string;
  secciones: SeccionAntigua[];
}

const seccion = (id: string, titulo: string, desde: number, hasta: number): SeccionAntigua => ({
  id,
  titulo,
  desde,
  hasta,
});

export const CATECISMOS_ANTIGUOS: CatecismoAntiguo[] = [
  {
    id: 'astete',
    titulo: 'Catecismo de la doctrina cristiana',
    autor: 'Gaspar Astete',
    anio: 1787,
    edicion: 'Añadido por Gabriel Menéndez de Luarca. Valladolid, 1787',
    resumen: 'El catecismo de preguntas y respuestas que se aprendía de memoria.',
    origen: 'https://es.wikisource.org/wiki/Catecismo_Astete',
    facsimil: 'https://es.wikisource.org/wiki/P%C3%A1gina:Catecismo_Astete_1787.pdf/',
    secciones: [
      seccion('oraciones', 'Oraciones y textos que se aprendían', 12, 20),
      seccion('cristiano', 'El nombre y la señal del cristiano', 21, 26),
      seccion('credo', 'Primera parte: el Credo', 27, 59),
      seccion('oracion', 'Segunda parte: la oración', 60, 73),
      seccion('mandamientos', 'Tercera parte: los mandamientos', 74, 117),
      seccion('iglesia', 'Mandamientos de la Iglesia y obras de misericordia', 118, 133),
      seccion('sacramentos', 'Cuarta parte: los sacramentos', 134, 192),
      seccion('virtudes', 'Vicios, virtudes y potencias del alma', 193, 206),
      seccion('dones', 'Dones, frutos y bienaventuranzas', 207, 220),
      seccion('novisimos', 'Los novísimos', 221, 231),
    ],
  },
];

/** El que se busca y responde donde no se puede mostrar el Catecismo actual (ADR-013). */
export const ID_LIBRO_PUBLICO = 'astete';

export const catecismoAntiguo = (id: string | undefined) =>
  CATECISMOS_ANTIGUOS.find((c) => c.id === id);

export const rutaAntigua = (id: string, seccionId?: string) =>
  `/biblioteca/antiguos/${id}${seccionId ? `/${seccionId}` : ''}`;
