import { describe, expect, it } from 'vitest';
import { componerCatecismo, diferencias } from '../../src/conocimiento/oficial.ts';
import { leerColumnas, leerPagina, paginasDelIndice } from '../../src/conocimiento/vaticano.ts';
import { numeral } from '../ayudas.ts';

/** Páginas inventadas con las mismas irregularidades que las reales. */
const PAGINA = `<head><title>9 No es un numeral</title></head><body>
<p><b>CAP&Iacute;TULO PRIMERO</b></p><p>&laquo;Lema del jard&iacute;n&raquo; (<i>Ab</i> 1, 2).</p>
<p align="left"><b>7</b> El jard&iacute;n <i>tiene</i>&nbsp;una fuente
 (cf. <i>Ab</i> 3, 4).</p><blockquote><p>1. Primero.</p></blockquote>
<p><b>8</b>. Otro texto.</p><p>I. Las flores</p>
<p>9. Sin negrita.</p><p><b>Las rosas</b></p><p>Texto sin n&uacute;mero.</p><p><b>Las hojas</b></p>
<p><b>10</b> Final.</p></body>`;

describe('leerPagina', () => {
  const numerales = leerPagina(PAGINA, 'p1.html');

  it('separa los numerales aunque cambie la forma de marcarlos', () => {
    expect(numerales.map((n) => [n.numero, n.parrafos])).toEqual([
      [7, ['El jardín tiene una fuente (cf. Ab 3, 4).', '1. Primero.']],
      [8, ['Otro texto.', 'I. Las flores']],
      [9, ['Sin negrita.']],
      [10, ['Final.']],
    ]);
  });

  it('aparta los títulos y los textos sin número', () => {
    expect(numerales[0]?.antes).toEqual(['«Lema del jardín» (Ab 1, 2).']);
    expect(numerales[2]?.despues).toEqual([
      { titulo: true, texto: 'Las rosas' },
      { titulo: false, texto: 'Texto sin número.' },
      { titulo: true, texto: 'Las hojas' },
    ]);
  });

  it('avisa si aparece una entidad que no conoce', () => {
    expect(() => leerPagina('<p>&raro;</p>', 'p')).toThrow('&raro;');
  });
});

describe('componerCatecismo', () => {
  const impresos = [
    numeral(7, 'El jardín tiene una fuente. 1. Primero.'),
    numeral(8, 'Otro texto distinto.'),
    numeral(9, 'Sin negrita.'),
    numeral(10, 'Final.'),
  ];
  const { numerales, variantes } = componerCatecismo(impresos, [{ nombre: 'p1', html: PAGINA }]);

  it('toma el texto oficial, con referencias, y sitúa lo que no lleva número', () => {
    expect(numerales[0]).toMatchObject({
      titulo: 'Título de prueba',
      texto: 'El jardín tiene una fuente (cf. Ab 3, 4).\n1. Primero.',
      previo: '«Lema del jardín» (Ab 1, 2).',
      pagina: 'p1',
    });
    expect(numerales[1]).toMatchObject({ texto: 'Otro texto.', previo: null });
    expect(numerales[3]?.previo).toBe('# Las rosas\nTexto sin número.');
  });

  it('señala dónde difieren las dos ediciones, sin contar referencias', () => {
    expect(variantes).toEqual([8]);
    expect(diferencias('Una «casa» (cf. Ab 1).', 'una casa')).toBe(0);
  });

  it('no acepta un texto oficial incompleto', () => {
    expect(() => componerCatecismo([numeral(11, 'x')], [{ nombre: 'p1', html: PAGINA }])).toThrow(
      'El numeral 11',
    );
  });
});

it('leerColumnas devuelve cada versión entera, no las filas mezcladas', () => {
  const html = `<table><tr><td>fuera<table>
    <tr><td><b>Breve</b></td><td><b>Larga</b></td></tr>
    <tr><td>uno</td><td>uno<br />más</td></tr><tr><td></td><td>dos</td></tr></table></td></tr></table>`;
  expect(leerColumnas(html, 'Larga')).toEqual(['# Breve', 'uno', '# Larga', 'uno más', 'dos']);
});

it('paginasDelIndice conserva el orden y no repite', () => {
  const html =
    '<a href="prologue_sp.html#A"><a href="p2_sp.html"><a href="p2_sp.html#B"><a href="/x">';
  expect(paginasDelIndice(html)).toEqual(['prologue_sp.html', 'p2_sp.html']);
});
