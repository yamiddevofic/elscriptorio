/**
 * El paso de la portada al libro. La escena llega tarde y pesa: aquí solo se guarda cómo avisarle, para
 * que la barra no dependa de ella. Sin escena, o con las animaciones detenidas, se navega sin más.
 */
interface Entrada {
  puede(): boolean;
  /** Termina con el papel llenando la pantalla. */
  entrar(): Promise<void>;
  /** Vuelve a la portada, si al final no se fue a ninguna parte. */
  salir(): void;
}

let entrada: Entrada | null = null;
const raiz = () => document.documentElement;

export function alEntrar(nueva: Entrada): () => void {
  entrada = nueva;
  return () => {
    if (entrada === nueva) entrada = null;
    // La portada ya no está: lo que se ve es la página de destino.
    delete raiz().dataset.entrando;
  };
}

/** Si algo falla o tarda, la persona llega igual a donde iba. */
const MAXIMO = 1600;
/** Lo que se espera a la página de destino antes de darla por perdida. */
const PACIENCIA = 8000;

/** Entra en el libro. El papel queda a la vista hasta que la página siguiente ocupa su lugar. */
export async function entrarAlLibro(): Promise<boolean> {
  const suya = entrada;
  if (!suya?.puede()) return false;
  raiz().dataset.entrando = '';
  setTimeout(() => {
    if (entrada !== suya) return;
    delete raiz().dataset.entrando;
    suya.salir();
  }, PACIENCIA);
  await Promise.race([
    suya.entrar().catch(() => {}),
    new Promise((seguir) => setTimeout(seguir, MAXIMO)),
  ]);
  return true;
}
