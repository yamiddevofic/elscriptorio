import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { NOMBRE_AGENTE } from '../../../dominio/agente.ts';
import { MAX_TEXTO } from '../../../dominio/intencion.ts';
import { ESTADOS_INVESTIGACION } from '../../../dominio/investigacion.ts';
import { cliente } from '../../cliente.ts';
import { DESTINO, type DestinoVista } from '../../consultas.ts';
import { clienteCuaderno } from '../../consultas-cuaderno.ts';
import {
  borrarInvestigacion,
  crearInvestigacion,
  INVESTIGACIONES,
  type InvestigacionVista,
  NOMBRES_ESTADO,
} from '../../investigaciones.ts';
import { FichaInvestigacion } from './FichaInvestigacion.tsx';

export function Preguntas() {
  const [destino, setDestino] = useState<DestinoVista | null>(null);
  const [preguntas, setPreguntas] = useState<InvestigacionVista[] | null>(null);
  const [nueva, setNueva] = useState('');
  const [recien, setRecien] = useState<number | null>(null);
  const [fallo, setFallo] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [filtro, setFiltro] = useState('');

  const cargar = useCallback(async () => {
    const { data } = await clienteCuaderno
      .query(INVESTIGACIONES, {}, { requestPolicy: 'network-only' })
      .toPromise();
    setFallo(!data);
    setPreguntas(data?.investigaciones ?? []);
  }, []);
  useEffect(() => {
    void cargar();
  }, [cargar]);
  useEffect(() => {
    let vigente = true;
    cliente
      .query(DESTINO, {}, { requestPolicy: 'network-only' })
      .toPromise()
      .then(({ data }) => {
        if (vigente) setDestino(data?.destino ?? null);
      });
    return () => {
      vigente = false;
    };
  }, []);

  const crear = async (e: FormEvent) => {
    e.preventDefault();
    if (!nueva.trim() || ocupado) return;
    setOcupado(true);
    const creada = await crearInvestigacion(nueva.trim());
    setOcupado(false);
    setFallo(!creada);
    if (!creada) return;
    setPreguntas((anteriores) => [creada, ...(anteriores ?? [])]);
    setRecien(creada.id);
    setNueva('');
    setFiltro('');
  };
  const borrar = async (id: number) => {
    const ok = await borrarInvestigacion(id);
    setFallo(!ok);
    if (ok) setPreguntas((p) => p?.filter((x) => x.id !== id) ?? null);
  };
  const actualizar = (p: InvestigacionVista) =>
    setPreguntas((anteriores) => anteriores?.map((x) => (x.id === p.id ? p : x)) ?? null);

  return (
    <section aria-labelledby="apartado">
      <title>Preguntas de investigación · El Scriptorio</title>
      <h2 id="apartado">Preguntas de investigación</h2>
      <p className="nota">
        Guarda tus dudas, consulta las fuentes y escribe tus propias conclusiones. Puedes pedir
        ayuda a {NOMBRE_AGENTE} cuando lo necesites. Todas se ven también en la Biblioteca.
      </p>
      <form className="investigacion-nueva" onSubmit={crear}>
        <label htmlFor="pregunta-nueva">Nueva pregunta</label>
        <textarea
          id="pregunta-nueva"
          value={nueva}
          maxLength={MAX_TEXTO}
          rows={2}
          placeholder="¿Qué te gustaría investigar?"
          onChange={(e) => setNueva(e.target.value)}
        />
        <button type="submit" disabled={!nueva.trim() || ocupado}>
          Guardar pregunta
        </button>
      </form>
      {fallo && (
        <p role="alert">
          No se pudo completar la operación.{' '}
          <button type="button" className="enlace" onClick={cargar}>
            Recargar
          </button>
        </p>
      )}
      {preguntas && preguntas.length > 0 && (
        <label className="investigacion-filtro">
          Mostrar
          <select value={filtro} onChange={(e) => setFiltro(e.target.value)}>
            <option value="">Todas</option>
            {ESTADOS_INVESTIGACION.map((s) => (
              <option key={s} value={s}>
                {NOMBRES_ESTADO[s]}
              </option>
            ))}
          </select>
        </label>
      )}
      {preguntas?.length === 0 && !fallo && (
        <p className="nota">Todavía no has guardado preguntas.</p>
      )}
      <div className="investigaciones">
        {preguntas
          ?.filter((p) => !filtro || p.estado === filtro)
          .map((p) => (
            <FichaInvestigacion
              key={p.id}
              investigacion={p}
              destino={destino}
              destacar={recien === p.id}
              alGuardar={actualizar}
              alBorrar={() => borrar(p.id)}
            />
          ))}
      </div>
    </section>
  );
}
