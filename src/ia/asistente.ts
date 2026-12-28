import type { ReferenciaOficial } from '../conocimiento/fuentes-locales.ts';
import {
  comoFuentes,
  type HallazgoOficial,
  type IndiceBiblioteca,
  referenciasDe,
} from '../conocimiento/indice-biblioteca.ts';
import type { Orientador } from '../conocimiento/orientador.ts';
import { type Adjunto, busquedaDeAdjunto, conAdjunto } from '../dominio/adjunto.ts';
import type { Numeral, RepositorioCatecismo } from '../dominio/catecismo.ts';
import { textoCompleto } from '../dominio/cita.ts';
import { temaDeSeccion } from '../dominio/contexto-pagina.ts';
import type { Material } from '../dominio/cuaderno.ts';
import {
  breve,
  type Cita,
  citaPedida,
  citasDe,
  estaEnPeligro,
  temaDelicado,
} from '../dominio/delicados.ts';
import { DEMORA, type Diagnostico, esperaMaxima } from '../dominio/equipo.ts';
import { esDeEstudio, GUIA_DE_ESTUDIO } from '../dominio/estudiar.ts';
import { fragmentoDe } from '../dominio/fragmento.ts';
import { consultaDe, numeralesNombrados } from '../dominio/intencion.ts';
import { etiquetarNotas, type MaterialCitable } from '../dominio/notas.ts';
import { comoContexto } from './contexto.ts';
import { sinCopiar } from './copia.ts';
import { conFidelidad } from './fidelidad.ts';
import { AUXILIO, conMatices, deCita, delTema } from './literal.ts';
import { sinPasajes } from './pasajes.ts';
import {
  ErrorModelo,
  type FalloModelo,
  type LibroDeConsumo,
  type ModeloDeRespuesta,
  type SucesoModelo,
  type Vuelta,
} from './puerto.ts';
import { agotada } from './red.ts';
import { sinRepetir } from './repeticion.ts';
import { vigilar } from './vigilar.ts';

export type MotivoSinIa = FalloModelo | 'tope-mensual' | 'limite-por-hora' | 'modo-publico';

export type SucesoRespuesta =
  | { tipo: 'consulta'; texto: string }
  /** Lo que se tomó del cuaderno: la persona debe poder ver qué influyó en la respuesta. */
  | { tipo: 'contexto'; materiales: MaterialCitable[] }
  | { tipo: 'documentos'; documentos: ReferenciaOficial[]; consultados: boolean }
  | { tipo: 'leyendo'; cuantos: number }
  /** Lo que en el equipo puede frenar a un modelo local: memoria, batería, ahorro de energía. */
  | { tipo: 'equipo'; avisos: string[]; ocupado: boolean }
  | { tipo: 'texto'; texto: string }
  | { tipo: 'cita'; numeral: Numeral }
  | { tipo: 'borrador' }
  /** Modo solo fuentes: no hay redacción de IA, sino los numerales más cercanos. */
  | { tipo: 'fuentes'; motivo: MotivoSinIa; numerales: Numeral[] }
  | {
      tipo: 'fin';
      respaldada: boolean;
      motivo: 'completa' | 'cortada' | 'rechazada';
      /** No la redactó una IA: son frases copiadas de la fuente. */
      literal?: boolean;
    };

type AvisoDeEquipo = Extract<SucesoRespuesta, { tipo: 'equipo' }>;

export interface Asistente {
  preguntar(
    pregunta: string,
    historial: Vuelta[],
    senal: AbortSignal,
    seccion?: string,
    /** Huella de quien pregunta en la instalación pública, para repartir el cupo. */
    visitante?: string,
    /** La IA que trae quien visita: responde en lugar de la del sitio y no gasta su cupo. */
    modeloPropio?: ModeloDeRespuesta,
    /** El fragmento o la nota de la que trata la pregunta. */
    adjunto?: Adjunto | null,
  ): AsyncIterable<SucesoRespuesta>;
}

/** Lo que cambia cuando pregunta cualquiera desde internet (ADR-012). */
export interface ReglasPublicas {
  /** Si este visitante todavía puede preguntar. Contar y tomar son la misma operación. */
  permitir(visitante: string): boolean;
  /** Lo mismo cuando trae su propia IA: solo cuida el servidor y las lecturas de vatican.va. */
  permitirPropia(visitante: string): boolean;
  /**
   * Lee el texto en su edición oficial, solo mientras se responde, y limita lo que se cita. Nulo
   * cuando los derechos de la fuente permiten mostrarla entera.
   */
  leer: ((numerales: Numeral[]) => Promise<Numeral[]>) | null;
}

interface Dependencias {
  catecismo: Pick<RepositorioCatecismo, 'rango'>;
  buscador: { buscar(consulta: string, limite: number): Promise<Numeral[]> };
  /** Encuentra el texto exacto cuando piden una cita y dice si el libro trata el tema. */
  orientador?: Pick<Orientador, 'orientar' | 'loTrata'>;
  modelo: ModeloDeRespuesta;
  consumo: LibroDeConsumo;
  topeMensualUsd: number;
  preguntasPorHora: number;
  /** El texto del Catecismo solo puede salir del equipo en modo local (ADR-006). */
  modoLocal: boolean;
  /** Se responde con un catecismo antiguo de dominio público en vez del actual (ADR-013). */
  antiguo?: boolean;
  /** Sin estas reglas, fuera del modo local no responde ninguna IA. */
  publico?: ReglasPublicas | null;
  /** Un modelo en este equipo no cuesta dinero: no se le aplican los topes. */
  sinCosto?(): boolean;
  /** Si un modelo local puede responder ahora, debe esperar o no va a poder. Nulo si no se sabe. */
  equipo?(): Promise<Diagnostico | null>;
  /** Lo relacionado con la pregunta que la persona permite compartir con la IA. */
  propio?(pregunta: string): Promise<Material[]>;
  /** Documentos oficiales preparados localmente, separados del cuaderno. */
  biblioteca?: Pick<IndiceBiblioteca, 'buscar'>;
  /** Solo se envían textos privados a modelos y embeddings locales. */
  fuentesLocales?: boolean;
  alFallar(motivo: FalloModelo, causa: unknown): void;
  reloj?: () => number;
}

const RESULTADOS = 8;
const MAX_ABIERTOS = 12;
const HORA = 3_600_000;
/** En público cada numeral se lee en vatican.va, así que se eligen menos. */
const RESULTADOS_PUBLICOS = 5;
const MAX_FRAGMENTOS = 4;
const VUELTAS_PUBLICAS = 2;
const MAX_VUELTA_PUBLICA = 600;
/** «sin-conexion» no está: también puede ser vatican.va, y eso no lo arregla la persona. */
const SOLUCIONABLES: FalloModelo[] = ['sin-credencial', 'sin-saldo', 'sin-modelo', 'saturado'];
/** Cada cuánto se vuelve a mirar el equipo mientras el modelo no escribe. */
const REVISION = 15_000;
/** Pasado este rato sin nada que lo explique, se dice que la demora es del modelo. */
const ESPERA_LARGA = 90_000;
/** Lo que lee de la Biblioteca un modelo de este equipo: cada página cuesta segundos. */
const LARGO_DOCUMENTOS = 1300;
const CON_TUS_PALABRAS =
  'Explica con tus propias palabras. No transcribas los numerales: si una cita textual hace falta, que sea una sola frase corta entre comillas.';

/** Los primeros documentos que caben, enteros. El más pertinente va siempre. */
function queCaben(hallazgos: HallazgoOficial[], largo: number): HallazgoOficial[] {
  let usado = 0;
  return hallazgos.filter(({ fragmento }, i) => {
    if (i > 0 && usado + fragmento.texto.length > largo) return false;
    usado += fragmento.texto.length;
    return true;
  });
}

export function crearAsistente(d: Dependencias): Asistente {
  const reloj = d.reloj ?? Date.now;
  let recientes: number[] = [];

  const impedimento = (visitante: string, propia: boolean): MotivoSinIa | undefined => {
    if (!d.modoLocal) {
      if (!d.publico) return 'modo-publico';
      const permitido = propia
        ? d.publico.permitirPropia(visitante)
        : d.publico.permitir(visitante);
      return permitido ? undefined : 'limite-por-hora';
    }
    if (d.sinCosto?.()) return undefined;
    if (d.consumo.gastadoEsteMes() >= d.topeMensualUsd) return 'tope-mensual';
    recientes = recientes.filter((t) => reloj() - t < HORA);
    if (recientes.length >= d.preguntasPorHora) return 'limite-por-hora';
    return undefined;
  };

  return {
    async *preguntar(
      escrita,
      vueltas,
      senal,
      seccion,
      visitante = '',
      modeloPropio = undefined,
      adjunto = null,
    ) {
      const pregunta = conAdjunto(escrita, adjunto);
      const busqueda = adjunto ? busquedaDeAdjunto(escrita, adjunto) : undefined;
      const soloFuentes = async (motivo: MotivoSinIa): Promise<SucesoRespuesta> => ({
        tipo: 'fuentes',
        motivo,
        numerales: await fuentesDe(busqueda ?? escrita),
      });
      const fuentesDe = async (consulta: string) => {
        const pedidos = d.antiguo
          ? []
          : numeralesNombrados(consulta).flatMap((t) => d.catecismo.rango(t.desde, t.hasta));
        return pedidos.length > 0 ? pedidos : d.buscador.buscar(consulta, RESULTADOS);
      };

      // Antes que los cupos y que cualquier modelo: esto no puede fallar ni esperar.
      if (estaEnPeligro(escrita)) {
        yield { tipo: 'texto', texto: AUXILIO };
        yield { tipo: 'fin', motivo: 'completa', respaldada: false, literal: true };
        return;
      }

      const motivo = impedimento(visitante, !!modeloPropio);
      if (motivo) {
        yield await soloFuentes(motivo);
        return;
      }
      recientes.push(reloj());
      const leer = d.modoLocal ? null : (d.publico?.leer ?? null);
      // Lo que llega de internet como conversación previa también gasta cupo.
      const historial = d.modoLocal
        ? vueltas
        : vueltas.slice(-VUELTAS_PUBLICAS).map((v) => ({
            pregunta: v.pregunta,
            respuesta: v.respuesta.slice(0, MAX_VUELTA_PUBLICA),
          }));

      // Una cita solo vale si el numeral se consultó en este mismo turno.
      const consultados = new Map<number, Numeral>();
      const recordar = (numerales: Numeral[]) => {
        for (const n of numerales) consultados.set(n.numero, n);
        return numerales;
      };
      const herramientas = {
        antiguo: d.antiguo ?? false,
        busqueda,
        buscar: async (consulta: string) => {
          if (!leer) return recordar(await d.buscador.buscar(consulta, RESULTADOS));
          const hallados = await d.buscador.buscar(consulta, RESULTADOS_PUBLICOS);
          const leidos = await leer(hallados);
          if (hallados.length > 0 && leidos.length === 0)
            throw new ErrorModelo('sin-conexion', 'vatican.va');
          return recordar(leidos);
        },
        // Abrir un tramo entero es leer el libro: en público eso se hace en su sitio.
        abrir: (desde: number, hasta: number) =>
          leer ? [] : recordar(d.catecismo.rango(desde, Math.min(hasta, desde + MAX_ABIERTOS - 1))),
      };

      const citados = new Set<number>();
      const citable = (numeral: Numeral): Numeral => {
        if (!leer) return numeral;
        citados.add(numeral.numero);
        const { texto, ...lugar } = numeral;
        const cabe = [...citados].indexOf(numeral.numero) < MAX_FRAGMENTOS;
        return { ...lugar, texto: '', ...(cabe && { fragmento: fragmentoDe(texto, pregunta) }) };
      };

      const deEsteEquipo = Boolean(d.modoLocal && d.sinCosto?.());
      const tema = d.antiguo || adjunto ? null : temaDelicado(escrita);
      const matices: Cita[] =
        (tema && citasDe(tema, herramientas.abrir(tema.tramo.desde, tema.tramo.hasta))) ?? [];
      /** Lo que se responde sin que nadie lo redacte, o nulo si le toca al modelo. */
      const sinRedactar = async (): Promise<Iterable<SucesoModelo> | null> => {
        if (tema && matices.length > 0 && deEsteEquipo) return delTema(tema, matices, escrita);
        if (adjunto) return null;
        const asunto = citaPedida(escrita);
        if (asunto) {
          const directo = await d.orientador?.orientar(asunto, true);
          if (directo?.destino === 'texto' && directo.numeral && recordar([directo.numeral]))
            return deCita(directo.citas, directo.numeral);
          const [mejor] = leer ? [] : await herramientas.buscar(asunto);
          if (!mejor) return null;
          return deCita(
            [{ numero: mejor.numero, texto: breve(fragmentoDe(mejor.texto, asunto)) }],
            mejor,
          );
        }
        // Un modelo pequeño contesta igual aunque los textos no hablen de lo que se pregunta.
        const seguimiento = historial.length > 0;
        if (deEsteEquipo && !seguimiento && (await d.orientador?.loTrata(escrita)) === false)
          return sinPasajes({ antiguo: d.antiguo ?? false, definicion: undefined });
        return null;
      };

      let citas = 0;
      let terminado = false;
      let escribio = false;
      const inicio = reloj();
      let avisado = '';
      let diagnostico: Diagnostico | null = null;
      /** Lo que ha cambiado en el equipo desde el último aviso, o nulo si sigue igual. */
      const revisarEquipo = async (): Promise<AvisoDeEquipo | null> => {
        if (!deEsteEquipo || !d.equipo) return null;
        diagnostico = await d.equipo().catch(() => null);
        if (!diagnostico) return null;
        const tarda = !escribio && reloj() - inicio >= ESPERA_LARGA;
        const { avisos: vistos, ocupado } = diagnostico;
        const avisos = vistos.length === 0 && tarda ? [DEMORA] : vistos;
        // Que la batería baje un punto no es una novedad: se anunciaría cada pocos segundos.
        const firma = [ocupado, ...avisos].join().replace(/\d+/g, '');
        if (firma === avisado || (avisos.length === 0 && avisado === '')) return null;
        avisado = firma;
        return { tipo: 'equipo', avisos, ocupado };
      };
      // Al cortar o al terminar, el modelo debe soltar el equipo aunque la persona siga conectada.
      const corte = new AbortController();
      try {
        const literal = await sinRedactar();
        if (literal) {
          for (const s of literal) {
            if (s.tipo === 'texto') yield s;
            else if (s.tipo === 'cita') {
              const numeral = consultados.get(s.numero);
              if (numeral) yield { tipo: 'cita', numeral: citable(numeral) };
              citas += 1;
            }
          }
          yield { tipo: 'fin', motivo: 'completa', respaldada: citas > 0, literal: true };
          return;
        }
        const antes = await revisarEquipo();
        if (antes) yield antes;
        const alEmpezar = diagnostico as Diagnostico | null;
        if (alEmpezar?.impide) throw new ErrorModelo(alEmpezar.impide, 'el equipo');
        // Comparte la consulta y su embedding con la búsqueda del Catecismo en los seguimientos.
        const consulta = busqueda ?? consultaDe(escrita, historial.at(-1)?.pregunta);
        const materiales = etiquetarNotas((await d.propio?.(busqueda ?? escrita)) ?? []);
        if (materiales.length > 0) yield { tipo: 'contexto', materiales };
        const termino = materiales.find((m) => m.clase === 'termino');
        const definicion =
          termino &&
          `${termino.titulo}, según tu diccionario: ${termino.texto} [${termino.etiqueta}]`;
        const tema = temaDeSeccion(seccion);
        const consultarDocumentos = Boolean(d.fuentesLocales && d.sinCosto?.());
        const encontrados = (await d.biblioteca?.buscar(consulta, 3, tema).catch(() => [])) ?? [];
        // Lo que se muestra como consultado es lo que de verdad lee el modelo.
        const hallazgos = consultarDocumentos
          ? queCaben(encontrados, LARGO_DOCUMENTOS)
          : encontrados;
        if (hallazgos.length) {
          yield {
            tipo: 'documentos',
            documentos: referenciasDe(hallazgos),
            consultados: consultarDocumentos,
          };
        }
        const contexto = [
          comoContexto(materiales),
          tema
            ? `La persona está consultando la sección de ${tema}. Usa este contexto solo si ayuda a interpretar su pregunta.`
            : '',
          consultarDocumentos ? comoFuentes(hallazgos) : '',
          esDeEstudio(consulta) ? GUIA_DE_ESTUDIO : '',
          leer ? CON_TUS_PALABRAS : '',
        ]
          .filter(Boolean)
          .join('\n\n');
        const sucesos = (modeloPropio ?? d.modelo).responder(
          pregunta,
          historial,
          { ...herramientas, definicion },
          AbortSignal.any([senal, corte.signal]),
          contexto,
          consultarDocumentos && hallazgos.length > 0,
        );
        let finalTexto = '';
        const permitidos = leer
          ? sinCopiar(sucesos, () => [...consultados.values()].map((n) => n.texto))
          : conMatices(sucesos, matices);
        const comprobados = conFidelidad(permitidos, () => [
          ...[...consultados.values()].map(textoCompleto),
          contexto,
          // Las palabras de quien pregunta también se pueden citar.
          pregunta,
          ...historial.map((v) => v.pregunta),
        ]);
        const vigilados = vigilar(sinRepetir(comprobados, deEsteEquipo), REVISION, async () => {
          if (escribio || !deEsteEquipo) return null;
          const novedad = await revisarEquipo();
          const espera = { ocupado: diagnostico?.ocupado ?? false, justo: !!alEmpezar?.justo };
          if (reloj() - inicio >= esperaMaxima(espera))
            throw new ErrorModelo(espera.justo ? 'sin-memoria' : 'lenta', 'sin primera palabra');
          return novedad;
        });
        for await (const s of vigilados) {
          if (s.tipo === 'consumo') {
            // Lo que gasta una IA ajena lo paga su dueño: no cuenta en los topes del sitio.
            if (!modeloPropio) d.consumo.anotar(s.consumo);
          } else if (s.tipo === 'cita') {
            const numeral = consultados.get(s.numero);
            if (!numeral) continue;
            citas += 1;
            yield { tipo: 'cita', numeral: citable(numeral) };
          } else if (s.tipo === 'texto') {
            escribio ||= s.texto.trim() !== '';
            // Una nota complementa, pero no respalda: solo cuentan los documentos oficiales.
            // Las etiquetas pueden llegar partidas entre fragmentos del flujo.
            const unido = finalTexto + s.texto;
            if (consultarDocumentos && hallazgos.some((_, i) => unido.includes(`[F${i + 1}]`))) {
              citas = Math.max(1, citas);
            }
            finalTexto = unido.slice(-5);
            yield s;
          } else if (s.tipo === 'borrador') {
            citas = 0;
            finalTexto = '';
            yield s;
          } else if (s.tipo === 'fin') {
            terminado = true;
            yield { tipo: 'fin', motivo: s.motivo, respaldada: citas > 0 };
          } else yield s;
        }
        // Al agotarse el tiempo el modelo calla sin más: la persona debe saber que quedó a medias.
        if (!terminado) {
          if (!escribio && agotada(senal)) throw new ErrorModelo('lenta', senal.reason);
          yield { tipo: 'fin', motivo: 'cortada', respaldada: citas > 0 };
        }
      } catch (error) {
        const fallo = error instanceof ErrorModelo ? error.motivo : 'otro';
        d.alFallar(fallo, error);
        // El equipo pudo cambiar durante la espera: al fallar cuenta cómo está ahora.
        const ahora = await revisarEquipo();
        if (ahora) yield ahora;
        // Quien trae su IA puede arreglarla. A los demás solo les sirve saber si conviene insistir.
        const util = modeloPropio ? SOLUCIONABLES.includes(fallo) : fallo === 'saturado';
        yield await soloFuentes(d.modoLocal || util ? fallo : 'otro');
      } finally {
        corte.abort();
      }
    },
  };
}
