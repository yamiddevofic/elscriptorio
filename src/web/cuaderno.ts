import { useSyncExternalStore } from 'react';
import type { AnotacionAstete } from '../dominio/anotacion-astete.ts';
import { cliente } from './cliente.ts';
import { CUADERNO } from './consultas.ts';
import {
  ANOTACIONES_ASTETE,
  type AnotacionAsteteVista,
  APUNTES,
  type ApunteVista,
  BORRAR_ANOTACION_ASTETE,
  BORRAR_APUNTE,
  BORRAR_IMAGEN,
  CAMBIAR_ANOTACION_ASTETE,
  CAMBIAR_APUNTE,
  CREAR_ANOTACION_ASTETE,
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
  anotacionesAstete: AnotacionAsteteVista[];
}

const SIN_CUADERNO: Omit<Estado, 'listo'> = {
  disponible: false,
  requiereCuenta: false,
  autenticada: false,
  cuenta: null,
  apuntes: [],
  anotacionesAstete: [],
};

let estado: Estado = { listo: false, ...SIN_CUADERNO };
const oyentes = new Set<() => void>();
const publicar = (cambio: Partial<Estado>) => {
  estado = { ...estado, ...cambio };
  for (const avisar of oyentes) avisar();
};

const leerApuntes = async () =>
  (await clienteCuaderno.query(APUNTES, {}).toPromise()).data?.apuntes ?? null;

const leerAnotacionesAstete = async () =>
  (await clienteCuaderno.query(ANOTACIONES_ASTETE, {}).toPromise()).data?.anotacionesAstete ?? null;

async function averiguar(): Promise<Omit<Estado, 'listo'>> {
  const { cuenta, metodos } = await estadoCuenta();
  if (metodos) {
    const conCuentas = { ...SIN_CUADERNO, disponible: true, requiereCuenta: true };
    if (!cuenta) return conCuentas;
    const [apuntes, anotacionesAstete] = await Promise.all([
      leerApuntes(),
      leerAnotacionesAstete(),
    ]);
    return apuntes
      ? {
          ...conCuentas,
          autenticada: true,
          cuenta,
          apuntes,
          anotacionesAstete: anotacionesAstete ?? [],
        }
      : conCuentas;
  }
  const { data } = await cliente.query(CUADERNO, {}).toPromise();
  if (!data?.cuaderno) return SIN_CUADERNO;
  const [apuntes, anotacionesAstete] = await Promise.all([leerApuntes(), leerAnotacionesAstete()]);
  return {
    ...SIN_CUADERNO,
    disponible: true,
    autenticada: true,
    apuntes: apuntes ?? [],
    anotacionesAstete: anotacionesAstete ?? [],
  };
}

const abrir = async () =>
  publicar({ listo: true, ...(await averiguar().catch(() => SIN_CUADERNO)) });

/** Lo que se anote antes de saber si hay cuaderno espera a esta promesa. */
let apertura: Promise<void> = Promise.resolve();

export function abrirCuaderno(): Promise<void> {
  // Al cambiar de sesión se vacía primero la vista; nunca se conserva contenido de otra cuenta.
  publicar({ listo: false, ...SIN_CUADERNO });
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

export async function crearAnotacionAstete(
  nueva: Omit<AnotacionAstete, 'id' | 'creado' | 'actualizado'>,
): Promise<AnotacionAstete | null> {
  try {
    const { data } = await clienteCuaderno.mutation(CREAR_ANOTACION_ASTETE, nueva).toPromise();
    if (!data) return null;
    publicar({ anotacionesAstete: [data.anotacion, ...estado.anotacionesAstete] });
    return data.anotacion;
  } catch {
    return null;
  }
}

export async function cambiarAnotacionAstete(id: number, texto: string): Promise<boolean> {
  try {
    const { data } = await clienteCuaderno
      .mutation(CAMBIAR_ANOTACION_ASTETE, { id, texto })
      .toPromise();
    if (!data) return false;
    publicar({
      anotacionesAstete: estado.anotacionesAstete.map((a) => (a.id === id ? data.anotacion : a)),
    });
    return true;
  } catch {
    return false;
  }
}

export async function borrarAnotacionAstete(id: number): Promise<boolean> {
  try {
    const { data } = await clienteCuaderno.mutation(BORRAR_ANOTACION_ASTETE, { id }).toPromise();
    if (!data) return false;
    publicar({ anotacionesAstete: estado.anotacionesAstete.filter((a) => a.id !== id) });
    return true;
  } catch {
    return false;
  }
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
