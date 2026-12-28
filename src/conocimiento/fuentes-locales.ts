import { readFileSync } from 'node:fs';
import { z } from 'zod';
import { DOCUMENTOS, type DocumentoOficial } from './catalogo-fuentes.ts';
import { descifrar } from './vaticano.ts';

export interface FragmentoOficial {
  id: string;
  documento: string;
  referencia: string;
  texto: string;
}

export interface ReferenciaOficial {
  etiqueta: string;
  titulo: string;
  institucion: string;
  tipo: DocumentoOficial['tipo'];
  referencia: string;
  url: string;
}

const MAX_FRAGMENTO = 1200;
const ULTIMO_NUMERO: Record<string, number> = {
  'sacrosanctum-concilium': 130,
  'dei-verbum': 26,
  'lumen-gentium': 69,
  'piedad-popular': 288,
  'duodecimum-saeculum': 12,
};
const esquema = z.array(
  z.object({
    id: z.string().min(1),
    documento: z.string(),
    referencia: z.string().min(1),
    texto: z.string().min(1).max(MAX_FRAGMENTO),
  }),
);

/** Solo se aceptan documentos del catálogo; un archivo local no puede cambiar sus enlaces. */
export function leerFragmentos(ruta: string): FragmentoOficial[] {
  try {
    const datos = esquema.parse(JSON.parse(readFileSync(ruta, 'utf8')));
    return datos.filter((f) => DOCUMENTOS.some((d) => d.id === f.documento));
  } catch {
    return [];
  }
}

function limpiar(html: string): string {
  return html
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<a\b[^>]*href="#_edn\d+"[^>]*>[\s\S]*?<\/a>/gi, '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&(?:#\d+|#x[\da-f]+|\w+);/gi, (e) => {
      try {
        return descifrar(e);
      } catch {
        return ' ';
      }
    })
    .replace(/\s+/g, ' ')
    .trim();
}

/** Extrae párrafos de las páginas oficiales del catálogo. Nunca ejecuta HTML. */
export function extraerFragmentos(html: string, doc: DocumentoOficial): FragmentoOficial[] {
  const moderno =
    html.match(
      /<div\b[^>]*class="text parbase container vaticanrichtext"[^>]*>([\s\S]*?)<\/div>/i,
    )?.[1] ??
    html.match(/<div\b[^>]*class="text parbase vaticanrichtext"[^>]*>([\s\S]*?)<\/div>/i)?.[1];
  const cuerpo = moderno ?? html.match(/<div\b[^>]*id="corpo"[^>]*>([\s\S]*)/i)?.[1];
  if (!cuerpo) throw new Error(`No se reconoce el contenido de ${doc.id}.`);
  const fragmentos: FragmentoOficial[] = [];
  let numero = 0;
  let parrafo = 0;
  lectura: for (const p of cuerpo.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)) {
    for (const parte of (p[1] ?? '').split(/<br\s*\/?\s*>/i)) {
      let texto = limpiar(parte);
      if ((numero > 10 || moderno) && /^notas\b/i.test(texto)) break lectura;
      const marca = doc.tipo === 'catequesis' ? null : texto.match(/^(\d{1,3})\s*[.)]\s+/);
      if (marca) {
        const siguiente = Number(marca[1]);
        // El directorio incluye un índice numerado antes del texto.
        if (doc.id === 'piedad-popular' && numero > 0 && numero <= 5 && siguiente === 1) {
          fragmentos.length = 0;
          parrafo = 0;
          numero = 0;
        }
        if (numero === ULTIMO_NUMERO[doc.id] && siguiente < numero) break lectura;
        if (siguiente >= numero) numero = siguiente;
        texto = texto.slice(marca[0].length);
      }
      if (texto.length < 100 || (!moderno && numero === 0)) continue;
      parrafo++;
      let trozo = 0;
      while (texto.length) {
        const corte =
          texto.length <= MAX_FRAGMENTO
            ? texto.length
            : Math.max(texto.lastIndexOf(' ', MAX_FRAGMENTO), 1);
        const contenido = texto.slice(0, corte).trim();
        texto = texto.slice(corte).trimStart();
        if (contenido)
          fragmentos.push({
            id: `${doc.id}:${parrafo}:${trozo++}`,
            documento: doc.id,
            referencia: numero ? `n. ${numero} · fragmento ${parrafo}` : `párrafo ${parrafo}`,
            texto: contenido,
          });
      }
    }
  }
  if (fragmentos.length === 0) throw new Error(`No se hallaron párrafos en ${doc.id}.`);
  return fragmentos;
}
