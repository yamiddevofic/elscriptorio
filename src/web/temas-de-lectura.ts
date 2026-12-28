import { lugarDe } from './componentes/Numeral.tsx';
import type { NumeralVista } from './consultas.ts';

/** Numerales seguidos que tratan de lo mismo. */
export interface TemaDeLectura {
  titulo: string;
  desde: number;
  hasta: number;
  numerales: NumeralVista[];
}

const tituloDe = (n: NumeralVista) =>
  n.epigrafe === 'Resumen' ? `En resumen: ${n.titulo}` : lugarDe(n);

/** Junta los numerales vecinos con el mismo epígrafe: su título se dice una vez y no en cada uno. */
export function porTemas(numerales: NumeralVista[]): TemaDeLectura[] {
  const temas: TemaDeLectura[] = [];
  for (const n of numerales) {
    const titulo = tituloDe(n);
    const actual = temas.at(-1);
    // Un tema puede seguir en otra página de la edición oficial: cada tramo lleva a la suya.
    if (actual?.titulo === titulo && actual.numerales[0]?.pagina === n.pagina) {
      actual.numerales.push(n);
      actual.hasta = n.numero;
    } else temas.push({ titulo, desde: n.numero, hasta: n.numero, numerales: [n] });
  }
  return temas;
}
