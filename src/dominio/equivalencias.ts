import { llano } from './palabras.ts';

/**
 * Cómo se dice hoy lo que el Catecismo llama de otra manera. Solo añade palabras para buscar: no
 * cambia la pregunta ni lo que se muestra. Cada grupo de la izquierda tiene que aparecer entero.
 */
const EQUIVALENCIAS: [dicho: RegExp[], enElLibro: string][] = [
  [
    [
      /\b(?:sacerdotes?|curas?|presbiteros?|obispos?|clero)\b/,
      /\b(?:cas(?:a|an|ar|arse|ado|ados|amiento)|espos[ao]s?|matrimonio|novi[ao]s?|mujer|solteros?|pareja)\b/,
    ],
    'celibato célibes ministros ordenados',
  ],
  [[/\bcuras?\b/], 'sacerdote'],
  [[/\bbebes?\b/], 'niños'],
  [[/\b(?:tarot|horoscopos?|carta astral|brujos?|brujas?|ouija|videntes?)\b/], 'adivinación magia'],
  [[/\b(?:emborrach\w*|borrach\w*|trago|licor)\b/], 'embriaguez alcohol templanza'],
  [[/\b(?:gays?|lesbianas?|lgbt\w*)\b/], 'homosexualidad'],
  [[/\b(?:condon(?:es)?|preservativos?|pastillas? anticonceptivas?)\b/], 'anticoncepción'],
  [[/\bin vitro\b/], 'fecundación inseminación artificiales'],
  [[/\b(?:suicid\w+|quitarse la vida|matarse)\b/], 'suicidio'],
  [[/\b(?:chism\w+|hablar mal)\b/], 'maledicencia calumnia'],
];

/** Un sacerdote pregunta «¿puede un sacerdote casar a…?» por el rito, no por su celibato. */
const NO_ES_CELIBATO = /\bcasar a\b|\bmujeres\b|\bcasa a\b/;

/** Las palabras del Catecismo que corresponden a lo escrito, o vacío si no hace falta ninguna. */
export function equivalentes(consulta: string): string {
  const texto = llano(consulta);
  return EQUIVALENCIAS.filter(
    ([dicho, enElLibro]) =>
      dicho.every((d) => d.test(texto)) &&
      !(enElLibro.startsWith('celibato') && NO_ES_CELIBATO.test(texto)),
  )
    .map(([, enElLibro]) => enElLibro)
    .join(' ');
}

export const conEquivalentes = (consulta: string): string =>
  `${consulta} ${equivalentes(consulta)}`.trim();
