import { createPublicKey, verify } from 'node:crypto';

interface ClaveAcceso {
  kid: string;
  kty: string;
  n: string;
  e: string;
  alg?: string;
  use?: string;
}

export interface IdentidadAcceso {
  correo: string;
  sujeto: string;
}

interface ConjuntoClaves {
  hasta: number;
  claves: ClaveAcceso[];
}

const cache = new Map<string, ConjuntoClaves>();
const MAX_TOKEN = 16_384;
const MAX_EDAD_CACHE_MS = 5 * 60_000;

const json = (parte: string): Record<string, unknown> => {
  const resultado: unknown = JSON.parse(Buffer.from(parte, 'base64url').toString('utf8'));
  if (!resultado || typeof resultado !== 'object' || Array.isArray(resultado))
    throw new Error('JWT inválido.');
  return resultado as Record<string, unknown>;
};

function dominioValido(texto: string): string {
  const url = new URL(texto);
  if (url.protocol !== 'https:' || url.pathname !== '/' || url.search || url.hash)
    throw new Error('El dominio de Cloudflare Access no es válido.');
  return url.origin;
}

async function clavesDe(
  dominio: string,
  fetcher: typeof fetch,
  renovar = false,
  ahora = Date.now(),
): Promise<ClaveAcceso[]> {
  const guardadas = cache.get(dominio);
  if (!renovar && guardadas && guardadas.hasta > ahora) return guardadas.claves;
  const respuesta = await fetcher(`${dominio}/cdn-cgi/access/certs`, {
    signal: AbortSignal.timeout(5_000),
  });
  if (!respuesta.ok) throw new Error('No se pudieron consultar las claves de Cloudflare Access.');
  const cuerpo: unknown = await respuesta.json();
  if (!cuerpo || typeof cuerpo !== 'object' || !('keys' in cuerpo) || !Array.isArray(cuerpo.keys))
    throw new Error('Cloudflare Access devolvió claves inválidas.');
  const claves = cuerpo.keys.filter(
    (clave): clave is ClaveAcceso =>
      !!clave &&
      typeof clave === 'object' &&
      'kid' in clave &&
      typeof clave.kid === 'string' &&
      'kty' in clave &&
      clave.kty === 'RSA' &&
      'n' in clave &&
      typeof clave.n === 'string' &&
      'e' in clave &&
      typeof clave.e === 'string',
  );
  if (claves.length === 0) throw new Error('Cloudflare Access no publicó claves RSA válidas.');
  cache.set(dominio, { claves, hasta: ahora + MAX_EDAD_CACHE_MS });
  return claves;
}

/** Verifica el JWT de Access antes de usar su correo como identidad. */
export async function verificarIdentidadAcceso(
  token: string,
  opciones: {
    dominio: string;
    audiencia: string;
    fetcher?: typeof fetch;
    ahora?: number;
  },
): Promise<IdentidadAcceso> {
  if (token.length > MAX_TOKEN) throw new Error('JWT demasiado grande.');
  const partes = token.split('.');
  if (partes.length !== 3 || partes.some((parte) => !parte)) throw new Error('JWT inválido.');
  const [cabecera, contenido, firma] = partes as [string, string, string];
  const datosCabecera = json(cabecera);
  const datos = json(contenido);
  if (datosCabecera.alg !== 'RS256' || typeof datosCabecera.kid !== 'string')
    throw new Error('Algoritmo JWT no admitido.');

  const dominio = dominioValido(opciones.dominio);
  const ahora = opciones.ahora ?? Date.now();
  const expiracion = datos.exp;
  const noAntesDe = datos.nbf;
  const audiencias = Array.isArray(datos.aud) ? datos.aud : [datos.aud];
  if (
    datos.iss !== dominio ||
    !audiencias.includes(opciones.audiencia) ||
    typeof expiracion !== 'number' ||
    expiracion * 1000 <= ahora ||
    (typeof noAntesDe === 'number' && noAntesDe * 1000 > ahora + 60_000)
  )
    throw new Error('JWT de Cloudflare Access no válido para esta aplicación.');

  const fetcher = opciones.fetcher ?? fetch;
  let claves = await clavesDe(dominio, fetcher, false, ahora);
  let clave = claves.find((c) => c.kid === datosCabecera.kid);
  if (!clave) {
    claves = await clavesDe(dominio, fetcher, true, ahora);
    clave = claves.find((c) => c.kid === datosCabecera.kid);
  }
  if (!clave) throw new Error('La firma JWT de Cloudflare Access no coincide.');
  const publico = createPublicKey({
    key: clave as unknown as import('node:crypto').JsonWebKey,
    format: 'jwk',
  });
  const firmado = `${cabecera}.${contenido}`;
  if (!verify('RSA-SHA256', Buffer.from(firmado), publico, Buffer.from(firma, 'base64url')))
    throw new Error('La firma JWT de Cloudflare Access no es válida.');

  const correo = datos.email;
  const sujeto = datos.sub;
  if (
    typeof correo !== 'string' ||
    correo.length > 254 ||
    !/^\S+@\S+\.\S+$/.test(correo) ||
    typeof sujeto !== 'string' ||
    sujeto.length === 0 ||
    sujeto.length > 200
  )
    throw new Error('La identidad de Cloudflare Access no incluye datos válidos.');
  return { correo: correo.trim().toLowerCase(), sujeto };
}
