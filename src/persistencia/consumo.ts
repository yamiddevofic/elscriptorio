import type { Consumo, LibroDeConsumo } from '../ia/puerto.ts';
import type { Base } from './base.ts';

export function libroDeConsumo(base: Base): LibroDeConsumo {
  const anotar = base.prepare(`
    INSERT INTO consumo_ia (fecha, modelo, entrada, salida, cache, usd, ms)
    VALUES (?, ?, ?, ?, ?, ?, ?)`);
  const gastado = base.prepare(
    'SELECT coalesce(sum(usd), 0) AS usd FROM consumo_ia WHERE fecha >= ?',
  );
  const usadas = base.prepare(
    'SELECT count(*) AS n FROM consumo_ia WHERE modelo = ? AND fecha >= ?',
  );
  return {
    anotar(c: Consumo) {
      anotar.run(new Date().toISOString(), c.modelo, c.entrada, c.salida, c.cache, c.usd, c.ms);
    },
    gastadoEsteMes() {
      const ahora = new Date();
      const inicio = new Date(Date.UTC(ahora.getUTCFullYear(), ahora.getUTCMonth(), 1));
      return (gastado.get(inicio.toISOString()) as { usd: number }).usd;
    },
    usadasHoy(modelo) {
      const hoy = new Date().toISOString().slice(0, 10);
      return (usadas.get(modelo, hoy) as { n: number }).n;
    },
  };
}
