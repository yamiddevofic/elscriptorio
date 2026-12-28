import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

const SAL = 16;
const TAMANO_CLAVE = 64;
const N = 16_384;
const R = 8;
const P = 1;
const OPCIONES = { N, r: R, p: P, maxmem: 64 * 1024 * 1024 };

export class ErrorDeClave extends Error {
  constructor() {
    super('La contraseña debe tener entre 12 y 256 caracteres.');
    this.name = 'ErrorDeClave';
  }
}

const derivar = (clave: string, sal: Buffer): Promise<Buffer> =>
  new Promise((resolver, rechazar) => {
    scrypt(clave, sal, TAMANO_CLAVE, OPCIONES, (error, resultado) => {
      if (error) rechazar(error);
      else resolver(resultado);
    });
  });

/** Scrypt con parámetros fijos para evitar hashes proporcionados por el cliente que disparen el costo. */
export async function guardarClave(clave: string): Promise<string> {
  if (clave.length < 12 || clave.length > 256) throw new ErrorDeClave();
  const sal = randomBytes(SAL);
  const resumen = await derivar(clave, sal);
  return `scrypt$${N}$${R}$${P}$${sal.toString('base64url')}$${resumen.toString('base64url')}`;
}

/** Un formato desconocido o alterado siempre falla cerrado. */
export async function verificarClave(clave: string, guardada: string | null): Promise<boolean> {
  if (!guardada || clave.length > 256) return false;
  const [algoritmo, n, r, p, salCodificada, resumenCodificado, extra] = guardada.split('$');
  if (
    algoritmo !== 'scrypt' ||
    n !== String(N) ||
    r !== String(R) ||
    p !== String(P) ||
    !salCodificada ||
    !resumenCodificado ||
    extra !== undefined
  )
    return false;
  try {
    const sal = Buffer.from(salCodificada, 'base64url');
    const esperado = Buffer.from(resumenCodificado, 'base64url');
    if (sal.length !== SAL || esperado.length !== TAMANO_CLAVE) return false;
    return timingSafeEqual(await derivar(clave, sal), esperado);
  } catch {
    return false;
  }
}
