/** Palabras sin valor para buscar en el Catecismo. */
const VACIAS = new Set(
  `a al algo ante como con cual cuales cuando cuanto de del desde dice dicen dijo donde e el ella
  ellas ellos en entre era es esa ese eso esta este esto existe explica explicame fue ha hace hacer
  hacen haber hay hasta iglesia catecismo catolica catolico la las le les lo los mas me mi mis muy no
  nos o para pero por porque puede pueden puedo que quien quienes quiero saber se segun ser si sin
  sobre son su sus significa tan te tiene tienen tu tus un una uno unos unas y ya yo debo debe
  debemos ensena ensenan ensenar ensenanza habla hablan hacemos podemos tenemos vale
  cristiana cristianas cristiano cristianos despues pasa`.split(/\s+/),
);

export const sinTildes = (texto: string): string =>
  texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** El texto reducido a sus palabras: dos versiones que solo cambian en signos o tildes coinciden. */
export const llano = (texto: string): string =>
  (sinTildes(texto).match(/[\p{L}\p{N}]+/gu) ?? []).join(' ');

const utilesDe = (texto: string): string[] =>
  (sinTildes(texto).match(/[\p{L}\p{N}]+/gu) ?? []).filter((p) => p.length > 1);

/** Las raíces de las palabras que dicen algo. Vacío si la frase solo lleva palabras de enlace. */
export const raicesPropias = (texto: string): string[] => [
  ...new Set(
    utilesDe(texto)
      .filter((p) => !VACIAS.has(p))
      .map(raiz),
  ),
];

/** Las palabras de una consulta que sirven para buscar, sin tildes ni repeticiones. */
export function terminos(consulta: string, maximo = 12): string[] {
  const utiles = utilesDe(consulta);
  const significativas = utiles.filter((p) => !VACIAS.has(p));
  // «Iglesia» no distingue nada dentro de una pregunta, pero sola es una búsqueda legítima.
  return [...new Set(significativas.length > 0 ? significativas : utiles)].slice(0, maximo);
}

/** Terminaciones frecuentes, de la más larga a la más corta: se quita la primera que cabe. */
const TERMINACIONES = `izaciones amientos imientos izacion izamos izando aciones iciones amiento
  imiento izados izadas izaron izado izada acion icion mente izar izan ismos idades iendo ismo idad
  amos emos imos ando ados adas idos idas aron ieron iza ado ada ido ida ion ian ias ia ar er ir an
  en as es os a e o s`.split(/\s+/);

const RAIZ_MINIMA = 4;

/** Aproxima la raíz de una palabra sin tildes: «bautizamos» y «bautismo» comparten «baut». */
export function raiz(palabra: string): string {
  const fin = TERMINACIONES.find(
    (t) => palabra.endsWith(t) && palabra.length - t.length >= RAIZ_MINIMA,
  );
  return fin ? palabra.slice(0, -fin.length) : palabra;
}
