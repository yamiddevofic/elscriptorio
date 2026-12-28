/**
 * Entrega los sucesos según llegan y, mientras no llega el siguiente, pregunta cada cierto tiempo
 * si hay algo que contar. Quien espera minutos a un modelo local merece saber por qué.
 */
export async function* vigilar<T, A>(
  sucesos: AsyncIterable<T>,
  cadaMs: number,
  revisar: () => Promise<A | null>,
): AsyncGenerator<T | A> {
  const origen = sucesos[Symbol.asyncIterator]();
  const pedir = () => {
    const siguiente = origen.next();
    // Si se deja de escuchar antes de que llegue, su fallo ya no le importa a nadie.
    siguiente.catch(() => {});
    return siguiente;
  };
  let siguiente = pedir();
  let reloj: ReturnType<typeof setTimeout> | undefined;
  try {
    while (true) {
      const pausa = new Promise<null>((listo) => {
        reloj = setTimeout(() => listo(null), cadaMs);
      });
      const llegado = await Promise.race([siguiente, pausa]);
      clearTimeout(reloj);
      if (!llegado) {
        const aviso = await revisar();
        if (aviso !== null) yield aviso;
        continue;
      }
      if (llegado.done) return;
      yield llegado.value;
      siguiente = pedir();
    }
  } finally {
    clearTimeout(reloj);
    // Sin esperarlo: puede estar a la espera de un modelo que tarda minutos.
    origen.return?.()?.catch(() => {});
  }
}
