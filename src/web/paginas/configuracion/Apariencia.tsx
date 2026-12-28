import { elegirTema, PREFERENCIAS, type Preferencia, useTema } from '../../tema.ts';
import { useEleccion } from './eleccion.ts';
import { Letra } from './Letra.tsx';

const NOMBRES: Record<Preferencia, [nombre: string, explica: string]> = {
  sistema: ['Como el sistema', 'Cambia con tu equipo, también si alterna de día y de noche.'],
  claro: ['Claro', 'Fondo blanco y texto oscuro.'],
  oscuro: [
    'Oscuro',
    'Fondo oscuro y texto claro, más cómodo con poca luz. Es el que viene puesto.',
  ],
};

/** Solo el aspecto. Se guarda en este navegador, sin pasar por el servidor. */
export function Apariencia() {
  const [actual, elegir] = useEleccion(useTema(), async (p) => {
    elegirTema(p);
    return {};
  });
  return (
    <div>
      <section aria-labelledby="titulo">
        <h2 id="titulo">Tema</h2>
        <div className="temas-vista" role="radiogroup" aria-labelledby="titulo">
          {PREFERENCIAS.map((p) => (
            <label key={p}>
              <span className="muestra" data-vista={p} aria-hidden="true">
                <i />
                <i />
              </span>
              <span className="fila-tema">
                <input
                  type="radio"
                  name="tema"
                  aria-labelledby={`tema-${p}`}
                  aria-describedby={`explica-${p}`}
                  checked={actual === p}
                  onChange={() => elegir(p)}
                />
                <strong id={`tema-${p}`}>{NOMBRES[p][0]}</strong>
              </span>
              <small id={`explica-${p}`}>{NOMBRES[p][1]}</small>
            </label>
          ))}
        </div>
      </section>
      <Letra />
    </div>
  );
}
