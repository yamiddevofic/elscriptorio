import { describe, expect, it } from 'vitest';
import { aOracion, extraerNumerales } from '../../src/conocimiento/extraer.ts';
import { TOTAL_NUMERALES } from '../../src/dominio/catecismo.ts';

const TEXTO = 1;
const ROTULO = 2;
const TITULO = 3;
const EPIGRAFE = 4;
const NOTA = 5;
const REMISION = 6;

const CABECERA = `<page number="1">
<fontspec id="1" size="24" family="XX+NotoSerif" color="#000000"/>
<fontspec id="2" size="24" family="XX+NotoSans" color="#444444"/>
<fontspec id="3" size="26" family="XX+NotoSans" color="#ed3321"/>
<fontspec id="4" size="18" family="XX+NotoSans" color="#000000"/>
<fontspec id="5" size="14" family="XX+NotoSerif" color="#666666"/>
<fontspec id="6" size="24" family="XX+NotoSans" color="#000000"/>`;

const linea = (fuente: number, texto: string, izquierda = 115) =>
  `<text top="1" left="${izquierda}" width="9" height="9" font="${fuente}">${texto}</text>`;
const rotulo = (n: number) => linea(ROTULO, `<b>${n}</b>`);
const libro = (...lineas: string[]) => extraerNumerales([CABECERA, ...lineas].join('\n'));

describe('extraerNumerales', () => {
  it('reúne el texto de cada numeral con su lugar en el libro', () => {
    const [uno, dos] = libro(
      rotulo(1),
      linea(TEXTO, 'Texto con <i>cursiva</i> &amp; signos', 150),
      linea(TEXTO, 'que sigue aquí.'),
      linea(TEXTO, 'Otro párrafo.', 150),
      linea(ROTULO, 'PRIMERA PARTE'),
      linea(TITULO, 'EL JARDÍN DE'),
      linea(TITULO, 'LA IGLESIA'),
      linea(EPIGRAFE, '<b>I. Las flores</b>'),
      rotulo(2),
      linea(TEXTO, 'Segundo.', 150),
    );
    expect(uno).toEqual({
      numero: 1,
      parte: 0,
      titulo: 'Prólogo',
      epigrafe: null,
      previo: null,
      pagina: null,
      texto: 'Texto con cursiva & signos que sigue aquí.\nOtro párrafo.',
    });
    expect(dos).toMatchObject({
      parte: 1,
      titulo: 'El jardín de la Iglesia',
      epigrafe: 'I. Las flores',
    });
  });

  it('omite las notas al pie y conserva las remisiones a otros numerales', () => {
    const [uno] = libro(
      rotulo(1),
      linea(TEXTO, 'Antes (ver ', 150),
      linea(NOTA, '12'),
      linea(REMISION, '345'),
      linea(TEXTO, ') y después.'),
    );
    expect(uno?.texto).toBe('Antes (ver 345) y después.');
  });

  it('un número fuera de la secuencia no abre un numeral', () => {
    expect(libro(rotulo(1), linea(TEXTO, 'Uno.', 150), rotulo(7)).map((n) => n.numero)).toEqual([
      1,
    ]);
  });

  it('usa el índice final para separar dos títulos seguidos', () => {
    const numerales = Array.from({ length: TOTAL_NUMERALES }, (_, i) =>
      [rotulo(i + 1), linea(TEXTO, `Texto ${i + 1}.`, 150)].join('\n'),
    );
    const leidos = libro(
      linea(EPIGRAFE, '<b>x</b>'),
      numerales[0] ?? '',
      linea(EPIGRAFE, '<b>II. EL HUERTO</b>'),
      linea(EPIGRAFE, '<b>Los árboles</b>'),
      ...numerales.slice(1),
      '<page number="2">',
      linea(EPIGRAFE, 'II. El huerto'),
      linea(EPIGRAFE, '– Los árboles'),
    );
    expect(leidos).toHaveLength(TOTAL_NUMERALES);
    expect(leidos[1]?.epigrafe).toBe('Los árboles');
  });
});

describe('aOracion', () => {
  it.each([
    ['EL HOMBRE ES “CAPAZ” DE DIOS', 'El hombre es “capaz” de Dios'],
    ['“CREO” - “CREEMOS”', '“Creo” - “Creemos”'],
    ['IV. LA VIDA EN CRISTO', 'IV. La vida en Cristo'],
    ['“… CONCEBIDO POR OBRA', '“… concebido por obra'],
    ['Ya está bien Escrito', 'Ya está bien Escrito'],
  ])('%s', (impreso, legible) => expect(aOracion(impreso)).toBe(legible));
});
