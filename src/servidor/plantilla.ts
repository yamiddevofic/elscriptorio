import { readFileSync, statSync } from 'node:fs';

/**
 * La página construida, siempre la última. Compilar de nuevo cambia el nombre de sus archivos: con una
 * copia guardada al arrancar, un servidor abierto pediría los de antes y dejaría la pantalla en blanco.
 */
export function leerPlantilla(ruta: string): () => string {
  const cambio = () => statSync(ruta).mtimeMs;
  let fecha = cambio();
  let texto = readFileSync(ruta, 'utf8');
  return () => {
    try {
      const nueva = cambio();
      if (nueva !== fecha) {
        texto = readFileSync(ruta, 'utf8');
        fecha = nueva;
      }
    } catch {
      // Mientras se compila, el archivo desaparece un momento: sirve la que había.
    }
    return texto;
  };
}
