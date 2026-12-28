import { type ClipboardEvent, useId, useState } from 'react';
import { type Imagen, MAX_DESCRIPCION, rutaImagen } from '../../dominio/imagen.ts';
import { type Adjuntas, imagenesDe } from '../imagenes.ts';
import { Dialogo } from './Dialogo.tsx';
import { Icono } from './Iconos.tsx';

/** Las imágenes guardadas de un apunte. Al pulsar una, se ve en grande. */
export function Imagenes({ imagenes }: { imagenes: Imagen[] }) {
  const [abierta, setAbierta] = useState<Imagen | null>(null);
  if (imagenes.length === 0) return null;
  return (
    <>
      <ul className="imagenes">
        {imagenes.map((imagen, i) => (
          <li key={imagen.id}>
            <button
              type="button"
              aria-label={`Ampliar: ${imagen.descripcion || `imagen ${i + 1}`}`}
              onClick={() => setAbierta(imagen)}
            >
              <img
                src={rutaImagen(imagen.id)}
                alt=""
                width={imagen.ancho}
                height={imagen.alto}
                loading="lazy"
                decoding="async"
              />
            </button>
          </li>
        ))}
      </ul>
      {abierta && (
        <Dialogo titulo={abierta.descripcion || 'Imagen'} alCerrar={() => setAbierta(null)}>
          <img
            className="imagen-grande"
            src={rutaImagen(abierta.id)}
            // La descripción ya es el título de la ventana: aquí se leería dos veces.
            alt={abierta.descripcion ? '' : 'Sin descripción'}
            width={abierta.ancho}
            height={abierta.alto}
          />
        </Dialogo>
      )}
    </>
  );
}

interface PropsAdjuntar {
  adjuntas: Adjuntas;
  /** Las que ya tenía el apunte y siguen puestas. */
  guardadas?: Imagen[];
  alQuitarGuardada?(id: number): void;
}

/** Elegir imágenes para un apunte, describirlas y quitarlas antes de guardar. */
export function Adjuntar({ adjuntas, guardadas = [], alQuitarGuardada }: PropsAdjuntar) {
  const campo = useId();
  const { lista, aviso } = adjuntas;
  return (
    <div className="adjuntar">
      {guardadas.length + lista.length > 0 && (
        <ul className="adjuntas">
          {guardadas.map((imagen, i) => (
            <li key={imagen.id}>
              <img src={rutaImagen(imagen.id)} alt="" />
              <span>{imagen.descripcion || `Imagen ${i + 1}`}</span>
              <Quitar
                nombre={imagen.descripcion || `imagen ${i + 1}`}
                alQuitar={() => alQuitarGuardada?.(imagen.id)}
              />
            </li>
          ))}
          {lista.map(({ clave, vista, descripcion }, i) => (
            <li key={clave}>
              <img src={vista} alt="" />
              <input
                type="text"
                value={descripcion}
                maxLength={MAX_DESCRIPCION}
                aria-label={`Descripción de la imagen nueva ${i + 1}`}
                placeholder="¿Qué se ve? (opcional)"
                onChange={(e) => adjuntas.describir(clave, e.target.value)}
              />
              <Quitar nombre={`imagen nueva ${i + 1}`} alQuitar={() => adjuntas.quitar(clave)} />
            </li>
          ))}
        </ul>
      )}
      <input
        id={campo}
        className="solo-lector"
        type="file"
        accept="image/*"
        multiple
        onChange={(e) => {
          adjuntas.anadir([...(e.target.files ?? [])]);
          // Así se puede volver a elegir la misma después de quitarla.
          e.target.value = '';
        }}
      />
      <label htmlFor={campo} className="enlace con-icono">
        <Icono nombre="imagen" /> Añadir imágenes
      </label>
      {aviso && <p role="alert">{aviso}</p>}
    </div>
  );
}

const Quitar = ({ nombre, alQuitar }: { nombre: string; alQuitar(): void }) => (
  <button type="button" className="enlace" aria-label={`Quitar ${nombre}`} onClick={alQuitar}>
    Quitar
  </button>
);

/** Pegar una captura o una foto copiada en el texto la añade como imagen. */
export const alPegarImagen = (adjuntas: Adjuntas) => (evento: ClipboardEvent) => {
  const imagenes = imagenesDe(evento.clipboardData);
  if (imagenes.length === 0) return;
  // Al copiar de un documento vienen el texto y su foto: ahí se pega el texto.
  if (evento.clipboardData.getData('text/plain').trim()) return;
  evento.preventDefault();
  adjuntas.anadir(imagenes);
};
