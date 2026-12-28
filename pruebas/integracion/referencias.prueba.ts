import { describe, expect, it, vi } from 'vitest';
import { catecismoAntiguo } from '../../src/conocimiento/catecismos-antiguos.ts';
import {
  type ContenidoAntiguo,
  crearPasajesAntiguos,
} from '../../src/conocimiento/pasajes-antiguos.ts';
import astete from '../../src/contenido/astete-1787.json' with { type: 'json' };
import type { Asistente } from '../../src/ia/asistente.ts';
import { crearIaPropia } from '../../src/ia/propia.ts';
import { abrirBase } from '../../src/persistencia/base.ts';
import { guardarCatecismo, repositorioCatecismo } from '../../src/persistencia/catecismo.ts';
import { guardarReferencias, repositorioReferencias } from '../../src/persistencia/referencias.ts';
import { repositorioSecciones } from '../../src/persistencia/secciones.ts';
import { crearAplicacion } from '../../src/servidor/aplicacion.ts';
import { crearRegistro } from '../../src/servidor/registro.ts';
import { buscadorSimple, FUENTE, NUMERALES, orientadorSimple } from '../ayudas.ts';

const conPrevio = NUMERALES.map((n) => ({
  ...n,
  previo: n.numero === 2 ? '# Lema\nUn lema.' : null,
}));

function publica() {
  const base = abrirBase(':memory:');
  guardarReferencias(base, FUENTE, conPrevio);
  return base;
}

describe('índice público', () => {
  it('encuentra lo mismo y en el mismo orden que el índice completo', () => {
    const base = abrirBase(':memory:');
    guardarCatecismo(base, FUENTE, conPrevio);
    const completo = repositorioCatecismo(base);
    const referencias = repositorioReferencias(publica());
    for (const consulta of ['jardín', 'canción jardín', 'fuente antigua', 'lema', 'música', 'xyz'])
      expect(referencias.buscar(consulta, 5).map((n) => n.numero)).toEqual(
        completo.buscar(consulta, 5).map((n) => n.numero),
      );
  });
  it('no tiene el texto en ninguna tabla', () => {
    const base = publica();
    const referencias = repositorioReferencias(base);
    expect(referencias.total()).toBe(NUMERALES.length);
    expect(referencias.fuente()?.derechos).toBe('extracto');
    expect(referencias.rango(1, 5).every((n) => n.texto === '' && n.previo === null)).toBe(true);
    const tablas = base.prepare(`SELECT name FROM sqlite_schema WHERE type = 'table'`).all() as {
      name: string;
    }[];
    for (const { name } of tablas)
      for (const fila of base.prepare(`SELECT * FROM "${name}"`).all())
        expect(JSON.stringify(fila)).not.toContain('tiene una fuente');
  });
  it('se puede repetir, pero no sobre una base con el texto completo', () => {
    const base = publica();
    guardarReferencias(base, FUENTE, conPrevio.slice(0, 2));
    expect(repositorioReferencias(base).buscar('jardineros', 5)).toEqual([]);
    const completa = abrirBase(':memory:');
    guardarCatecismo(completa, FUENTE, conPrevio);
    expect(() => guardarReferencias(completa, FUENTE, conPrevio)).toThrow('texto completo');
  });
  const crear = (cambios: Partial<Parameters<typeof crearAplicacion>[0]> = {}) => {
    const base = publica();
    const catecismo = repositorioReferencias(base);
    const app = crearAplicacion({
      secciones: repositorioSecciones(base),
      catecismo,
      buscador: buscadorSimple(catecismo),
      orientador: orientadorSimple(catecismo),
      seccionesAfines: async () => [],
      destino: async () => ({
        local: false,
        publico: true,
        proveedor: '',
        modelo: null,
        conCuaderno: false,
      }),
      asistente: {} as Asistente,
      modoLocal: false,
      registro: crearRegistro('error', () => {}),
      produccion: true,
      ...cambios,
    });
    return async (query: string, variables = {}) =>
      app.request('https://ejemplo.test/graphql', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query, variables }),
      });
  };
  it('la API da el lugar y el enlace, nunca el texto ni una cita suelta', async () => {
    const campos = '{ numero titulo texto previo fragmento pagina }';
    const r = await crear()(
      `{ numerales(desde: 1, hasta: 2) ${campos} buscar(consulta: "jardín") ${campos} }`,
    );
    const { data } = await r.json();
    expect(data.buscar.length).toBeGreaterThan(0);
    for (const n of [...data.numerales, ...data.buscar]) {
      expect(n).toMatchObject({ texto: null, previo: null, fragmento: null });
      expect(n.pagina).toContain('https://www.vatican.va/');
    }
  });

  it('con un catecismo antiguo, busca en él y entrega su texto entero', async () => {
    const libro = catecismoAntiguo('astete');
    if (!libro) throw new Error('Falta el Astete.');
    const pasajes = crearPasajesAntiguos(libro, astete as unknown as ContenidoAntiguo);
    const campos = '{ texto antiguo { libro ruta } }';
    const { data } = await (
      await crear({ antiguo: { id: 'astete', pasajes } })(
        `{ libroPublico numerales(desde: 1, hasta: 2) ${campos} buscar(consulta: "bautismo") ${campos}
           sugerencias(consulta: "bautismo") { ruta } }`,
      )
    ).json();
    expect(data.libroPublico).toBe('astete');
    expect(data.buscar[0].texto).toContain('Qué cosa es el Sacramento del Bautismo?');
    expect(data.buscar[0].antiguo.ruta).toMatch(/astete\/sacramentos#p-\d+$/);
    expect(data.sugerencias.map((s: { ruta: string }) => s.ruta)).toContain(
      data.buscar[0].antiguo.ruta,
    );
    // El Catecismo actual sigue sin su texto.
    expect(data.numerales).toEqual([
      { texto: null, antiguo: null },
      { texto: null, antiguo: null },
    ]);
  });
  it('sin IA propia permitida, o con una conexión no válida, la pregunta no sale', async () => {
    const preguntar = vi.fn();
    const asistente = { preguntar } as unknown as Asistente;
    const query = `subscription ($c: ConexionEntrada) { preguntar(pregunta: "¿Qué?", conexion: $c) { tipo } }`;
    const clave = 'clave-de-visita-123';
    const c = { proveedor: 'openai', modelo: 'm', clave };
    const cerrada = await (await crear({ asistente })(query, { c })).text();
    expect(cerrada).toContain('no se puede conectar otra IA');
    const abierta = crear({ asistente, iaPropia: crearIaPropia(() => true) });
    const mala = await (await abierta(query, { c: { ...c, proveedor: 'otro' } })).text();
    expect(mala).toContain('no es válida');
    expect(cerrada + mala).not.toContain(clave);
    expect(preguntar).not.toHaveBeenCalled();
  });
});
