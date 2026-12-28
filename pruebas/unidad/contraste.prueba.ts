import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { colorDe, SLUGS_CON_COLOR } from '../../src/web/colores.ts';

const css = readFileSync(new URL('../../src/web/estilos/variables.css', import.meta.url), 'utf8');

type Tema = 'claro' | 'oscuro';
function variable(nombre: string, tema: Tema) {
  const par = css.match(new RegExp(`--${nombre}: light-dark\\((#[0-9a-f]{6}), (#[0-9a-f]{6})\\)`));
  const valor = par?.[tema === 'claro' ? 1 : 2];
  if (!valor) throw new Error(`Falta --${nombre} en los dos temas`);
  return valor;
}

function luminancia(hex: string) {
  const canal = (i: number) => {
    const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * canal(1) + 0.7152 * canal(3) + 0.0722 * canal(5);
}
function contraste(uno: string, otro: string) {
  const [a, b] = [luminancia(uno), luminancia(otro)];
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

/** El papel donde la piel tiene más mancha: el tono y lo más que tapa salen de `--piel`. */
function manchado(papel: string) {
  const matriz =
    css
      .match(/feColorMatrix values='([^']+)'/)?.[1]
      ?.split(' ')
      .map(Number) ?? [];
  const tapa = (matriz[15] ?? 1) * 0.85 + (matriz[19] ?? 0);
  const canales = [0, 1, 2].map((c) => {
    const suyo = Number.parseInt(papel.slice(1 + c * 2, 3 + c * 2), 16);
    return Math.round(suyo * (1 - tapa) + (matriz[c * 5 + 4] ?? 0) * 255 * tapa);
  });
  return `#${canales.map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

describe.each<Tema>(['claro', 'oscuro'])('tema %s', (tema) => {
  it.each([
    ['texto', 'fondo'],
    ['texto', 'superficie'],
    ['texto', 'marca'],
    ['suave', 'fondo'],
    ['suave', 'superficie'],
    ['texto', 'elevado'],
    ['suave', 'elevado'],
    ['parte-0', 'fondo'],
    ['parte-1', 'fondo'],
    ['parte-2', 'fondo'],
    ['parte-3', 'fondo'],
    ['parte-4', 'fondo'],
    // Dentro del libro el fondo es papel.
    ['texto', 'papel'],
    ['suave', 'papel'],
    ['texto', 'pared'],
    ['suave', 'pared'],
    ['parte-0', 'papel'],
    ['parte-1', 'papel'],
    ['parte-2', 'papel'],
    ['parte-3', 'papel'],
    ['parte-4', 'papel'],
  ])('--%s se lee sobre --%s', (texto, fondo) => {
    expect(contraste(variable(texto, tema), variable(fondo, tema))).toBeGreaterThanOrEqual(4.5);
  });

  it.each(['texto', 'suave', 'parte-0', 'parte-1', 'parte-2', 'parte-3', 'parte-4'])(
    '--%s se lee también en lo más oscuro de la piel',
    (texto) => {
      expect(
        contraste(variable(texto, tema), manchado(variable('papel', tema))),
      ).toBeGreaterThanOrEqual(4.5);
    },
  );

  it.each(['fondo', 'elevado', 'papel'])(
    'el borde de los controles se distingue sobre --%s',
    (fondo) => {
      expect(contraste(variable('borde', tema), variable(fondo, tema))).toBeGreaterThanOrEqual(3);
    },
  );

  it.each(SLUGS_CON_COLOR)('el color de «%s» se lee', (slug) => {
    const { tinta, luz } = colorDe(slug);
    const color = tema === 'claro' ? tinta : luz;
    expect(contraste(color, variable('fondo', tema))).toBeGreaterThanOrEqual(4.5);
  });
});
