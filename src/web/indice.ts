/** Partes y capítulos del Catecismo, con los títulos y límites del propio libro. */
export interface Capitulo {
  titulo: string;
  desde: number;
  hasta: number;
}

export interface ParteDelLibro {
  parte: 1 | 2 | 3 | 4;
  titulo: string;
  capitulos: Capitulo[];
}

const cap = (titulo: string, desde: number, hasta: number): Capitulo => ({ titulo, desde, hasta });

export const INDICE: ParteDelLibro[] = [
  {
    parte: 1,
    titulo: 'La profesión de la fe',
    capitulos: [
      cap('El hombre es capaz de Dios', 27, 49),
      cap('Dios al encuentro del hombre', 50, 141),
      cap('La respuesta del hombre a Dios', 142, 184),
      cap('Creo en Dios Padre', 198, 421),
      cap('Creo en Jesucristo', 422, 682),
      cap('Creo en el Espíritu Santo', 683, 1065),
    ],
  },
  {
    parte: 2,
    titulo: 'La celebración del misterio cristiano',
    capitulos: [
      cap('La economía sacramental', 1076, 1209),
      cap('Bautismo, Confirmación y Eucaristía', 1212, 1419),
      cap('Penitencia y Unción de los enfermos', 1420, 1532),
      cap('Orden y Matrimonio', 1533, 1666),
      cap('Los sacramentales', 1667, 1679),
      cap('Las exequias cristianas', 1680, 1690),
    ],
  },
  {
    parte: 3,
    titulo: 'La vida en Cristo',
    capitulos: [
      cap('La dignidad de la persona humana', 1700, 1876),
      cap('La comunidad humana', 1877, 1948),
      cap('La ley y la gracia', 1949, 2051),
      cap('Los diez mandamientos', 2052, 2082),
      cap('Del primer al tercer mandamiento', 2083, 2195),
      cap('Del cuarto al décimo mandamiento', 2196, 2557),
    ],
  },
  {
    parte: 4,
    titulo: 'La oración cristiana',
    capitulos: [
      cap('La revelación de la oración', 2566, 2649),
      cap('La tradición de la oración', 2650, 2696),
      cap('La vida de oración', 2697, 2758),
      cap('El Padre nuestro', 2759, 2865),
    ],
  },
];

export const parteDelLibro = (parte: number) => INDICE.find((p) => p.parte === parte) ?? null;

export const capituloDe = (numero: number) =>
  INDICE.flatMap((p) => p.capitulos).find((c) => numero >= c.desde && numero <= c.hasta) ?? null;
