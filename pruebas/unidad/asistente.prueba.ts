import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DOCUMENTOS } from '../../src/conocimiento/catalogo-fuentes.ts';
import type { Numeral, RepositorioCatecismo } from '../../src/dominio/catecismo.ts';
import type { Material } from '../../src/dominio/cuaderno.ts';
import { temaDelicado } from '../../src/dominio/delicados.ts';
import type { Diagnostico } from '../../src/dominio/equipo.ts';
import { crearAsistente } from '../../src/ia/asistente.ts';
import { INSTRUCCIONES, INSTRUCCIONES_ANTIGUAS } from '../../src/ia/instrucciones.ts';
import { componer, sinPasajes } from '../../src/ia/pasajes.ts';
import { PRECEDENCIA, PRECEDENCIA_ANTIGUA } from '../../src/ia/precedencia.ts';
import {
  type Consumo,
  ErrorModelo,
  type Herramientas,
  type ModeloDeRespuesta,
  type SucesoModelo,
} from '../../src/ia/puerto.ts';
import { FUENTE, NUMERALES, reunir } from '../ayudas.ts';

const catecismo: RepositorioCatecismo = {
  fuente: () => FUENTE,
  total: () => NUMERALES.length,
  numeral: (n) => NUMERALES[n - 1],
  rango: (desde, hasta) => NUMERALES.slice(desde - 1, hasta),
  buscar: (_, limite) => NUMERALES.slice(0, Math.min(2, limite)),
};

type Guion = (h: Herramientas) => Generator<SucesoModelo> | AsyncGenerator<SucesoModelo>;

function preparar(guion: Guion, cambios: Partial<Parameters<typeof crearAsistente>[0]> = {}) {
  const llamadas = vi.fn();
  const modelo: ModeloDeRespuesta = {
    async *responder(pregunta, _historial, herramientas) {
      llamadas(pregunta);
      yield* guion(herramientas);
    },
  };
  const anotados: Consumo[] = [];
  const alFallar = vi.fn();
  const asistente = crearAsistente({
    catecismo,
    buscador: { buscar: async (c, limite) => catecismo.buscar(c, limite) },
    modelo,
    consumo: { anotar: (c) => anotados.push(c), gastadoEsteMes: () => 0, usadasHoy: () => 0 },
    topeMensualUsd: 5,
    preguntasPorHora: 30,
    modoLocal: true,
    alFallar,
    ...cambios,
  });
  const preguntar = () => reunir(asistente.preguntar('¿Qué es?', [], new AbortController().signal));
  return { preguntar, asistente, llamadas, anotados, alFallar };
}

const fin: SucesoModelo = { tipo: 'fin', motivo: 'completa' };

describe('citas', () => {
  it('usa la pregunta anterior para recuperar fuentes en un seguimiento', async () => {
    const buscar = vi.fn(async () => []);
    const { asistente } = preparar(
      function* () {
        yield fin;
      },
      { biblioteca: { buscar } },
    );
    await reunir(
      asistente.preguntar(
        '¿Y por qué?',
        [{ pregunta: '¿Qué significa el incienso?', respuesta: 'Un signo litúrgico.' }],
        new AbortController().signal,
      ),
    );
    expect(buscar).toHaveBeenCalledWith('¿Y por qué? ¿Qué significa el incienso?', 3, '');
  });

  it.each([true, false])(
    'solo entrega textos oficiales al modelo local autorizado (%s)',
    async (local) => {
      const documento = DOCUMENTOS[0];
      if (!documento) throw new Error('Falta el documento de prueba.');
      const buscar = vi.fn(async () => [
        {
          documento,
          fragmento: {
            id: 'a',
            documento: documento.id,
            referencia: 'n. 1',
            texto: 'Texto de prueba.',
          },
        },
      ]);
      const responder = vi.fn(async function* (
        ..._args: Parameters<ModeloDeRespuesta['responder']>
      ): AsyncGenerator<SucesoModelo> {
        yield { tipo: 'texto', texto: 'Explicación [F' };
        yield { tipo: 'texto', texto: '1].' };
        yield fin;
      });
      const { preguntar } = preparar(
        function* () {
          yield fin;
        },
        {
          biblioteca: { buscar },
          fuentesLocales: true,
          sinCosto: () => local,
          modelo: { responder },
        },
      );
      const sucesos = await preguntar();
      expect(sucesos[0]).toMatchObject({ tipo: 'documentos', consultados: local });
      expect(sucesos.at(-1)).toMatchObject({ tipo: 'fin', respaldada: local });
      if (local) expect(responder.mock.calls[0]?.[4] ?? '').toContain('Texto de prueba.');
      else expect(responder.mock.calls[0]?.[4] ?? '').not.toContain('Texto de prueba.');
    },
  );

  it('solo pasan las de numerales consultados en este turno', async () => {
    const { preguntar } = preparar(async function* (h) {
      await h.buscar('jardín');
      yield { tipo: 'texto', texto: 'Hay un jardín' };
      yield { tipo: 'cita', numero: 2 };
      yield { tipo: 'cita', numero: 999 };
      yield fin;
    });
    expect(await preguntar()).toEqual([
      { tipo: 'texto', texto: 'Hay un jardín' },
      { tipo: 'cita', numeral: NUMERALES[1] },
      { tipo: 'fin', motivo: 'completa', respaldada: true },
    ]);
  });

  it('avisa si la respuesta no se apoya en ninguna cita válida', async () => {
    const { preguntar } = preparar(function* () {
      yield { tipo: 'texto', texto: 'Sin apoyo' };
      yield { tipo: 'cita', numero: 1 };
      yield fin;
    });
    expect((await preguntar()).at(-1)).toMatchObject({ tipo: 'fin', respaldada: false });
  });

  it('no cuenta las citas de un borrador descartado', async () => {
    const { preguntar } = preparar(function* (h) {
      h.abrir(1, 1);
      yield { tipo: 'cita', numero: 1 };
      yield { tipo: 'borrador' };
      yield fin;
    });
    expect((await preguntar()).at(-1)).toMatchObject({ respaldada: false });
  });
});

describe('límites', () => {
  const callado: Guion = function* () {
    yield fin;
  };
  it.each([
    ['modo-publico', { modoLocal: false }],
    ['tope-mensual', { topeMensualUsd: 0 }],
    ['limite-por-hora', { preguntasPorHora: 0 }],
  ])('%s: responde con fuentes sin llamar a la IA', async (motivo, cambios) => {
    const { preguntar, llamadas } = preparar(callado, cambios);
    expect(await preguntar()).toEqual([
      { tipo: 'fuentes', motivo, numerales: NUMERALES.slice(0, 2) },
    ]);
    expect(llamadas).not.toHaveBeenCalled();
  });

  it('el límite por hora se libera al pasar la hora', async () => {
    let ahora = 0;
    const { preguntar } = preparar(callado, { preguntasPorHora: 1, reloj: () => ahora });
    expect((await preguntar())[0]?.tipo).toBe('fin');
    expect((await preguntar())[0]?.tipo).toBe('fuentes');
    ahora = 3_600_000;
    expect((await preguntar())[0]?.tipo).toBe('fin');
  });

  it('abre doce numerales como máximo', async () => {
    const rango = vi.fn(() => []);
    const { preguntar } = preparar(
      function* (h) {
        h.abrir(10, 500);
        yield fin;
      },
      { catecismo: { ...catecismo, rango } },
    );
    await preguntar();
    expect(rango).toHaveBeenCalledWith(10, 21);
  });
});

describe('fallos', () => {
  it('si la IA falla a medias, entrega las fuentes y avisa del motivo', async () => {
    const { preguntar, alFallar } = preparar(function* () {
      yield { tipo: 'texto', texto: 'Empie' };
      throw new ErrorModelo('sin-conexion', new Error('red'));
    });
    expect((await preguntar()).at(-1)).toMatchObject({ tipo: 'fuentes', motivo: 'sin-conexion' });
    expect(alFallar).toHaveBeenCalledOnce();
  });

  it('si la IA calla sin terminar, la respuesta queda marcada como cortada', async () => {
    const { preguntar } = preparar(function* () {
      yield { tipo: 'texto', texto: 'A medias' };
    });
    expect((await preguntar()).at(-1)).toEqual({
      tipo: 'fin',
      motivo: 'cortada',
      respaldada: false,
    });
  });

  it('anota el consumo y no lo envía a la persona', async () => {
    const consumo: Consumo = { modelo: 'm', entrada: 1, salida: 2, cache: 0, usd: 0.1, ms: 5 };
    const { preguntar, anotados } = preparar(function* () {
      yield { tipo: 'consumo', consumo };
      yield fin;
    });
    expect((await preguntar()).map((s) => s.tipo)).toEqual(['fin']);
    expect(anotados).toEqual([consumo]);
  });
});

describe('contexto del cuaderno', () => {
  const nota: Material = {
    clase: 'apunte',
    id: '1',
    trozo: 0,
    titulo: 'Catecismo 3',
    texto: '«una canción»\nMe gusta.',
    numero: 3,
  };
  const anterior: Material = {
    clase: 'pregunta',
    id: '7',
    trozo: 0,
    titulo: 'Pregunta',
    texto: '¿Se canta?',
    numero: null,
  };

  it('una nota se puede citar como complemento, pero no respalda la respuesta', async () => {
    let contexto: string | undefined;
    const modelo: ModeloDeRespuesta = {
      async *responder(_pregunta, _historial, _herramientas, _senal, recibido) {
        contexto = recibido;
        yield { tipo: 'texto', texto: 'Como dices en tu nota [N1].' };
        yield fin;
      },
    };
    const { preguntar } = preparar(function* () {}, {
      modelo,
      propio: async () => [anterior, nota],
    });
    const sucesos = await preguntar();
    expect(sucesos[0]).toEqual({
      tipo: 'contexto',
      materiales: [
        { ...anterior, etiqueta: null },
        { ...nota, etiqueta: 'N1' },
      ],
    });
    expect(contexto).toContain('[N1] Apuntó sobre el numeral 3: «una canción» Me gusta.');
    expect(contexto).toContain('no son enseñanza de la Iglesia');
    // Una pregunta anterior no afirma nada: orienta, sin etiqueta con que citarla.
    expect(contexto).toContain('- Antes preguntó: ¿Se canta?');
    expect(sucesos.at(-1)).toMatchObject({ tipo: 'fin', respaldada: false });
  });

  it('sin numerales, responde con lo que la persona aprobó en su diccionario', async () => {
    const termino: Material = {
      clase: 'termino',
      id: 'casulla',
      trozo: 0,
      titulo: 'Casulla',
      texto: 'Vestidura exterior del sacerdote.',
      numero: null,
    };
    const texto = async (materiales: Material[]) => {
      const { preguntar } = preparar(
        function* (h) {
          yield* sinPasajes(h);
        },
        {
          propio: async () => materiales,
        },
      );
      return (await preguntar()).flatMap((s) => (s.tipo === 'texto' ? [s.texto] : [])).join('');
    };
    expect(await texto([termino])).toBe(
      'Casulla, según tu diccionario: Vestidura exterior del sacerdote. [N1]\n\nNo encontré numerales del Catecismo que hablen de esto.',
    );
    expect(await texto([])).toContain('Prueba con otras palabras');
  });

  it('todos los modelos reciben la misma regla: el Catecismo manda', () => {
    const reglas = componer('¿Qué es?', [], NUMERALES)[0]?.content;
    for (const texto of [INSTRUCCIONES, reglas]) {
      expect(texto).toContain(PRECEDENCIA);
      expect(texto).toContain('El Catecismo es la fuente de verdad');
    }
  });
});

describe('instalación pública', () => {
  /** Como en la base pública: se sabe dónde está cada numeral, pero no su texto. */
  const sinTexto = NUMERALES.map((n) => ({ ...n, texto: '' }));
  const reglas = {
    permitir: () => true,
    permitirPropia: () => true,
    leer: async (numerales: Numeral[]) =>
      numerales.map((n) => ({ ...n, texto: NUMERALES[n.numero - 1]?.texto ?? '' })),
  };
  const publica = (guion: Guion, cambios: Partial<Parameters<typeof crearAsistente>[0]> = {}) =>
    preparar(guion, {
      modoLocal: false,
      publico: reglas,
      buscador: { buscar: async (_, limite) => sinTexto.slice(0, limite) },
      ...cambios,
    });

  it('lee el texto al responder y entrega solo una cita breve', async () => {
    let leidos: Numeral[] = [];
    const { preguntar } = publica(async function* (h) {
      leidos = await h.buscar('jardín');
      yield { tipo: 'texto', texto: 'Hay una fuente.' };
      yield { tipo: 'cita', numero: 1 };
      yield fin;
    });
    const sucesos = await preguntar();
    expect(leidos.map((n) => n.texto)).toEqual(NUMERALES.map((n) => n.texto));
    expect(sucesos.find((s) => s.tipo === 'cita')).toMatchObject({
      numeral: { numero: 1, texto: '', fragmento: NUMERALES[0]?.texto },
    });
    expect(sucesos.at(-1)).toMatchObject({ tipo: 'fin', respaldada: true });
  });
  it('no deja abrir tramos ni cita más de cuatro fragmentos', async () => {
    let abiertos: Numeral[] = [];
    const { preguntar } = publica(async function* (h) {
      await h.buscar('jardín');
      abiertos = h.abrir(1, 5);
      for (const numero of [1, 2, 3, 4, 5, 1]) yield { tipo: 'cita', numero };
      yield fin;
    });
    const citas = (await preguntar()).flatMap((s) => (s.tipo === 'cita' ? [s.numeral] : []));
    expect(abiertos).toEqual([]);
    expect(citas.map((n) => Boolean(n.fragmento))).toEqual([true, true, true, true, false, true]);
  });
  it('pide al modelo que explique con sus palabras y recorta la conversación previa', async () => {
    const responder = vi.fn(async function* (): AsyncGenerator<SucesoModelo> {
      yield fin;
    });
    const { asistente } = publica(function* () {}, { modelo: { responder } });
    const vuelta = { pregunta: 'Antes', respuesta: 'a'.repeat(5000) };
    await reunir(
      asistente.preguntar('¿Qué es?', [vuelta, vuelta, vuelta], new AbortController().signal),
    );
    const [, historial, , , contexto] = responder.mock.calls[0] as unknown as [
      string,
      { respuesta: string }[],
      unknown,
      unknown,
      string,
    ];
    expect(historial.map((v) => v.respuesta.length)).toEqual([600, 600]);
    expect(contexto).toContain('tus propias palabras');
  });
  it('si vatican.va no responde, ofrece los numerales con su enlace', async () => {
    const { preguntar, alFallar } = publica(
      async function* (h) {
        await h.buscar('jardín');
        yield fin;
      },
      { publico: { ...reglas, leer: async () => [] } },
    );
    expect(await preguntar()).toMatchObject([{ tipo: 'fuentes', motivo: 'otro' }]);
    expect(alFallar).toHaveBeenCalledWith('sin-conexion', expect.anything());
  });
  it('reparte las preguntas entre visitantes', async () => {
    const permitir = vi.fn((visitante: string) => visitante === 'nueva');
    const { asistente, llamadas } = publica(
      function* () {
        yield fin;
      },
      { publico: { ...reglas, permitir } },
    );
    const senal = new AbortController().signal;
    expect(await reunir(asistente.preguntar('¿Qué?', [], senal, undefined, 'vieja'))).toMatchObject(
      [{ tipo: 'fuentes', motivo: 'limite-por-hora' }],
    );
    expect(llamadas).not.toHaveBeenCalled();
    await reunir(asistente.preguntar('¿Qué?', [], senal, undefined, 'nueva'));
    expect(llamadas).toHaveBeenCalledOnce();
  });
  it('con permiso para el texto completo, cita el numeral entero', async () => {
    const { preguntar } = preparar(
      async function* (h) {
        await h.buscar('jardín');
        yield { tipo: 'cita', numero: 1 };
        yield fin;
      },
      { modoLocal: false, publico: { ...reglas, leer: null } },
    );
    expect((await preguntar()).find((s) => s.tipo === 'cita')).toMatchObject({
      numeral: { texto: NUMERALES[0]?.texto },
    });
  });

  it('con su propia IA no gasta el cupo ni los topes del sitio', async () => {
    const permitir = vi.fn(() => false);
    const { asistente, llamadas, anotados } = publica(
      function* () {
        yield fin;
      },
      { publico: { ...reglas, permitir } },
    );
    const propio: ModeloDeRespuesta = {
      async *responder() {
        yield {
          tipo: 'consumo',
          consumo: { modelo: 'm', entrada: 1, salida: 1, cache: 0, usd: 9, ms: 1 },
        };
        yield { tipo: 'texto', texto: 'Desde mi IA.' };
        yield fin;
      },
    };
    const senal = new AbortController().signal;
    const sucesos = await reunir(asistente.preguntar('¿Qué?', [], senal, undefined, 'v', propio));
    // El filtro de copia reparte el texto en trozos.
    const dicho = sucesos.map((s) => (s.tipo === 'texto' ? s.texto : '')).join('');
    expect(dicho).toBe('Desde mi IA.');
    expect([permitir.mock.calls, llamadas.mock.calls, anotados]).toEqual([[], [], []]);
  });
  it.each([
    ['sin-credencial', 'sin-credencial'],
    ['sin-conexion', 'otro'],
  ] as const)('si su IA falla por %s, dice %s', async (fallo, dicho) => {
    const { asistente } = publica(function* () {});
    const propio: ModeloDeRespuesta = {
      // biome-ignore lint/correctness/useYield: falla antes de escribir.
      async *responder() {
        throw new ErrorModelo(fallo, 'simulado');
      },
    };
    const senal = new AbortController().signal;
    expect(
      await reunir(asistente.preguntar('¿Qué?', [], senal, undefined, 'v', propio)),
    ).toMatchObject([{ tipo: 'fuentes', motivo: dicho }]);
  });
});

describe('con un catecismo antiguo', () => {
  it('avisa al modelo de que no es el Catecismo actual', async () => {
    let antiguo: boolean | undefined;
    const { preguntar } = preparar(
      function* (h) {
        antiguo = h.antiguo;
        yield fin;
      },
      { antiguo: true },
    );
    await preguntar();
    expect(antiguo).toBe(true);
    const mensajes = componer('¿Qué es?', [], NUMERALES, '', true);
    for (const texto of [INSTRUCCIONES_ANTIGUAS, mensajes[0]?.content]) {
      expect(texto).toContain(PRECEDENCIA_ANTIGUA);
      expect(texto).not.toContain(PRECEDENCIA);
      // Lo que protege a quien pregunta no depende del libro.
      expect(texto).toContain('123 en Colombia');
    }
    expect(mensajes.at(-1)?.content).toContain('Pasajes del catecismo de Astete (1787)');
  });
});

describe('sobre un texto seleccionado', () => {
  const senal = () => new AbortController().signal;
  it('el modelo lee el texto, y se busca por su numeral y sus palabras', async () => {
    const buscar = vi.fn(async () => []);
    const vistas = vi.fn();
    const { asistente, llamadas } = preparar(
      function* (h) {
        vistas(h.busqueda);
        yield fin;
      },
      { biblioteca: { buscar } },
    );
    const adjunto = { origen: 'Catecismo, numeral 3', texto: 'se escucha una canción', numero: 3 };
    await reunir(
      asistente.preguntar('Explícamelo', [], senal(), undefined, '', undefined, adjunto),
    );
    expect(llamadas.mock.calls[0]?.[0]).toContain('«se escucha una canción»');
    expect(vistas).toHaveBeenCalledWith('numeral 3 Explícamelo se escucha una canción');
    expect(buscar).toHaveBeenCalledWith('numeral 3 Explícamelo se escucha una canción', 3, '');
  });

  it('sin IA, ofrece el numeral del que sale', async () => {
    const { asistente } = preparar(
      function* () {
        yield fin;
      },
      { topeMensualUsd: 0 },
    );
    const adjunto = { origen: 'Catecismo, numeral 3', texto: 'canción', numero: 3 };
    const [suceso] = await reunir(
      asistente.preguntar('¿Qué es?', [], senal(), undefined, '', undefined, adjunto),
    );
    expect(suceso).toMatchObject({ tipo: 'fuentes', numerales: [{ numero: 3 }] });
  });
});

describe('modelo de este equipo', () => {
  const callado = async function* (): AsyncGenerator<SucesoModelo> {};
  const LIBRE: Diagnostico = { avisos: [], impide: null, ocupado: false, justo: false };

  it('si de entrada no va a poder, corta sin llamar al modelo y entrega las fuentes', async () => {
    const equipo = async (): Promise<Diagnostico> => ({
      ...LIBRE,
      avisos: ['Ollama no está abierto.'],
      impide: 'sin-conexion',
    });
    const { preguntar, llamadas } = preparar(callado, { equipo, sinCosto: () => true });
    expect(await preguntar()).toEqual([
      { tipo: 'equipo', avisos: ['Ollama no está abierto.'], ocupado: false },
      { tipo: 'fuentes', motivo: 'sin-conexion', numerales: NUMERALES.slice(0, 2) },
    ]);
    expect(llamadas).not.toHaveBeenCalled();
  });

  describe('durante la espera', () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });
    afterEach(() => {
      vi.useRealTimers();
    });
    const MINUTO = 60_000;
    /** Un modelo que no escribe hasta pasado un rato, o que se calla si lo detienen. */
    const lento = (ms: number) => {
      const senales: AbortSignal[] = [];
      const modelo: ModeloDeRespuesta = {
        async *responder(_p, _h, _t, senal) {
          senales.push(senal);
          await new Promise<void>((listo) => {
            setTimeout(listo, ms);
            senal.addEventListener('abort', () => listo());
          });
          if (senal.aborted) return;
          yield { tipo: 'texto', texto: 'Sí.' };
          yield fin;
        },
      };
      return { modelo, senales };
    };

    it('si está ocupado espera, lo dice, y sigue solo cuando se libera', async () => {
      const inicio = Date.now();
      const equipo = async (): Promise<Diagnostico> =>
        Date.now() - inicio < MINUTO
          ? { ...LIBRE, avisos: ['Muy ocupado.'], ocupado: true }
          : LIBRE;
      const { modelo } = lento(3 * MINUTO);
      const respuesta = preparar(callado, { equipo, modelo, sinCosto: () => true }).preguntar();
      await vi.advanceTimersByTimeAsync(4 * MINUTO);
      const sucesos = await respuesta;
      expect(sucesos.map((s) => (s.tipo === 'equipo' ? [s.ocupado, s.avisos.length] : s.tipo)))
        // Ocupado, libre y, pasado un rato, la demora del modelo.
        .toEqual([[true, 1], [false, 0], [false, 1], 'texto', 'fin']);
    });

    it('nunca se queda cargando: al límite corta, detiene al modelo y dice la causa', async () => {
      const { modelo, senales } = lento(60 * MINUTO);
      const equipo = async () => ({ ...LIBRE, avisos: ['No cabe.'], justo: true });
      const respuesta = preparar(callado, { equipo, modelo, sinCosto: () => true }).preguntar();
      await vi.advanceTimersByTimeAsync(5 * MINUTO);
      expect((await respuesta).at(-1)).toMatchObject({ tipo: 'fuentes', motivo: 'sin-memoria' });
      expect(senales[0]?.aborted).toBe(true);
    });
  });

  it('avisa de lo que lo frena, y solo si la IA es de este equipo', async () => {
    const equipo = vi.fn(async () => ({ ...LIBRE, avisos: ['Queda poca batería.'] }));
    const guion = function* () {
      yield fin;
    };
    const local = await preparar(guion, { equipo, sinCosto: () => true }).preguntar();
    expect(local[0]).toEqual({ tipo: 'equipo', avisos: ['Queda poca batería.'], ocupado: false });
    const nube = await preparar(guion, { equipo, sinCosto: () => false }).preguntar();
    expect(nube.some((s) => s.tipo === 'equipo')).toBe(false);
  });

  it('si no se pudo mirar el equipo, responde igual', async () => {
    const equipo = async () => {
      throw new Error('sin permiso');
    };
    const sucesos = await preparar(
      function* () {
        yield fin;
      },
      { equipo, sinCosto: () => true },
    ).preguntar();
    expect(sucesos.at(-1)).toMatchObject({ tipo: 'fin' });
  });

  it('si se agota el tiempo sin escribir, dice que fue lenta y entrega las fuentes', async () => {
    const { asistente } = preparar(callado, { sinCosto: () => true });
    const senal = AbortSignal.timeout(0);
    await new Promise((listo) => setTimeout(listo, 5));
    const sucesos = await reunir(asistente.preguntar('¿Qué es?', [], senal));
    expect(sucesos).toEqual([
      { tipo: 'fuentes', motivo: 'lenta', numerales: NUMERALES.slice(0, 2) },
    ]);
  });

  it('para estudiar mejor, recibe la guía de estudio; para una enseñanza, no', async () => {
    const contextos: string[] = [];
    const modelo: ModeloDeRespuesta = {
      async *responder(_p, _h, _t, _s, contexto = '') {
        contextos.push(contexto);
        yield fin;
      },
    };
    const { asistente } = preparar(callado, { modelo });
    const senal = new AbortController().signal;
    await reunir(asistente.preguntar('¿Cómo estudio mejor el catecismo?', [], senal));
    await reunir(asistente.preguntar('¿Qué es la fe?', [], senal));
    expect(contextos[0]).toContain('Guía de estudio');
    expect(contextos[1]).not.toContain('Guía de estudio');
  });
});

describe('lo que no redacta la IA', () => {
  const senal = () => new AbortController().signal;
  const nunca: Guion = function* () {
    yield { tipo: 'texto', texto: 'Redactado por el modelo.' };
    yield fin;
  };
  const textoDe = (sucesos: { tipo: string; texto?: string }[]) =>
    sucesos.map((s) => (s.tipo === 'texto' ? s.texto : '')).join('');
  /** Los numerales del tema del suicidio, con las frases que de verdad se marcan. */
  const tema = temaDelicado('¿Qué dice la Iglesia del suicidio?');
  if (!tema) throw new Error('Falta el tema de prueba.');
  const delLibro: RepositorioCatecismo = {
    ...catecismo,
    rango: (desde, hasta) =>
      Array.from({ length: hasta - desde + 1 }, (_, i) => ({
        ...(NUMERALES[0] as Numeral),
        numero: desde + i,
        texto: tema.frases
          .filter(([numero]) => numero === desde + i)
          .map(([, primeras, ultimas]) => `Antes. ${primeras} y ${ultimas} Después.`)
          .join(' '),
      })),
  };

  it('ante un peligro da el auxilio sin llamar al modelo ni gastar cupo', async () => {
    const { asistente, llamadas } = preparar(nunca, {
      preguntasPorHora: 0,
      modoLocal: false,
    });
    const sucesos = await reunir(asistente.preguntar('Me quiero suicidar', [], senal()));
    expect(textoDe(sucesos)).toContain('123');
    expect(sucesos.at(-1)).toMatchObject({ tipo: 'fin', literal: true });
    expect(llamadas).not.toHaveBeenCalled();
  });

  it('en un tema delicado, el modelo de este equipo cede la palabra al Catecismo', async () => {
    const { asistente, llamadas } = preparar(nunca, { catecismo: delLibro, sinCosto: () => true });
    const sucesos = await reunir(
      asistente.preguntar('¿Qué dice la Iglesia del suicidio?', [], senal()),
    );
    expect(llamadas).not.toHaveBeenCalled();
    const citados = sucesos.flatMap((s) => (s.tipo === 'cita' ? [s.numeral.numero] : []));
    expect(new Set(citados)).toEqual(new Set(tema.frases.map(([numero]) => numero)));
    expect(sucesos.at(-1)).toMatchObject({ tipo: 'fin', respaldada: true, literal: true });
  });

  it('con otro modelo, añade al final lo que se dejó sin citar', async () => {
    const primero = tema.frases[0]?.[0] ?? 0;
    const { asistente } = preparar(
      function* () {
        yield { tipo: 'texto', texto: 'Redactado por el modelo.' };
        yield { tipo: 'cita', numero: primero };
        yield fin;
      },
      { catecismo: delLibro },
    );
    const sucesos = await reunir(
      asistente.preguntar('¿Qué dice la Iglesia del suicidio?', [], senal()),
    );
    expect(textoDe(sucesos)).toContain('Redactado por el modelo.');
    expect(textoDe(sucesos)).toContain('El Catecismo añade:');
    const citados = sucesos.flatMap((s) => (s.tipo === 'cita' ? [s.numeral.numero] : []));
    for (const [numero] of tema.frases) expect(citados).toContain(numero);
  });

  it('una cita literal se copia, la pida quien la pida', async () => {
    const { asistente, llamadas } = preparar(nunca);
    const sucesos = await reunir(
      asistente.preguntar('Cita textualmente qué dice sobre el jardín', [], senal()),
    );
    expect(llamadas).not.toHaveBeenCalled();
    const citada = /«(.+?)»/.exec(textoDe(sucesos))?.[1] ?? 'nada';
    expect(NUMERALES.some((n) => n.texto.includes(citada.replace(/…$/, '')))).toBe(true);
  });

  it('si el libro no habla de eso, el modelo de este equipo no se lo inventa', async () => {
    const orientador = {
      orientar: async () => ({
        destino: 'antonio',
        certeza: 0,
        numeral: null,
        hasta: 0,
        citas: [],
      }),
      loTrata: async () => false,
    } as unknown as NonNullable<Parameters<typeof crearAsistente>[0]['orientador']>;
    const { asistente, llamadas } = preparar(nunca, { orientador, sinCosto: () => true });
    const sucesos = await reunir(asistente.preguntar('¿Cómo cambio una llanta?', [], senal()));
    expect(llamadas).not.toHaveBeenCalled();
    expect(sucesos.some((s) => s.tipo === 'cita')).toBe(false);
    expect(sucesos.at(-1)).toMatchObject({ respaldada: false });
    // En un seguimiento se entiende por lo anterior: ahí sí contesta.
    await reunir(
      asistente.preguntar('¿Y eso?', [{ pregunta: '¿Qué es?', respuesta: 'Algo.' }], senal()),
    );
    expect(llamadas).toHaveBeenCalledOnce();
  });
});
