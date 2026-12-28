import SchemaBuilder from '@pothos/core';
import { GraphQLError } from 'graphql';
import type { Buscador } from '../conocimiento/buscador.ts';
import type { Diccionario } from '../conocimiento/diccionario.ts';
import type { Memoria } from '../conocimiento/memoria.ts';
import type { RepositorioAjustes } from '../dominio/ajustes.ts';
import type { RepositorioCatecismo } from '../dominio/catecismo.ts';
import type { RepositorioCuaderno } from '../dominio/cuaderno.ts';
import type { RepositorioInvestigaciones } from '../dominio/investigacion.ts';
import type { RepositorioRecursos } from '../dominio/recurso.ts';

/** El cuaderno local o el contexto aislado de una cuenta pública (ADR-009). */
export interface ContextoCuaderno {
  cuaderno: RepositorioCuaderno;
  investigaciones: RepositorioInvestigaciones;
  recursos: RepositorioRecursos;
  diccionario: Diccionario;
  memoria: Memoria;
  ajustes: RepositorioAjustes;
  catecismo: Pick<RepositorioCatecismo, 'numeral' | 'buscar' | 'total'>;
  buscador: Pick<Buscador, 'vectorDe'>;
  /** Con cuentas, cada una tiene un espacio para sus imágenes. Sin este dato no hay límite. */
  maximoEnImagenes?: number;
}

export const MAX_APUNTE = 10_000;
export const MAX_TITULO = 200;

/** Cada parte del cuaderno añade sus campos a este mismo esquema. */
export const esquema = new SchemaBuilder<{
  Context: ContextoCuaderno;
  DefaultFieldNullability: false;
  Inputs: { ParteEntrada: { texto?: string | null; numero?: number | null } };
}>({ defaultFieldNullability: false });

esquema.queryType({});
esquema.mutationType({});

export const hasta = (texto: string, maximo: number, nombre: string): string => {
  if (texto.length > maximo) throw new GraphQLError(`${nombre} es demasiado largo.`);
  return texto;
};

export const entre = <T extends string>(valor: string, admitidos: readonly T[]): T => {
  const encontrado = admitidos.find((a) => a === valor);
  if (!encontrado) throw new GraphQLError('Ese tipo no existe.');
  return encontrado;
};

export const oFalla = <T>(encontrado: T | undefined): T => {
  if (encontrado === undefined) throw new GraphQLError('Ya no existe: quizá se borró.');
  return encontrado;
};
