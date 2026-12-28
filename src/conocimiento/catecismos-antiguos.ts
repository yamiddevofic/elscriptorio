/** Catecismos en dominio público que se pueden leer enteros aquí. */
export interface SeccionAntigua {
  id: string;
  titulo: string;
  /** Páginas del facsímil que ocupa. */
  desde: number;
  hasta: number;
}

/** Un tramo del libro, en su orden, con lo que se puede abrir directamente. */
export interface ParteAntigua {
  titulo: string;
  /** El bloque es el del texto donde empieza; sin él, la sección se abre por el principio. */
  entradas: { titulo: string; seccion: string; bloque?: number }[];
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
  partes: ParteAntigua[];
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
    // Los bloques son los títulos del propio texto: lo comprueba `pruebas/unidad/antiguos.prueba.ts`.
    partes: [
      {
        titulo: 'Oraciones y primeras preguntas',
        entradas: [
          { titulo: 'Oraciones y textos que se aprendían', seccion: 'oraciones' },
          { titulo: 'El Padre nuestro', seccion: 'oraciones', bloque: 27 },
          { titulo: 'El Avemaría', seccion: 'oraciones', bloque: 29 },
          { titulo: 'La Salve', seccion: 'oraciones', bloque: 31 },
          { titulo: 'El nombre y la señal del cristiano', seccion: 'cristiano' },
        ],
      },
      {
        titulo: 'El Credo y la oración',
        entradas: [
          { titulo: 'Primera parte: el Credo', seccion: 'credo' },
          { titulo: 'Segunda parte: la oración', seccion: 'oracion' },
        ],
      },
      {
        titulo: 'Los mandamientos',
        entradas: [
          { titulo: 'Tercera parte: los mandamientos', seccion: 'mandamientos' },
          { titulo: 'Los mandamientos de la Iglesia', seccion: 'iglesia' },
          { titulo: 'Las obras de misericordia', seccion: 'iglesia', bloque: 88 },
        ],
      },
      {
        titulo: 'Los sacramentos',
        entradas: [{ titulo: 'Cuarta parte: los sacramentos', seccion: 'sacramentos' }],
      },
      {
        titulo: 'Vicios, virtudes y potencias del alma',
        entradas: [
          { titulo: 'Los pecados capitales', seccion: 'virtudes' },
          { titulo: 'Las virtudes contrarias', seccion: 'virtudes', bloque: 28 },
          { titulo: 'Las virtudes teologales', seccion: 'virtudes', bloque: 76 },
          { titulo: 'Las virtudes cardinales', seccion: 'virtudes', bloque: 94 },
          { titulo: 'Las potencias del alma', seccion: 'virtudes', bloque: 131 },
        ],
      },
      {
        titulo: 'Dones, bienaventuranzas y novísimos',
        entradas: [
          { titulo: 'Los dones del Espíritu Santo', seccion: 'dones' },
          { titulo: 'Los frutos del Espíritu Santo', seccion: 'dones', bloque: 26 },
          { titulo: 'Las bienaventuranzas', seccion: 'dones', bloque: 67 },
          { titulo: 'Los novísimos', seccion: 'novisimos' },
        ],
      },
    ],
  },
];

/** El que se busca y responde donde no se puede mostrar el Catecismo actual (ADR-013). */
export const ID_LIBRO_PUBLICO = 'astete';

export const catecismoAntiguo = (id: string | undefined) =>
  CATECISMOS_ANTIGUOS.find((c) => c.id === id);

export const rutaAntigua = (id: string, seccionId?: string) =>
  `/biblioteca/antiguos/${id}${seccionId ? `/${seccionId}` : ''}`;
