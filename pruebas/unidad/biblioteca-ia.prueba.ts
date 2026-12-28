import { describe, expect, it, vi } from 'vitest';
import { DOCUMENTOS } from '../../src/conocimiento/catalogo-fuentes.ts';
import {
  extraerFragmentos,
  type FragmentoOficial,
} from '../../src/conocimiento/fuentes-locales.ts';
import { crearIndiceBiblioteca } from '../../src/conocimiento/indice-biblioteca.ts';
import type { Vectorizador } from '../../src/conocimiento/vectorizador.ts';
import { seccionDeRuta, temaDeSeccion } from '../../src/dominio/contexto-pagina.ts';
import type { AlmacenDeMateriales } from '../../src/persistencia/vectores.ts';

const fragmentos: FragmentoOficial[] = [
  {
    id: 'a',
    documento: 'sacrosanctum-concilium',
    referencia: 'n. 1',
    texto: 'La liturgia y los signos del rito.',
  },
  {
    id: 'b',
    documento: 'rezar-con-los-santos',
    referencia: 'párrafo 1',
    texto: 'La oración y los santos.',
  },
];

function preparar() {
  const datos = new Map<string, { huella: string; valores: Float32Array }>();
  const almacen: AlmacenDeMateriales = {
    todos: () => datos,
    guardar: (_modelo, clave, huella, valores) => {
      datos.set(clave, { huella, valores });
    },
    borrar: (_modelo, clave) => {
      datos.delete(clave);
    },
  };
  const vector = (texto: string) =>
    Float32Array.from(/santos|oración/i.test(texto) ? [0, 1] : [1, 0]);
  const documentos = vi.fn(async (textos: string[]) => textos.map(vector));
  const consulta = vi.fn(async (texto: string) => vector(texto));
  const vectorizador: Vectorizador = { modelo: () => 'prueba', documentos, consulta };
  return {
    indice: crearIndiceBiblioteca(fragmentos, almacen, vectorizador),
    documentos,
    consulta,
    almacen,
    vectorizador,
  };
}

describe('biblioteca oficial', () => {
  it('reconoce la carta en un contenedor con números en negrita y omite notas', () => {
    const documento = DOCUMENTOS.find((d) => d.id === 'duodecimum-saeculum');
    if (!documento) throw new Error('Falta la carta de prueba.');
    const texto = 'Un texto sobre las imágenes sagradas y la fe. '.repeat(4);
    const partes = extraerFragmentos(
      `<div class="text parbase vaticanrichtext"><div></div></div>
       <div class="text parbase container vaticanrichtext"><p>1<b>.</b> ${texto}
       <a href="#_edn1">[1]</a></p><p>Notas</p><p>2. ${texto}</p></div>`,
      documento,
    );
    expect(partes).toHaveLength(1);
    expect(partes[0]?.referencia).toContain('n. 1');
    expect(partes[0]?.texto).not.toContain('[1]');
  });

  it('extrae párrafos sin ejecutar HTML y conserva el número del documento', () => {
    const texto = 'Un párrafo de prueba sobre la liturgia. '.repeat(4);
    const documento = DOCUMENTOS[0];
    if (!documento) throw new Error('Falta el documento de prueba.');
    const partes = extraerFragmentos(
      `<div id="corpo"><p>1. ${texto} &amp; <b>signos</b></p><script>alert(1)</script></div>`,
      documento,
    );
    expect(partes).toHaveLength(1);
    expect(partes[0]).toMatchObject({
      documento: 'sacrosanctum-concilium',
      referencia: 'n. 1 · fragmento 1',
    });
    expect(partes[0]?.texto).toContain('& signos');
  });

  it('reutiliza vectores persistidos y combina palabras con significado', async () => {
    const { indice, documentos, consulta, almacen, vectorizador } = preparar();
    await indice.actualizar();
    expect(indice.estado()).toMatchObject({ hechos: 2, total: 2 });
    expect(documentos).toHaveBeenCalledTimes(1);
    const recuperado = crearIndiceBiblioteca(fragmentos, almacen, vectorizador);
    await recuperado.actualizar();
    expect(documentos).toHaveBeenCalledTimes(1);
    expect((await recuperado.buscar('oración', 1))[0]?.documento.id).toBe('rezar-con-los-santos');
    expect(consulta).toHaveBeenCalledTimes(1);
  });

  it('funciona por palabras cuando no se permiten embeddings', async () => {
    const { almacen, vectorizador, consulta } = preparar();
    const indice = crearIndiceBiblioteca(fragmentos, almacen, vectorizador, false);
    expect((await indice.buscar('liturgia', 1))[0]?.documento.id).toBe('sacrosanctum-concilium');
    expect(consulta).not.toHaveBeenCalled();
  });

  it('solo acepta secciones públicas como contexto de navegación', () => {
    expect(seccionDeRuta('/biblioteca/simbolos')).toBe('simbolos');
    expect(seccionDeRuta('/cuaderno/ensayos/23')).toBeUndefined();
    expect(temaDeSeccion('constructor')).toBe('');
    expect(temaDeSeccion('liturgia')).toContain('Liturgia');
  });
});
