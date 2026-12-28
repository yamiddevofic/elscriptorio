import { beforeEach, describe, expect, it } from 'vitest';
import { crearDiccionario } from '../../src/conocimiento/diccionario.ts';
import { crearMemoria } from '../../src/conocimiento/memoria.ts';
import { crearVectorizador } from '../../src/conocimiento/vectorizador.ts';
import { type Material, materialesDe } from '../../src/dominio/cuaderno.ts';
import { materialesDeRecursos } from '../../src/dominio/recurso.ts';
import { repositorioAjustes } from '../../src/persistencia/ajustes.ts';
import { abrirBase } from '../../src/persistencia/base.ts';
import { guardarCatecismo, repositorioCatecismo } from '../../src/persistencia/catecismo.ts';
import { repositorioCuaderno } from '../../src/persistencia/cuaderno.ts';
import { repositorioTerminos } from '../../src/persistencia/diccionario.ts';
import { repositorioInvestigaciones } from '../../src/persistencia/investigaciones.ts';
import { repositorioRecursos } from '../../src/persistencia/recursos.ts';
import { repositorioSecciones } from '../../src/persistencia/secciones.ts';
import { almacenDeMateriales } from '../../src/persistencia/vectores.ts';
import { crearAplicacion } from '../../src/servidor/aplicacion.ts';
import { crearRegistro } from '../../src/servidor/registro.ts';
import { buscadorSimple, FUENTE, NUMERALES, orientadorSimple } from '../ayudas.ts';

let reloj: number;
let caido: boolean;
let vectorizados: string[];
const ollama = {
  async vectorizar(_: string, textos: string[]) {
    if (caido) throw new Error('sin conexión');
    vectorizados.push(...textos);
    return textos.map((t) => Float32Array.from(/canción|melodía/.test(t) ? [1, 0] : [0, 0.3]));
  },
};

function preparar({ modoLocal = true } = {}) {
  const base = abrirBase(':memory:');
  guardarCatecismo(base, FUENTE, NUMERALES);
  const catecismo = repositorioCatecismo(base);
  const ajustes = repositorioAjustes(base);
  const cuaderno = repositorioCuaderno(base, () => new Date(reloj++ * 1000).toISOString());
  const recursos = repositorioRecursos(base);
  const memoria = crearMemoria(
    () => [...materialesDe(cuaderno), ...materialesDeRecursos(recursos.listar())],
    almacenDeMateriales(base),
    crearVectorizador(ollama, ajustes),
  );
  const buscador = buscadorSimple(catecismo);
  const app = crearAplicacion({
    secciones: repositorioSecciones(base),
    catecismo,
    buscador,
    orientador: orientadorSimple(catecismo),
    seccionesAfines: async () => [],
    destino: async () => ({
      local: true,
      publico: false,
      proveedor: '',
      modelo: null,
      conCuaderno: true,
    }),
    asistente: { async *preguntar() {} },
    modoLocal,
    cuaderno: {
      cuaderno,
      investigaciones: repositorioInvestigaciones(base),
      recursos,
      diccionario: crearDiccionario([], repositorioTerminos(base), catecismo.numeral),
      memoria,
      ajustes,
      catecismo,
      buscador,
    },
    registro: crearRegistro('error', () => {}),
    produccion: true,
  });
  const pedir = async (query: string, variables = {}, cabeceras = {}) => {
    const r = await app.request('http://127.0.0.1:4310/cuaderno/graphql', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...cabeceras },
      body: JSON.stringify({ query, variables }),
    });
    return { estado: r.status, ...(r.ok ? await r.json() : {}) };
  };
  return { base, app, cuaderno, memoria, ajustes, pedir };
}

beforeEach(() => {
  reloj = 1;
  caido = false;
  vectorizados = [];
});

describe('preguntas de investigación', () => {
  it('guarda, edita y borra preguntas independientemente del historial', async () => {
    const { pedir } = preparar();
    const creada = await pedir(
      'mutation { crearInvestigacion(pregunta: "¿Qué es el jardín?") { id estado respuesta } }',
    );
    const id = creada.data.crearInvestigacion.id;
    expect(creada.data.crearInvestigacion).toMatchObject({ estado: 'pendiente', respuesta: '' });
    const invalida = await pedir(
      `mutation { cambiarInvestigacion(id: ${id}, pregunta: "¿Qué es el jardín?", respuesta: "", fuentes: "", estado: "respondida") { id } }`,
    );
    expect(invalida.errors).toBeDefined();
    const editada = await pedir(
      `mutation { cambiarInvestigacion(id: ${id}, pregunta: "¿Qué es el jardín?", respuesta: "Un huerto.", fuentes: "Catecismo 1", estado: "respondida") { id estado respuesta fuentes } }`,
    );
    expect(editada.data.cambiarInvestigacion).toMatchObject({
      estado: 'respondida',
      respuesta: 'Un huerto.',
      fuentes: 'Catecismo 1',
    });
    const listado = await pedir(
      '{ investigaciones { id pregunta respuesta estado } historial { id } }',
    );
    expect(listado.data.investigaciones).toHaveLength(1);
    expect(listado.data.historial).toHaveLength(0);
    await pedir(`mutation { borrarInvestigacion(id: ${id}) }`);
    expect((await pedir('{ investigaciones { id } }')).data.investigaciones).toEqual([]);
  });

  it('rechaza preguntas vacías y demasiado largas', async () => {
    const { pedir } = preparar();
    const consulta =
      'mutation Crear($pregunta: String!) { crearInvestigacion(pregunta: $pregunta) { id } }';
    expect((await pedir(consulta, { pregunta: ' ' })).errors).toBeDefined();
    expect((await pedir(consulta, { pregunta: 'a'.repeat(501) })).errors).toBeDefined();
  });
});

describe('recursos propios', () => {
  const CREAR =
    'mutation Crear($datos: RecursoEntrada!) { crearRecurso(datos: $datos) { id tipo titulo autor enlace texto investigacionId } }';

  it('guarda, edita y borra un recurso, y completa el enlace', async () => {
    const { pedir } = preparar();
    const datos = { tipo: 'pagina', titulo: ' La huerta ', enlace: 'www.huerta.test/uno' };
    const { crearRecurso } = (await pedir(CREAR, { datos })).data;
    expect(crearRecurso).toMatchObject({
      titulo: 'La huerta',
      autor: '',
      enlace: 'https://www.huerta.test/uno',
      texto: '',
      investigacionId: null,
    });
    const cambiar =
      'mutation Cambiar($id: Int!, $datos: RecursoEntrada!) { cambiarRecurso(id: $id, datos: $datos) { titulo tipo enlace } }';
    const nuevos = { tipo: 'libro', titulo: 'La huerta vieja' };
    expect((await pedir(cambiar, { id: crearRecurso.id, datos: nuevos })).data).toEqual({
      cambiarRecurso: { ...nuevos, enlace: null },
    });
    expect((await pedir(cambiar, { id: 99, datos: nuevos })).errors).toBeDefined();
    await pedir(`mutation { borrarRecurso(id: ${crearRecurso.id}) }`);
    expect((await pedir('{ recursos { id } }')).data.recursos).toEqual([]);
  });

  it('rechaza lo que no se puede guardar', async () => {
    const { pedir } = preparar();
    const bueno = { tipo: 'libro', titulo: 'La huerta' };
    for (const malo of [
      { titulo: '  ' },
      { titulo: 'a'.repeat(201) },
      { tipo: 'documento-oficial' },
      { enlace: 'javascript:alert(1)' },
      { enlace: 'no es una dirección' },
      { texto: 'a'.repeat(10_001) },
      { investigacionId: 99 },
    ])
      expect(
        (await pedir(CREAR, { datos: { ...bueno, ...malo } })).errors,
        `${Object.keys(malo)}`,
      ).toBeDefined();
    expect((await pedir('{ recursos { id } }')).data.recursos).toEqual([]);
  });

  it('conserva los recursos al borrar la investigación', async () => {
    const { pedir } = preparar();
    const { id } = (
      await pedir('mutation { crearInvestigacion(pregunta: "¿Y el jardín?") { id } }')
    ).data.crearInvestigacion;
    const datos = { tipo: 'libro', titulo: 'La huerta', investigacionId: id };
    expect((await pedir(CREAR, { datos })).data.crearRecurso.investigacionId).toBe(id);
    await pedir(`mutation { borrarInvestigacion(id: ${id}) }`);
    expect((await pedir('{ recursos { titulo investigacionId } }')).data.recursos).toEqual([
      { titulo: 'La huerta', investigacionId: null },
    ]);
  });

  it('se encuentra por lo que dice, y sin texto no hay nada que encontrar', async () => {
    const { pedir, memoria } = preparar();
    const datos = { tipo: 'libro', titulo: 'Cantos', autor: 'Ana' };
    await pedir(CREAR, { datos });
    await pedir(CREAR, { datos: { ...datos, texto: 'Una melodía antigua.' } });
    await memoria.actualizar();
    const parecidos = await pedir(
      '{ parecidos(texto: "canción", clases: ["recurso"]) { clase titulo texto } }',
    );
    expect(parecidos.data.parecidos).toEqual([
      { clase: 'recurso', titulo: 'Cantos, de Ana', texto: 'Una melodía antigua.' },
    ]);
  });
});

describe('historial', () => {
  it('repetir algo actualiza su entrada y conserva la respuesta', () => {
    const { cuaderno } = preparar();
    cuaderno.recordar('pregunta', '¿Qué es un jardín?');
    cuaderno.recordar('pregunta', '¿Qué es un jardín?', [{ tipo: 'texto', texto: 'Un huerto.' }]);
    cuaderno.recordar('consulta', 'jardín');
    cuaderno.recordar('pregunta', 'que es un jardin');
    const historial = cuaderno.historial({}, 10);
    expect(historial.map((e) => [e.tipo, e.texto, e.veces])).toEqual([
      ['pregunta', 'que es un jardin', 2],
      ['consulta', 'jardín', 1],
    ]);
    expect(historial[0]?.partes).toEqual([{ tipo: 'texto', texto: 'Un huerto.' }]);
  });

  it('se recorre por páginas, se filtra y usa el índice por fecha', () => {
    const { base, cuaderno } = preparar();
    for (let i = 1; i <= 7; i++) cuaderno.recordar(i % 2 ? 'consulta' : 'numeral', `Término ${i}`);
    const primera = cuaderno.historial({}, 3);
    const segunda = cuaderno.historial({ tras: primera.at(-1) }, 3);
    expect([...primera, ...segunda].map((e) => e.texto.at(-1)).join('')).toBe('765432');
    expect(cuaderno.historial({ tipo: 'numeral' }, 10)).toHaveLength(3);
    expect(cuaderno.historial({ contiene: 'TERMINO 4' }, 10).map((e) => e.texto)).toEqual([
      'Término 4',
    ]);
    const plan = base
      .prepare(
        "EXPLAIN QUERY PLAN SELECT id FROM historial WHERE (fecha, id) < ('9', 0) ORDER BY fecha DESC, id DESC LIMIT 30",
      )
      .all()
      .map((p) => String(p.detail));
    expect(plan.join()).toContain('historial_fecha');
    expect(plan.join()).not.toContain('TEMP B-TREE');
  });
});

describe('API del cuaderno', () => {
  const CREAR = `mutation($numero: Int, $cita: String, $inicio: Int, $texto: String!) {
    crearApunte(numero: $numero, cita: $cita, inicio: $inicio, texto: $texto) { id numero cita texto }
  }`;

  it('guarda, cambia y borra apuntes', async () => {
    const { pedir } = preparar();
    const { data } = await pedir(CREAR, { numero: 1, cita: 'una fuente', inicio: 16, texto: ' ' });
    expect(data.crearApunte).toEqual({ id: 1, numero: 1, cita: 'una fuente', texto: '' });
    const cambio = await pedir('mutation { cambiarApunte(id: 1, texto: "Ojo") { texto } }');
    expect(cambio.data.cambiarApunte.texto).toBe('Ojo');
    await pedir('mutation { borrarApunte(id: 1) }');
    expect((await pedir('{ apuntes { id } }')).data.apuntes).toEqual([]);
  });

  it.each([
    [{ texto: '  ' }],
    [{ numero: 2866, texto: 'x' }],
    [{ cita: 'suelta', texto: 'x' }],
    [{ texto: 'x'.repeat(10_001) }],
  ])('rechaza un apunte que no se sostiene %#', async (variables) => {
    const { pedir, cuaderno } = preparar();
    expect((await pedir(CREAR, variables)).errors).toHaveLength(1);
    expect(cuaderno.apuntes()).toEqual([]);
  });

  it('un ensayo entero cabe en una petición y se puede retomar', async () => {
    const { pedir } = preparar();
    const cuerpo = 'Párrafo con tildes: canción.\n'.repeat(3000);
    const crear = 'mutation($c: String!) { crearEnsayo(titulo: "Mi ensayo", cuerpo: $c) { id } }';
    expect((await pedir(crear, { c: cuerpo })).data.crearEnsayo.id).toBe(1);
    expect((await pedir('{ ensayo(id: 1) { titulo cuerpo } }')).data.ensayo.cuerpo).toBe(cuerpo);
    const ausente = 'mutation { cambiarEnsayo(id: 9, titulo: "x", cuerpo: "x") { id } }';
    expect((await pedir(ausente)).errors[0].message).toContain('Ya no existe');
  });

  it('no anota el historial si la persona lo desactivó', async () => {
    const { pedir, ajustes, cuaderno } = preparar();
    const recordar = 'mutation { recordar(tipo: "consulta", texto: "jardín") { id } }';
    ajustes.cambiar({ guardarHistorial: false });
    expect((await pedir(recordar)).data.recordar).toBeNull();
    ajustes.cambiar({ guardarHistorial: true });
    await pedir(recordar);
    expect(cuaderno.historial({}, 5)).toHaveLength(1);
  });

  it('no existe fuera del modo local ni responde a otras webs', async () => {
    expect((await preparar({ modoLocal: false }).pedir('{ apuntes { id } }')).estado).toBe(404);
    const ajena = { 'Sec-Fetch-Site': 'cross-site' };
    expect((await preparar().pedir('{ apuntes { id } }', {}, ajena)).estado).toBe(403);
  });
});

describe('memoria', () => {
  const nota = (texto: string) => ({ numero: null, cita: null, inicio: null, texto });
  const textos = (m: Material[]) => m.map((x) => x.texto);

  it('relaciona por significado y olvida lo borrado', async () => {
    const { cuaderno, memoria } = preparar();
    const una = cuaderno.crearApunte(nota('La canción del coro.'));
    cuaderno.crearApunte(nota('El riego de la huerta.'));
    await memoria.actualizar();
    const buscar = () => memoria.parecidos({ texto: 'melodía' }, ['apunte'], 5);
    expect(textos(await buscar())).toEqual(['La canción del coro.']);
    vectorizados = [];
    cuaderno.borrarApunte(una.id);
    await memoria.actualizar();
    expect(textos(await buscar())).toEqual([]);
    expect(vectorizados.filter((t) => t.startsWith('title'))).toEqual([]);
  });

  it('sin Ollama busca por palabras y lo pendiente se recupera después', async () => {
    const { cuaderno, memoria } = preparar();
    caido = true;
    cuaderno.crearEnsayo('La huerta', 'El riego de la huerta.\nOtra cosa.');
    await memoria.actualizar();
    const [ensayo] = await memoria.parecidos({ texto: 'riego' }, ['ensayo'], 5);
    expect(ensayo).toMatchObject({ clase: 'ensayo', id: '1', titulo: 'La huerta' });
    caido = false;
    await memoria.actualizar();
    expect(vectorizados).toHaveLength(1);
  });

  it('de una pregunta anterior solo se recuerda la pregunta, no la respuesta de la IA', () => {
    const { cuaderno } = preparar();
    cuaderno.recordar('pregunta', '¿Y la canción?', [{ tipo: 'texto', texto: 'Inventado.' }]);
    cuaderno.recordar('consulta', 'jardín');
    expect(textos(materialesDe(cuaderno))).toEqual(['¿Y la canción?']);
  });
});

describe('imágenes de los apuntes', () => {
  // La firma de cada formato basta: el servidor no las dibuja.
  const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
  const PONER = `mutation ($apunteId: Int!, $datos: String!, $ancho: Int = 40, $alto: Int = 30, $descripcion: String = "") {
    ponerImagen(apunteId: $apunteId, datos: $datos, ancho: $ancho, alto: $alto, descripcion: $descripcion) { id ancho alto descripcion }
  }`;
  const VER = '{ apuntes { texto imagenes { id descripcion } } }';
  const ver = (app: ReturnType<typeof preparar>['app'], id: number, cabeceras = {}) =>
    app.request(`http://127.0.0.1:4310/cuaderno/imagenes/${id}`, { headers: cabeceras });
  const conNota = async () => {
    const todo = preparar();
    const { data } = await todo.pedir('mutation { crearApunte(texto: "Vitral") { id } }');
    return { ...todo, apunteId: data.crearApunte.id as number };
  };

  it('se guardan con su apunte, se ven y se borran con él', async () => {
    const { app, pedir, apunteId, base } = await conNota();
    const { data } = await pedir(PONER, {
      apunteId,
      datos: PNG.toString('base64'),
      descripcion: ' Vitral azul ',
    });
    expect(data.ponerImagen).toEqual({ id: 1, ancho: 40, alto: 30, descripcion: 'Vitral azul' });
    expect((await pedir(VER)).data.apuntes).toEqual([
      { texto: 'Vitral', imagenes: [{ id: 1, descripcion: 'Vitral azul' }] },
    ]);

    const vista = await ver(app, 1);
    expect(vista.headers.get('Content-Type')).toBe('image/png');
    expect(vista.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(Buffer.from(await vista.arrayBuffer())).toEqual(PNG);
    expect((await ver(app, 1, { 'Sec-Fetch-Site': 'cross-site' })).status).toBe(403);

    // Cambiar el texto no toca la imagen; borrar el apunte se la lleva.
    const cambio = `mutation { cambiarApunte(id: ${apunteId}, texto: "Otro") { imagenes { id } } }`;
    expect((await pedir(cambio)).data.cambiarApunte.imagenes).toEqual([{ id: 1 }]);
    await pedir(`mutation { borrarApunte(id: ${apunteId}) }`);
    expect((await ver(app, 1)).status).toBe(404);
    expect(base.prepare('SELECT count(*) AS n FROM imagen').get()).toEqual({ n: 0 });
  });

  it('se quita una sin tocar las demás', async () => {
    const { app, pedir, apunteId } = await conNota();
    const datos = PNG.toString('base64');
    for (let i = 0; i < 2; i++) await pedir(PONER, { apunteId, datos });
    await pedir('mutation { borrarImagen(id: 1) }');
    expect((await pedir(VER)).data.apuntes[0].imagenes).toEqual([{ id: 2, descripcion: '' }]);
    expect((await ver(app, 1)).status).toBe(404);
  });

  it('solo admite imágenes de verdad, de un tamaño razonable y pocas por apunte', async () => {
    const { pedir, apunteId } = await conNota();
    const intentar = async (datos: Buffer, mas = {}) =>
      (await pedir(PONER, { apunteId, datos: datos.toString('base64'), ...mas })).errors?.[0]
        .message;
    expect(await intentar(Buffer.from('<svg onload="alert(1)"/>'))).toMatch(/no es una imagen/);
    expect(await intentar(Buffer.concat([PNG, Buffer.alloc(1_500_000)]))).toMatch(/grande/);
    expect(await intentar(PNG, { ancho: 0 })).toMatch(/tamaño/);
    expect(await intentar(PNG, { apunteId: 99 })).toMatch(/Ya no existe/);
    for (let i = 0; i < 6; i++) expect(await intentar(PNG)).toBeUndefined();
    expect(await intentar(PNG)).toMatch(/hasta 6 imágenes/);
  });
});
