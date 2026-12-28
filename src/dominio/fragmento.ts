import { raiz, terminos } from './palabras.ts';

/** Una o dos frases: lo justo para reconocer el pasaje e ir a leerlo a su fuente. */
export const LARGO_FRAGMENTO = 240;

/** El punto de una abreviatura no termina la frase. Sin `\b`: tomaría «oración.» por «n.». */
const FRASES =
  /(?<=[.?!…]["»”)]?)(?<!(?<!\p{L})(?:cf|Cf|s|ss|n|nn|v|S|Sto|Sta|p|art|ap)\.)\s+(?=["«“(¿¡]?\p{Lu})/u;

export const frasesDe = (texto: string): string[] =>
  texto.split(/\n+/).flatMap((p) => p.split(FRASES));

/** Recorta por una palabra entera. */
export function recortada(frase: string, largo: number): string {
  const limpia = frase.trim();
  if (limpia.length <= largo) return limpia;
  const corte = limpia.lastIndexOf(' ', largo - 1);
  return `${limpia.slice(0, corte > 0 ? corte : largo - 1).replace(/[\s,;:]+$/, '')}…`;
}

/** La frase del texto que más tiene que ver con la consulta, recortada si es larga. */
export function fragmentoDe(texto: string, consulta: string, largo = LARGO_FRAGMENTO): string {
  const buscadas = terminos(consulta).map(raiz);
  const frases = frasesDe(texto);
  let mejor = frases[0] ?? '';
  let puntos = -1;
  for (const frase of frases) {
    const suyas = new Set(terminos(frase, 200).map(raiz));
    const total = buscadas.filter((p) => suyas.has(p)).length;
    if (total > puntos) {
      mejor = frase;
      puntos = total;
    }
  }
  return recortada(mejor, largo);
}
