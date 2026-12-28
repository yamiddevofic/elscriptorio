import { TOTAL_NUMERALES } from './catecismo.ts';

/**
 * Las marcas de un ensayo: `# título`, `> cita`, `- lista`, `**negrita**`, `*cursiva*` y
 * `CEC 1213` para citar el Catecismo. Se leen a un árbol, nunca a HTML.
 */
export type Trozo =
  | { tipo: 'texto' | 'fuerte' | 'enfasis'; texto: string }
  | { tipo: 'cita'; desde: number; hasta: number; texto: string };

export type Bloque =
  { tipo: 'titulo' | 'parrafo'; trozos: Trozo[] } | { tipo: 'cita' | 'lista'; partes: Trozo[][] };

const EN_LINEA =
  /\*\*(?<fuerte>[^*\n]+)\*\*|\*(?<enfasis>[^*\n]+)\*|\bCEC (\d{1,4})(?:[-–](\d{1,4}))?\b/g;

export function leerLinea(linea: string): Trozo[] {
  const trozos: Trozo[] = [];
  let fin = 0;
  for (const m of linea.matchAll(EN_LINEA)) {
    const { fuerte, enfasis } = m.groups ?? {};
    const desde = Number(m[3]);
    const hasta = Number(m[4] ?? m[3]);
    if (m[3] && (desde < 1 || hasta < desde || hasta > TOTAL_NUMERALES)) continue;
    if (m.index > fin) trozos.push({ tipo: 'texto', texto: linea.slice(fin, m.index) });
    if (fuerte) trozos.push({ tipo: 'fuerte', texto: fuerte });
    else if (enfasis) trozos.push({ tipo: 'enfasis', texto: enfasis });
    else trozos.push({ tipo: 'cita', desde, hasta, texto: m[0] });
    fin = m.index + m[0].length;
  }
  if (fin < linea.length) trozos.push({ tipo: 'texto', texto: linea.slice(fin) });
  return trozos;
}

export function leerEscrito(cuerpo: string): Bloque[] {
  const bloques: Bloque[] = [];
  let seguida = false;
  for (const linea of cuerpo.split('\n').map((l) => l.trim())) {
    if (!linea) {
      seguida = false;
      continue;
    }
    const [, marca = '', resto = linea] = linea.match(/^(#{1,3}|>|[-*•])\s+(.*)$/) ?? [];
    const trozos = leerLinea(resto);
    const ultimo = bloques.at(-1);
    if (marca.startsWith('#')) bloques.push({ tipo: 'titulo', trozos });
    else if (!marca) bloques.push({ tipo: 'parrafo', trozos });
    else {
      // Los renglones seguidos con la misma marca son una sola cita o una sola lista.
      const tipo = marca === '>' ? 'cita' : 'lista';
      if (seguida && ultimo?.tipo === tipo) ultimo.partes.push(trozos);
      else bloques.push({ tipo, partes: [trozos] });
    }
    seguida = true;
  }
  return bloques;
}

const trozosDe = (b: Bloque) => ('partes' in b ? b.partes.flat() : b.trozos);

/** Numerales citados, en orden y sin repetir: la bibliografía del ensayo. */
export function numeralesCitados(cuerpo: string): { desde: number; hasta: number }[] {
  const vistos = new Map<string, { desde: number; hasta: number }>();
  for (const t of leerEscrito(cuerpo).flatMap(trozosDe)) {
    if (t.tipo === 'cita') vistos.set(`${t.desde}-${t.hasta}`, { desde: t.desde, hasta: t.hasta });
  }
  return [...vistos.values()].sort((a, b) => a.desde - b.desde || a.hasta - b.hasta);
}

/** El ensayo sin marcas, para pegarlo o enviarlo donde no se interpretan. */
export const sinMarcas = (cuerpo: string): string =>
  leerEscrito(cuerpo)
    .map((b) => {
      const llano = (trozos: Trozo[]) => trozos.map((t) => t.texto).join('');
      if (!('partes' in b)) return llano(b.trozos);
      const vineta = b.tipo === 'lista' ? '• ' : '';
      return b.partes.map((p) => vineta + llano(p)).join('\n');
    })
    .join('\n\n');
