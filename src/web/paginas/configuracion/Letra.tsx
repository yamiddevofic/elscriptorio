import {
  AJUSTES_DE_LETRA,
  type AjusteDeLetra,
  elegirLetra,
  letraElegida,
  type ValorDeLetra,
} from '../../letra.ts';
import { useEleccion } from './eleccion.ts';

type Nombres = { [A in AjusteDeLetra]: Record<ValorDeLetra<A>, string> };
const NOMBRES: Nombres = {
  tamano: {
    menor: 'Pequeña',
    normal: 'Normal',
    grande: 'Grande',
    mayor: 'Muy grande',
    maximo: 'Máxima',
  },
  renglon: { normal: 'Normal', amplio: 'Amplio' },
  letra: { serifa: 'Con serifa', palo: 'Sin serifa' },
};

function Ajuste<A extends AjusteDeLetra>({ ajuste, titulo }: { ajuste: A; titulo: string }) {
  const [actual, elegir] = useEleccion<ValorDeLetra<A>>(letraElegida(ajuste), async (v) => {
    elegirLetra(ajuste, v);
    return {};
  });
  const valores: readonly ValorDeLetra<A>[] = AJUSTES_DE_LETRA[ajuste];
  return (
    <fieldset className="tramos">
      <legend>{titulo}</legend>
      <div>
        {valores.map((v) => (
          <label key={v}>
            <input type="radio" name={ajuste} checked={actual === v} onChange={() => elegir(v)} />
            {NOMBRES[ajuste][v]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** El tamaño vale para toda la aplicación; el renglón y la letra, para los textos que se leen. */
export function Letra() {
  return (
    <section aria-labelledby="titulo-letra">
      <h2 id="titulo-letra">Lectura</h2>
      <p className="muestra-letra">
        Así se verán los textos: el Catecismo, los documentos y tus notas. Cámbialos hasta que
        puedas leer un buen rato sin cansarte.
      </p>
      <Ajuste ajuste="tamano" titulo="Tamaño de la letra" />
      <Ajuste ajuste="renglon" titulo="Espacio entre renglones" />
      <Ajuste ajuste="letra" titulo="Letra de los textos" />
    </section>
  );
}
