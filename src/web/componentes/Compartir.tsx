import { useState } from 'react';
import { cabeEnRedes, comoImagen, comoTexto, descargar, MAX_IMAGEN, redes } from '../compartir.ts';
import { type Compartible, compartiendo } from '../pasaje.ts';
import { Dialogo } from './Dialogo.tsx';

export function Compartir() {
  const contenido = compartiendo.usar();
  return contenido && <Ventana contenido={contenido} />;
}

function Ventana({ contenido }: { contenido: Compartible }) {
  const [aviso, setAviso] = useState('');
  const { titulo, texto, referencia, url } = contenido;

  const copiar = async (que: string, hecho: string) => {
    try {
      await navigator.clipboard.writeText(que);
      setAviso(hecho);
    } catch {
      setAviso('El navegador no dejó copiar. Selecciona el texto y cópialo a mano.');
    }
  };
  const enSistema = () =>
    // Cerrar el menú del sistema sin elegir nada también rechaza la promesa.
    navigator
      .share({ title: titulo, text: comoTexto(contenido), ...(url && { url }) })
      .catch(() => {});
  const imagen = async () => {
    const dibujo = await comoImagen(contenido);
    if (!dibujo) return setAviso('No se pudo crear la imagen.');
    descargar(dibujo, `${titulo.toLowerCase().replaceAll(' ', '-')}.png`);
    setAviso('Imagen descargada.');
  };

  return (
    <Dialogo titulo="Compartir" alCerrar={() => compartiendo.poner(null)}>
      <figure className="cita">
        <blockquote>{texto}</blockquote>
        <figcaption>{referencia}</figcaption>
      </figure>
      <div className="opciones">
        <button type="button" onClick={() => copiar(comoTexto(contenido), 'Texto copiado.')}>
          Copiar texto
        </button>
        {url && (
          <button type="button" onClick={() => copiar(url, 'Enlace copiado.')}>
            Copiar enlace
          </button>
        )}
        {texto.length <= MAX_IMAGEN && (
          <button type="button" onClick={imagen}>
            Descargar imagen
          </button>
        )}
        {'share' in navigator && (
          <button type="button" onClick={enSistema}>
            Más opciones
          </button>
        )}
      </div>
      {cabeEnRedes(contenido) && (
        <p className="redes">
          Enviar por{' '}
          {redes(contenido).map((red) => (
            <a key={red.nombre} href={red.url} target="_blank" rel="noreferrer">
              {red.nombre}
            </a>
          ))}
        </p>
      )}
      <p role="status" className="nota">
        {aviso}
      </p>
      <button type="button" className="enlace" onClick={() => compartiendo.poner(null)}>
        Cerrar
      </button>
    </Dialogo>
  );
}
