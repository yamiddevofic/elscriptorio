import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as esperar } from 'node:timers/promises';
import { DIRECCION_OFICIAL } from '../dominio/cita.ts';
import { paginasDelIndice } from './vaticano.ts';

/** La pausa que pide vatican.va en su robots.txt. */
const PAUSA = 2000;
const INDICE = 'index_sp.html';

/**
 * Lee las páginas del Catecismo y las guarda en `carpeta`, que no entra en el repositorio. Las que
 * ya están no se vuelven a pedir: para actualizar el texto, borra la carpeta.
 */
export async function descargarCatecismo(carpeta: string, avisar: (mensaje: string) => void) {
  mkdirSync(carpeta, { recursive: true });
  const traer = async (nombre: string) => {
    const ruta = join(carpeta, nombre);
    if (!existsSync(ruta)) {
      const respuesta = await fetch(`${DIRECCION_OFICIAL}/${nombre}`, {
        signal: AbortSignal.timeout(30_000),
      });
      if (!respuesta.ok) throw new Error(`vatican.va respondió ${respuesta.status} en ${nombre}.`);
      writeFileSync(ruta, new Uint8Array(await respuesta.arrayBuffer()));
      await esperar(PAUSA);
    }
    return new TextDecoder('windows-1252').decode(readFileSync(ruta));
  };

  const nombres = paginasDelIndice(await traer(INDICE));
  const paginas: { nombre: string; html: string }[] = [];
  for (const nombre of nombres) {
    paginas.push({ nombre, html: await traer(nombre) });
    if (paginas.length % 25 === 0) avisar(`${paginas.length} de ${nombres.length} páginas`);
  }
  return paginas;
}
