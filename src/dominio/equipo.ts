/** Lo que en el equipo puede frenar a un modelo local, y que ni la aplicación ni la IA arreglan. */
export interface EstadoEquipo {
  /** Bytes que se pueden usar sin recurrir al disco. */
  memoriaLibre: number;
  memoriaTotal: number;
  ahorroDeEnergia: boolean;
  /** Porcentaje, o nulo si no tiene batería o no se sabe. */
  bateria: number | null;
  enchufado: boolean;
  /** Procesos en espera por cada núcleo: por encima de uno, hay cola. */
  carga: number;
}

export interface ModeloEnEquipo {
  nombre: string;
  bytes: number;
  /** Ya está en la memoria: no tiene que caber otra vez. */
  cargado: boolean;
}

/** Además de su tamaño en disco, un modelo reserva sitio para lo que lee. */
const HOLGURA = 1.1;
const BATERIA_BAJA = 25;
const MUY_OCUPADO = 1.5;

const gigas = (bytes: number) =>
  `${(bytes / 1e9).toLocaleString('es-CO', { maximumFractionDigits: 1 })} GB`;

/** Lo que se sabe de Ollama al preguntar. */
export interface EstadoLocal {
  /** «tarda»: está abierto, pero el equipo no le deja contestar a tiempo. */
  ollama: 'abierto' | 'tarda' | 'cerrado';
  /** El modelo elegido, o nulo si no hay ninguno. */
  elegido: string | null;
  /** Los instalados que redactan. */
  modelos: ModeloEnEquipo[];
}

export interface Diagnostico {
  /** Qué pasa y qué hacer, en el orden en que más pesa. Vacío si todo está en condiciones. */
  avisos: string[];
  /** Esperar no lo arregla: se corta enseguida. */
  impide: 'sin-conexion' | 'sin-modelo' | 'sin-memoria' | null;
  /** Compite con otros programas: se espera, y sigue solo cuando se libere. */
  ocupado: boolean;
  /** Por su tamaño no debería caber, aunque hay modelos que no lo cargan todo. */
  justo: boolean;
}

/** Cuando nada en el equipo explica la espera. */
export const DEMORA =
  'No se ve ningún problema en el equipo: el modelo está tardando en leer. Si te pasa a menudo, elige uno más ligero en Configuración.';

const cortar = (impide: Diagnostico['impide'], aviso: string): Diagnostico => ({
  avisos: [aviso],
  impide,
  ocupado: false,
  justo: false,
});

/** Decide si un modelo de este equipo puede responder ya, debe esperar o no va a poder. */
export function diagnosticar(
  estado: EstadoEquipo,
  { ollama, elegido, modelos }: EstadoLocal,
): Diagnostico {
  if (ollama === 'cerrado')
    return cortar('sin-conexion', 'Ollama no está abierto. Ábrelo y vuelve a preguntar.');
  const modelo = modelos.find((m) => m.nombre === elegido);
  if (ollama === 'abierto' && !modelo)
    return cortar(
      'sin-modelo',
      elegido
        ? `${elegido} ya no está instalado. Elige otro en Configuración o descárgalo con «ollama pull ${elegido}».`
        : 'No hay ningún modelo instalado. Descarga uno, por ejemplo con «ollama pull llama3.2:3b».',
    );
  if (modelo && !modelo.cargado && modelo.bytes > estado.memoriaTotal)
    return cortar(
      'sin-memoria',
      `${modelo.nombre} ocupa ${gigas(modelo.bytes)} y este equipo tiene ${gigas(estado.memoriaTotal)} de memoria: no va a caber. Elige uno más ligero en Configuración.`,
    );

  const avisos: string[] = [];
  const ajenos = modelos.filter((m) => m.cargado && m !== modelo);
  const necesita = (modelo?.bytes ?? 0) * HOLGURA;
  const falta = !!modelo && !modelo.cargado && necesita > estado.memoriaLibre;
  // Lo que ocupa otro modelo, Ollama lo recupera en cuanto deja de usarse.
  const recuperable = ajenos.reduce((suma, m) => suma + m.bytes, estado.memoriaLibre);
  const ocupado = ollama === 'tarda' || estado.carga >= MUY_OCUPADO;
  if (ajenos.length > 0)
    avisos.push(
      `Ollama también tiene cargado ${ajenos.map((m) => m.nombre).join(' y ')}, que ocupa memoria y procesador. Cierra el programa que lo usa, o espera unos minutos a que Ollama lo suelte.`,
    );
  if (modelo && falta)
    avisos.push(
      `${modelo.nombre} necesita unos ${gigas(necesita)} de memoria y hay ${gigas(estado.memoriaLibre)} libres: puede tardar muchísimo o no cargar. Cierra programas o elige un modelo más ligero.`,
    );
  if (estado.bateria !== null && !estado.enchufado && estado.bateria <= BATERIA_BAJA)
    avisos.push(
      `Queda un ${estado.bateria} % de batería y no está cargando. Conecta el cargador: un modelo local gasta mucha.`,
    );
  if (estado.ahorroDeEnergia)
    avisos.push(
      'El equipo está en modo de ahorro de energía y la respuesta puede tardar varias veces más. Conéctalo y elige el modo equilibrado o el de rendimiento.',
    );
  if (ocupado)
    avisos.push(
      'El equipo está muy ocupado y la respuesta tardará más. Cierra los programas que no uses o espera a que terminen.',
    );
  return { avisos, impide: null, ocupado, justo: falta && necesita > recuperable };
}

const MINUTO = 60_000;

/** Cuánto se espera la primera palabra antes de darla por perdida. */
export const esperaMaxima = ({ ocupado, justo }: Pick<Diagnostico, 'ocupado' | 'justo'>): number =>
  (justo ? 4 : ocupado ? 15 : 10) * MINUTO;
