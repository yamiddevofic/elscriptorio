import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { promisify } from 'node:util';
import { type Fuente, TOTAL_NUMERALES } from '../dominio/catecismo.ts';
import { DIRECCION_OFICIAL } from '../dominio/cita.ts';
import { abrirBase } from '../persistencia/base.ts';
import { guardarCatecismo } from '../persistencia/catecismo.ts';
import { leerConfiguracion } from '../servidor/config.ts';
import { descargarCatecismo } from './descargar.ts';
import { extraerNumerales } from './extraer.ts';
import { componerCatecismo } from './oficial.ts';

const RAIZ = join(import.meta.dirname, '../..');
/** La estructura se lee de esta edición exacta; el texto, de vatican.va. */
const HUELLA_DEL_PDF = 'b2ee254e87f16053695bcf8ed21df4cdbc7a6b2f34e862459f40fd27b78e20cc';

/** Las variantes conocidas entre las dos ediciones; véase ADR-003. */
const MAX_VARIANTES = 40;

const pdf = resolve(process.argv[2] ?? join(RAIZ, '../catecismo20231031082545127124.pdf'));
const huellaPdf = createHash('sha256').update(readFileSync(pdf)).digest('hex');
if (huellaPdf !== HUELLA_DEL_PDF) {
  throw new Error(
    'Este PDF no es la edición del Opus Dei (2-8-2018) para la que se verificó la extracción.',
  );
}

const temporal = mkdtempSync(join(tmpdir(), 'scriptorio-'));
try {
  console.log('Leyendo el PDF (unos 15 segundos)…');
  const salida = join(temporal, 'catecismo');
  await promisify(execFile)('pdftohtml', ['-xml', '-i', '-q', pdf, salida]);
  const impresos = extraerNumerales(readFileSync(`${salida}.xml`, 'utf8'));
  if (impresos.length !== TOTAL_NUMERALES || impresos.some((n) => !n.texto)) {
    throw new Error(`Se esperaban ${TOTAL_NUMERALES} numerales y hay ${impresos.length}.`);
  }

  const rutaBase = resolve(RAIZ, leerConfiguracion(process.env).rutaBase);
  const carpeta = join(dirname(rutaBase), 'vaticano');
  console.log('Leyendo la edición oficial en vatican.va (unos 4 minutos la primera vez)…');
  const paginas = await descargarCatecismo(carpeta, console.log);
  const { numerales, variantes } = componerCatecismo(impresos, paginas);
  if (variantes.length > MAX_VARIANTES) {
    throw new Error(`Las dos ediciones difieren en ${variantes.length} numerales: revísalas.`);
  }

  const huella = createHash('sha256');
  for (const p of paginas) huella.update(p.html);
  const consulta = statSync(join(carpeta, 'index_sp.html')).mtime.toLocaleDateString('es-CO', {
    dateStyle: 'long',
  });
  const fuente: Fuente = {
    slug: 'catecismo',
    titulo: 'Catecismo de la Iglesia Católica',
    edicion: `Edición oficial en español de vatican.va, consultada el ${consulta}`,
    institucion: 'Libreria Editrice Vaticana',
    autoridad: 'magisterio',
    derechos: 'privado',
    url: `${DIRECCION_OFICIAL}/index_sp.html`,
    huella: huella.digest('hex'),
  };
  const base = abrirBase(rutaBase);
  guardarCatecismo(base, fuente, numerales);
  base.close();
  console.log(`Listo: ${numerales.length} numerales con el texto oficial.`);
  console.log(`Distintos de la edición impresa: ${variantes.join(', ') || 'ninguno'}.`);
} finally {
  rmSync(temporal, { recursive: true, force: true });
}
