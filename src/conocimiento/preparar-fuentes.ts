import { mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { setTimeout as esperar } from 'node:timers/promises';
import { leerConfiguracion } from '../servidor/config.ts';
import { DOCUMENTOS } from './catalogo-fuentes.ts';
import { extraerFragmentos, type FragmentoOficial } from './fuentes-locales.ts';

const config = leerConfiguracion(process.env);
const carpeta = join(dirname(resolve(config.rutaBase)), 'fuentes');
const fragmentos: FragmentoOficial[] = [];

// La descarga es explícita. El servidor nunca consulta sitios externos al responder.
for (const doc of DOCUMENTOS) {
  const respuesta = await fetch(doc.url, { signal: AbortSignal.timeout(60_000) });
  if (!respuesta.ok) throw new Error(`${doc.id}: HTTP ${respuesta.status}`);
  const tipo = respuesta.headers.get('content-type') ?? '';
  const codificacion = tipo.match(/charset=([^;\s]+)/i)?.[1] ?? 'utf-8';
  const html = new TextDecoder(codificacion).decode(await respuesta.arrayBuffer());
  const partes = extraerFragmentos(html, doc);
  fragmentos.push(...partes);
  process.stdout.write(`${doc.titulo} · ${partes.length} fragmentos\n`);
  await esperar(1000);
}

mkdirSync(carpeta, { recursive: true });
const destino = join(carpeta, 'fragmentos.json');
writeFileSync(`${destino}.tmp`, JSON.stringify(fragmentos), { mode: 0o600 });
renameSync(`${destino}.tmp`, destino);
process.stdout.write(`Fuentes locales preparadas en ${destino}.\n`);
