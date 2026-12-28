import type { MaterialVista } from '../consultas.ts';
import { Materiales } from './Materiales.tsx';

/** Lo propio que acompañó a la pregunta. Con etiqueta, la respuesta puede citarlo. */
export function NotasUsadas({ materiales }: { materiales: MaterialVista[] }) {
  if (!materiales.length) return null;
  return (
    <details className="contexto">
      <summary>
        Tuvo en cuenta{' '}
        {materiales.length === 1
          ? 'algo que guardaste'
          : `${materiales.length} cosas que guardaste`}
      </summary>
      <Materiales materiales={materiales} />
    </details>
  );
}
