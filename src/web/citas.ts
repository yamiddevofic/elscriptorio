import type { NumeralVista } from './consultas.ts';

/** Cómo se nombra una cita y adónde lleva, sea un numeral del Catecismo o un pasaje antiguo. */
export interface CitaVista {
  /** Lo que se ve junto a la frase. */
  cifra: number;
  /** «el numeral 1250» o «el pasaje 2». */
  nombre: string;
  ruta: string;
  /** Lo que la identifica fuera de la aplicación. */
  referencia: string;
}

/**
 * El orden de un pasaje antiguo es interno y parecería un numeral del Catecismo actual: se cuenta
 * como una nota al pie, en el orden en que se cita.
 */
export function citaDe(numero: number, numerales: NumeralVista[]): CitaVista {
  const lugar = numerales.findIndex((n) => n.numero === numero);
  const numeral = numerales[lugar];
  if (!numeral?.antiguo)
    return {
      cifra: numero,
      nombre: `el numeral ${numero}`,
      ruta: `/catecismo/${numero}`,
      referencia: `CEC ${numero}`,
    };
  return {
    cifra: lugar + 1,
    nombre: `el pasaje ${lugar + 1}`,
    ruta: numeral.antiguo.ruta,
    referencia: `${numeral.antiguo.libro}, «${numeral.titulo}»`,
  };
}

/** Dónde puede leerlo quien reciba la cita. */
export const direccionDeCita = ({ antiguo, pagina }: NumeralVista): string =>
  antiguo ? `${location.origin}${antiguo.ruta}` : pagina;
