import { type ReactNode, useEffect, useId, useState } from 'react';
import type { MaterialVista } from '../consultas.ts';
import { clienteCuaderno, PARECIDOS } from '../consultas-cuaderno.ts';
import { useCuaderno } from '../cuaderno.ts';
import { Materiales } from './Materiales.tsx';

interface Props {
  /** Se relaciona con un texto o con un numeral, no con ambos. */
  texto?: string;
  numero?: number;
  titulo?: ReactNode;
  nivel?: 'h2' | 'h3';
}

/** Lo que la persona ya escribió, reunió o preguntó y se parece a lo que tiene delante. */
export function DeTuCuaderno({
  texto,
  numero,
  titulo = 'Lo que tienes sobre esto',
  nivel: Titulo = 'h3',
}: Props) {
  const { disponible } = useCuaderno();
  const [materiales, setMateriales] = useState<MaterialVista[]>([]);
  const rotulo = useId();

  useEffect(() => {
    if (!disponible) return;
    let vigente = true;
    clienteCuaderno
      .query(
        PARECIDOS,
        { texto, numero, clases: ['apunte', 'ensayo', 'recurso', 'pregunta'] },
        { requestPolicy: 'network-only' },
      )
      .toPromise()
      .then(({ data }) => {
        if (vigente) setMateriales(data?.parecidos ?? []);
      });
    return () => {
      vigente = false;
    };
  }, [disponible, texto, numero]);

  // Lo que ya está a la vista no hace falta relacionarlo.
  const otros = materiales.filter((m) =>
    numero ? !(m.clase === 'apunte' && m.numero === numero) : m.texto !== texto,
  );
  if (otros.length === 0) return null;
  return (
    <section className="de-tu-cuaderno" aria-labelledby={rotulo}>
      <Titulo id={rotulo}>{titulo}</Titulo>
      <Materiales materiales={otros.slice(0, 4)} />
    </section>
  );
}
