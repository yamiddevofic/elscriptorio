import { useState } from 'react';
import { Link } from 'react-router';
import { adjuntar } from '../../../dominio/adjunto.ts';
import { NOMBRE_AGENTE } from '../../../dominio/agente.ts';
import { Borrar } from '../../componentes/Borrar.tsx';
import { FormularioTermino } from '../../componentes/FormularioTermino.tsx';
import type { TerminoVista } from '../../diccionario.ts';
import { preguntando } from '../../pasaje.ts';

interface Props {
  termino: TerminoVista;
  alGuardar(nombre: string): void;
  alAprobar(): void;
  alBorrar(): void;
}

export function FichaTermino({ termino: t, alGuardar, alAprobar, alBorrar }: Props) {
  const [editando, setEditando] = useState(false);
  if (editando) {
    return (
      <li className="termino">
        <h3>{t.termino}</h3>
        <FormularioTermino
          termino={t}
          alCancelar={() => setEditando(false)}
          alGuardar={(nombre) => {
            setEditando(false);
            alGuardar(nombre);
          }}
        />
      </li>
    );
  }
  const origen = `Diccionario, «${t.termino}»`;
  return (
    <li className="termino">
      <h3>{t.termino}</h3>
      {t.formas.length > 0 && <p className="nota">También: {t.formas.join(', ')}.</p>}
      {t.definicion && (
        <p className="termino-definicion" data-origen={origen}>
          {t.definicion}
        </p>
      )}
      <p className="nota">
        {t.escrita
          ? t.estado === 'borrador'
            ? `Borrador escrito por una IA, sin revisar. ${NOMBRE_AGENTE} todavía no lo usa.`
            : 'Revisado por ti.'
          : t.definicion
            ? 'Frase literal del Catecismo.'
            : 'Lo define el Catecismo.'}{' '}
        {t.numerales.length > 0 && (
          <>
            {t.numerales.length === 1 ? 'Numeral' : 'Numerales'}{' '}
            {t.numerales.map((n, i) => (
              <span key={n}>
                {i > 0 && ', '}
                <Link to={`/catecismo/${n}`} viewTransition>
                  {n}
                </Link>
              </span>
            ))}
            .
          </>
        )}
      </p>
      <div className="acciones">
        {t.estado === 'borrador' && (
          <button
            type="button"
            className="enlace"
            aria-label={`Aprobar: ${t.termino}`}
            onClick={alAprobar}
          >
            Aprobar
          </button>
        )}
        <button
          type="button"
          className="enlace"
          aria-label={`Editar término: ${t.termino}`}
          onClick={() => setEditando(true)}
        >
          Editar
        </button>
        {t.definicion && (
          <button
            type="button"
            className="enlace"
            aria-label={`Preguntar a ${NOMBRE_AGENTE} sobre ${t.termino}`}
            onClick={() => preguntando.poner(adjuntar(origen, t.definicion))}
          >
            Preguntar
          </button>
        )}
        {t.estado === 'revisado' && (
          <Borrar
            texto={t.dePartida ? 'Volver al original' : 'Borrar'}
            confirmar={t.dePartida ? 'Sí, volver' : 'Sí, borrar'}
            etiqueta={`${t.dePartida ? 'Volver al original' : 'Borrar término'}: ${t.termino}`}
            alBorrar={alBorrar}
          />
        )}
      </div>
    </li>
  );
}
