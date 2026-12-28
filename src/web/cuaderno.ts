import { useSyncExternalStore } from 'react';
import { cliente } from './cliente.ts';
import { CUADERNO } from './consultas.ts';
import {
  APUNTES,
  type ApunteVista,
  BORRAR_APUNTE,
  BORRAR_IMAGEN,
  CAMBIAR_APUNTE,
  CREAR_APUNTE,
  clienteCuaderno,
  type EntradaVista,
  type ImagenNueva,
  PONER_IMAGEN,
  RECORDAR,
} from './consultas-cuaderno.ts';
import { type CuentaVista, estadoCuenta } from './cuentas.ts';
import type { Parte } from './estudio.ts';

/** Los apuntes se ven en todas las páginas de lectura: se cargan una vez y se comparten. */
interface Estado {
  /** Falso hasta saber si hay cuaderno. */
  listo: boolean;
  /** Falso en modo público, donde no hay cuaderno. */
  disponible: boolean;
  requiereCuenta: boolean;
  autenticada: boolean;
  cuenta: CuentaVista | null;
  apuntes: ApunteVista[];
}

const SIN_CUADERNO: Omit<Estado, 'listo'> = {
  disponible: false,
  requiereCuenta: false,
  autenticada: false,
  cuenta: null,
  apuntes: [],
};

let estado: Estado = { listo: false, ...SIN_CUADERNO };
const oyentes = new Set<() => void>();
const publicar = (cambio: Partial<Estado>) => {
  estado = { ...estado, ...cambio };
  for (const avisar of oyentes) avisar();
};

const leerApuntes = async () =>
  (await clienteCuaderno.query(APUNTES, {}).toPromise()).data?.apuntes ?? null;

async function averiguar(): Promise<Omit<Estado, 'listo'>> {
  const { cuenta, metodos } = await estadoCuenta();
  if (metodos) {
    const apuntes = cuenta && (await leerApuntes());
    const conCuentas = { ...SIN_CUADERNO, disponible: true, requiereCuenta: true };
    return apuntes ? { ...conCuentas, autenticada: true, cuenta, apuntes } : conCuentas;
  }
  const { data } = await cliente.query(CUADERNO, {}).toPromise();
  if (!data?.cuaderno) return SIN_CUADERNO;
  const apuntes = (await leerApuntes()) ?? [];
  return { ...SIN_CUADERNO, disponible: true, autenticada: true, apuntes };
}

const abrir = async () =>
  publicar({ listo: true, ...(await averiguar().catch(() => SIN_CUADERNO)) });

/** Lo que se anote antes de saber si hay cuaderno espera a esta promesa. */
let apertura: Promise<void> = Promise.resolve();

export function abrirCuaderno(): Promise<void> {
  apertura = abrir();
  return apertura;
}

export const useCuaderno = () =>
  useSyncExternalStore(
    (avisar) => {
      oyentes.add(avisar);
      return () => oyentes.delete(avisar);
    },
    () => estado,
  );

/** Devuelve el apunte creado, o nulo si no se pudo guardar. */
export async function apuntar(
  nuevo: Pick<ApunteVista, 'numero' | 'cita' | 'inicio' | 'texto'>,
): Promise<ApunteVista | null> {
  const { data } = await clienteCuaderno.mutation(CREAR_APUNTE, nuevo).toPromise();
  if (!data) return null;
  publicar({ apuntes: [data.apunte, ...estado.apuntes] });
  return data.apunte;
}

export async function cambiarApunte(id: number, texto: string): Promise<boolean> {
  const { data } = await clienteCuaderno.mutation(CAMBIAR_APUNTE, { id, texto }).toPromise();
  if (!data) return false;
  publicar({ apuntes: estado.apuntes.map((a) => (a.id === id ? data.apunte : a)) });
  return true;
}

const conImagenes = (
  id: number,
  cambiar: (de: ApunteVista['imagenes']) => ApunteVista['imagenes'],
) =>
  publicar({
    apuntes: estado.apuntes.map((a) => (a.id === id ? { ...a, imagenes: cambiar(a.imagenes) } : a)),
  });

interface CambioDeImagenes<T> {
  quitar: number[];
  poner: T[];
}

/** Quita y añade imágenes a un apunte ya guardado. Devuelve lo que no se pudo hacer. */
export async function cambiarImagenes<T extends ImagenNueva>(
  id: number,
  { quitar, poner }: CambioDeImagenes<T>,
): Promise<CambioDeImagenes<T>> {
  const pendiente: CambioDeImagenes<T> = { quitar: [], poner: [] };
  for (const imagen of quitar) {
    const { error } = await clienteCuaderno.mutation(BORRAR_IMAGEN, { id: imagen }).toPromise();
    if (error) pendiente.quitar.push(imagen);
    else conImagenes(id, (de) => de.filter((i) => i.id !== imagen));
  }
  // De una en una: así conservan su orden y ninguna petición es enorme.
  for (const nueva of poner) {
    const { datos, ancho, alto, descripcion } = nueva;
    const { data } = await clienteCuaderno
      .mutation(PONER_IMAGEN, { apunteId: id, datos, ancho, alto, descripcion })
      .toPromise();
    if (data) conImagenes(id, (de) => [...de, data.imagen]);
    else pendiente.poner.push(nueva);
  }
  return pendiente;
}

export async function borrarApunte(id: number): Promise<boolean> {
  const { error } = await clienteCuaderno.mutation(BORRAR_APUNTE, { id }).toPromise();
  if (error) return false;
  publicar({ apuntes: estado.apuntes.filter((a) => a.id !== id) });
  return true;
}

/** Anota en el historial. Si falla no se avisa: no debe interrumpir el estudio. */
export async function recordar(tipo: EntradaVista['tipo'], texto: string, partes?: Parte[]) {
  await apertura;
  if (!estado.disponible) return;
  const respuesta = partes?.map((p) =>
    p.tipo === 'texto' ? { texto: p.texto } : { numero: p.numero },
  );
  await clienteCuaderno
    .mutation(RECORDAR, { tipo, texto, ...(respuesta && { partes: respuesta }) })
    .toPromise();
}
