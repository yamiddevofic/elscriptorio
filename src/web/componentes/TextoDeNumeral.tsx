import type { MouseEvent } from 'react';
import { type Marca, trocear, ubicar } from '../../dominio/cuaderno.ts';
import { raiz, sinTildes, terminos } from '../../dominio/palabras.ts';
import type { NumeralVista } from '../consultas.ts';
import type { ApunteVista } from '../consultas-cuaderno.ts';
import { useCuaderno } from '../cuaderno.ts';
import { activo, lugarDeNodo } from '../pasaje.ts';

function Resaltado({ texto, raices }: { texto: string; raices: string[] }) {
  if (raices.length === 0) return texto;
  return texto.split(/([\p{L}\p{N}]+)/u).map((trozo, i) =>
    i % 2 && raices.some((r) => sinTildes(trozo).startsWith(r)) ? (
      // biome-ignore lint/suspicious/noArrayIndexKey: el texto no se reordena.
      <mark key={i}>{trozo}</mark>
    ) : (
      trozo
    ),
  );
}

/** Los apuntes llegan del más nuevo al más viejo; al solaparse manda el último de la lista. */
const marcasDe = (texto: string, numero: number, apuntes: ApunteVista[]): Marca[] =>
  apuntes
    .filter((a) => a.numero === numero && a.cita)
    .reverse()
    .flatMap(({ id, cita, inicio }) => {
      const lugar = cita ? ubicar(texto, cita, inicio ?? 0) : null;
      return cita && lugar !== null ? [{ id, inicio: lugar, fin: lugar + cita.length }] : [];
    });

interface Props {
  numeral: NumeralVista;
  /** Las palabras buscadas, para resaltarlas. */
  consulta?: string;
  /** Muestra solo el comienzo, hasta esta posición. */
  hasta?: number;
}

/** El texto con los subrayados de la persona. Se puede seleccionar para hacer más. */
export function TextoDeNumeral({ numeral, consulta, hasta }: Props) {
  const { apuntes } = useCuaderno();
  const { numero, texto, pagina } = numeral;
  if (texto === null) {
    return (
      <>
        {numeral.fragmento && <p>«{numeral.fragmento}»</p>}
        <p className="nota">
          {numeral.fragmento && 'Fragmento. © Libreria Editrice Vaticana. '}
          <a href={pagina}>Lee el numeral {numero} en vatican.va</a>
        </p>
      </>
    );
  }
  const raices = consulta ? terminos(consulta).map(raiz) : [];
  const marcas = marcasDe(texto, numero, apuntes);

  const abrir = (evento: MouseEvent<HTMLElement>, marca: Marca) => {
    if (!window.getSelection()?.isCollapsed) return;
    const cita = texto.slice(marca.inicio, marca.fin);
    const lugar = lugarDeNodo(evento.currentTarget);
    activo.poner({ numero, cita, inicio: marca.inicio, pagina, apunte: marca.id, lugar });
  };

  let posicion = 0;
  return texto
    .slice(0, hasta)
    .split('\n')
    .map((parrafo) => {
      const inicio = posicion;
      posicion += parrafo.length + 1;
      return (
        <p key={inicio} data-numero={numero} data-inicio={inicio} data-pagina={pagina}>
          {trocear(parrafo, inicio, marcas).map((t) => {
            const contenido = <Resaltado key={t.inicio} texto={t.texto} raices={raices} />;
            const marca = marcas.find((m) => m.id === t.marca);
            if (!marca) return contenido;
            const comentado = apuntes.some(
              (a) => a.id === marca.id && (a.texto || a.imagenes.length > 0),
            );
            return (
              // Un botón no se parte entre renglones; un enlace, sí.
              <a
                key={t.inicio}
                className="subrayado"
                data-comentado={comentado || undefined}
                href={`/catecismo/${numero}`}
                title={comentado ? 'Subrayado con comentario' : 'Subrayado'}
                draggable={false}
                onClick={(e) => {
                  e.preventDefault();
                  abrir(e, marca);
                }}
              >
                {contenido}
              </a>
            );
          })}
        </p>
      );
    });
}

/** Lo que la edición oficial pone antes del numeral sin darle número: lemas, el Credo… */
export function Previo({ texto }: { texto: string }) {
  return (
    <div className="previo">
      {texto.split('\n').map((linea, i) =>
        linea.startsWith('# ') ? (
          // biome-ignore lint/suspicious/noArrayIndexKey: el texto no cambia.
          <p key={i} className="previo-titulo">
            {linea.slice(2)}
          </p>
        ) : (
          // biome-ignore lint/suspicious/noArrayIndexKey: ídem.
          <p key={i}>{linea}</p>
        ),
      )}
    </div>
  );
}
