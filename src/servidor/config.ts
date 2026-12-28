import { z } from 'zod';
import { MODELOS, type Modelo } from '../ia/claude.ts';
import type { AccesoPrivado } from './acceso-privado.ts';

/** Admite la forma con corchetes que usan las direcciones web para IPv6. */
export const esAnfitrionLocal = (anfitrion: string): boolean =>
  ['127.0.0.1', '::1', '[::1]', 'localhost'].includes(anfitrion);

/** Solo acepta direcciones privadas IPv4 para la instancia local accesible desde la LAN. */
const esAnfitrionPrivado = (anfitrion: string): boolean => {
  if (!/^\d{1,3}(?:\.\d{1,3}){3}$/.test(anfitrion)) return false;
  const partes = anfitrion.split('.').map(Number);
  if (
    partes.length !== 4 ||
    partes.some((parte) => !Number.isInteger(parte) || parte < 0 || parte > 255)
  )
    return false;
  const [a = NaN, b = NaN] = partes;
  return a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
};

const esAnfitrionLan = (anfitrion: string): boolean =>
  anfitrion === '0.0.0.0' || esAnfitrionPrivado(anfitrion);

const esquema = z
  .object({
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
    ANFITRION: z.string().min(1).default('127.0.0.1'),
    PUERTO: z.coerce.number().int().min(1).max(65535).default(4310),
    URL_PUBLICA: z.url({ protocol: /^https?$/ }).optional(),
    /** En la pública: adónde va quien la abre por `localhost`, para que en el equipo solo haya una. */
    URL_LOCAL: z.url({ protocol: /^https?$/ }).optional(),
    RUTA_BASE: z.string().min(1).default('datos/scriptorio.db'),
    NIVEL_REGISTRO: z.enum(['error', 'aviso', 'info', 'detalle']).default('info'),
    // Público por defecto: un descuido debe mostrar de menos, no de más (ADR-006).
    MODO: z.enum(['local', 'publico']).default('publico'),
    CLAVE_RED_LOCAL: z.string().min(32).max(128).optional(),
    OLLAMA_URL: z.url({ protocol: /^https?$/ }).default('http://127.0.0.1:11434'),
    ACCESS_TEAM_DOMAIN: z.url({ protocol: /^https$/ }).optional(),
    ACCESS_AUD_TAG: z.string().min(1).optional(),
    /** Abre el modo local desde un dominio, solo a este correo y tras Cloudflare Access (ADR-011). */
    CORREO_PRIVADO: z.email().max(254).toLowerCase().optional(),
    MODELO_IA: z.enum(MODELOS).default('claude-opus-5-6'),
    TOPE_MENSUAL_USD: z.coerce.number().min(0).max(1000).default(5),
    /** Enciende a Antonio en la instalación pública (ADR-012). Apagado mientras no se decida. */
    IA_PUBLICA: z.enum(['si', 'no']).default('no'),
    CLOUDFLARE_ACCOUNT_ID: z
      .string()
      .regex(/^[\da-f]{32}$/)
      .optional(),
    CLOUDFLARE_API_TOKEN: z.string().min(20).optional(),
    MODELO_PUBLICO: z.string().min(1).default('@cf/google/gemma-4-26b-a4b-it'),
    /** Modelo de Ollama que responde si Cloudflare falla o se agota. Sin él, se dan las fuentes. */
    MODELO_RESPALDO: z.string().min(1).optional(),
    PREGUNTAS_POR_VISITANTE: z.coerce.number().int().min(0).max(1000).default(10),
    PREGUNTAS_POR_DIA: z.coerce.number().int().min(0).max(100_000).default(150),
    PREGUNTAS_POR_HORA: z.coerce.number().int().min(0).max(1000).default(30),
  })
  .refine(
    (e) =>
      e.MODO === 'publico' ||
      esAnfitrionLocal(e.ANFITRION) ||
      (esAnfitrionLan(e.ANFITRION) && Boolean(e.CLAVE_RED_LOCAL)),
    {
      path: ['ANFITRION'],
      message: 'El acceso local por red requiere una IP privada y CLAVE_RED_LOCAL.',
    },
  )
  .refine((e) => !e.CLAVE_RED_LOCAL || (e.MODO === 'local' && esAnfitrionLan(e.ANFITRION)), {
    path: ['CLAVE_RED_LOCAL'],
    message: 'CLAVE_RED_LOCAL solo se usa en modo local con una dirección de red privada.',
  })
  .refine((e) => Boolean(e.ACCESS_TEAM_DOMAIN) === Boolean(e.ACCESS_AUD_TAG), {
    path: ['ACCESS_TEAM_DOMAIN'],
    message: 'Configura juntos ACCESS_TEAM_DOMAIN y ACCESS_AUD_TAG.',
  })
  .refine((e) => Boolean(e.CLOUDFLARE_ACCOUNT_ID) === Boolean(e.CLOUDFLARE_API_TOKEN), {
    path: ['CLOUDFLARE_API_TOKEN'],
    message: 'Configura juntos CLOUDFLARE_ACCOUNT_ID y CLOUDFLARE_API_TOKEN.',
  })
  .refine(
    (e) =>
      !e.CORREO_PRIVADO ||
      // En desarrollo Vite sirve las páginas por su cuenta y se saltaría la comprobación.
      (e.NODE_ENV === 'production' &&
        e.MODO === 'local' &&
        esAnfitrionLocal(e.ANFITRION) &&
        Boolean(e.ACCESS_AUD_TAG)),
    {
      path: ['CORREO_PRIVADO'],
      message:
        'CORREO_PRIVADO exige producción, MODO=local en 127.0.0.1 y los datos de Cloudflare Access.',
    },
  );

export interface Configuracion {
  produccion: boolean;
  anfitrion: string;
  puerto: number;
  /** Dirección pública sin barra final, cuando la haya. */
  urlPublica: string | null;
  /** La instancia completa de este equipo, sin barra final, si quien abre la pública debe ir a ella. */
  urlLocal: string | null;
  rutaBase: string;
  nivelRegistro: 'error' | 'aviso' | 'info' | 'detalle';
  modoLocal: boolean;
  accesoRedLocal: { usuario: string; clave: string } | null;
  accesoPrivado: AccesoPrivado | null;
  urlOllama: string;
  dominioAcceso: string | null;
  audienciaAcceso: string | null;
  modeloIa: Modelo;
  topeMensualUsd: number;
  preguntasPorHora: number;
  /** Nula si Antonio está apagado en la instalación pública o no tiene con qué responder. */
  iaPublica: {
    cloudflare: { cuenta: string; clave: string } | null;
    modelo: string;
    respaldo: string | null;
    porVisitante: number;
    porDia: number;
  } | null;
}

/** Lee y valida el entorno. Nombra las variables erróneas, pero nunca muestra su valor. */
export function leerConfiguracion(entorno: Record<string, string | undefined>): Configuracion {
  const resultado = esquema.safeParse(entorno);
  if (!resultado.success) {
    const nombres = [...new Set(resultado.error.issues.map((i) => i.path.join('.')))];
    throw new Error(`Configuración no válida. Revisa en .env: ${nombres.join(', ')}.`);
  }
  const e = resultado.data;
  const dominioAcceso = e.ACCESS_TEAM_DOMAIN?.replace(/\/+$/, '') ?? null;
  return {
    produccion: e.NODE_ENV === 'production',
    anfitrion: e.ANFITRION,
    puerto: e.PUERTO,
    urlPublica: e.URL_PUBLICA?.replace(/\/+$/, '') ?? null,
    urlLocal: e.URL_LOCAL?.replace(/\/+$/, '') ?? null,
    rutaBase: e.RUTA_BASE,
    nivelRegistro: e.NIVEL_REGISTRO,
    modoLocal: e.MODO === 'local',
    accesoRedLocal: e.CLAVE_RED_LOCAL ? { usuario: 'scriptorio', clave: e.CLAVE_RED_LOCAL } : null,
    accesoPrivado:
      e.CORREO_PRIVADO && dominioAcceso && e.ACCESS_AUD_TAG
        ? { correo: e.CORREO_PRIVADO, dominio: dominioAcceso, audiencia: e.ACCESS_AUD_TAG }
        : null,
    urlOllama: e.OLLAMA_URL.replace(/\/+$/, ''),
    dominioAcceso,
    audienciaAcceso: e.ACCESS_AUD_TAG ?? null,
    modeloIa: e.MODELO_IA,
    topeMensualUsd: e.TOPE_MENSUAL_USD,
    preguntasPorHora: e.PREGUNTAS_POR_HORA,
    iaPublica:
      e.MODO === 'publico' && e.IA_PUBLICA === 'si' && (e.CLOUDFLARE_API_TOKEN || e.MODELO_RESPALDO)
        ? {
            cloudflare:
              e.CLOUDFLARE_ACCOUNT_ID && e.CLOUDFLARE_API_TOKEN
                ? { cuenta: e.CLOUDFLARE_ACCOUNT_ID, clave: e.CLOUDFLARE_API_TOKEN }
                : null,
            modelo: e.MODELO_PUBLICO,
            respaldo: e.MODELO_RESPALDO ?? null,
            porVisitante: e.PREGUNTAS_POR_VISITANTE,
            porDia: e.PREGUNTAS_POR_DIA,
          }
        : null,
  };
}
