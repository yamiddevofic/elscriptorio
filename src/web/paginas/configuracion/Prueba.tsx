import type { PruebaVista } from '../../consultas.ts';

const MOTIVOS: Record<string, string> = {
  'sin-credencial': 'Falta la clave o el proveedor no la acepta.',
  'sin-saldo': 'La clave funciona, pero la cuenta no tiene saldo.',
  'sin-modelo': 'Ese modelo no está disponible.',
  'sin-conexion': 'No se pudo llegar al servicio.',
  'sin-memoria': 'Ese modelo no cabe en la memoria libre. Cierra programas o elige uno más ligero.',
  averiado: 'Ollama está abierto, pero no pudo usar ese modelo.',
  lenta: 'Está conectado, pero tardó demasiado en responder. Prueba otra vez.',
  limite: 'Has hecho muchas pruebas seguidas. Espera un rato.',
  saturado: 'El servicio está saturado. Prueba en un momento.',
};

interface Props {
  prueba: PruebaVista | undefined;
  probando: boolean;
  /** Qué quedó demostrado si salió bien. */
  exito: string;
  espera?: string;
  desactivado?: boolean;
  alProbar(): void;
}

/** Botón de prueba y su resultado, igual para local y nube. */
export function Prueba({ prueba, probando, exito, espera, desactivado, alProbar }: Props) {
  return (
    <div className="prueba">
      <button type="button" onClick={alProbar} disabled={probando || desactivado}>
        {probando ? 'Probando…' : 'Probar conexión'}
      </button>
      <p role="status" data-bien={!probando && prueba ? prueba.bien : undefined}>
        {probando
          ? espera
          : prueba &&
            (prueba.bien
              ? `${exito} Tardó ${(prueba.ms / 1000).toLocaleString('es-CO', { maximumFractionDigits: 1 })} s.`
              : (MOTIVOS[prueba.motivo ?? ''] ?? 'La prueba falló y no sabemos por qué.'))}
      </p>
    </div>
  );
}
