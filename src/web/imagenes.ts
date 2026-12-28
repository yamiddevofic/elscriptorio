import { useCallback, useEffect, useRef, useState } from 'react';
import { LADO_IMAGEN, MAX_BYTES_IMAGEN, MAX_IMAGENES } from '../dominio/imagen.ts';
import type { ImagenNueva } from './consultas-cuaderno.ts';

/** Una imagen elegida que todavía no se ha guardado. */
export interface Adjunta extends ImagenNueva {
  clave: string;
  /** Dirección temporal para verla antes de guardar. */
  vista: string;
}

/** De mejor a peor: se baja solo si la imagen no cabe. */
const CALIDADES = [0.86, 0.7, 0.5];

const enBase64 = (blob: Blob) =>
  new Promise<string>((resolver, rechazar) => {
    const lector = new FileReader();
    lector.onload = () => resolver(String(lector.result).split(',')[1] ?? '');
    lector.onerror = () => rechazar(lector.error);
    lector.readAsDataURL(blob);
  });

/**
 * Reduce la imagen en el navegador antes de enviarla. Al volver a dibujarla también se pierden los
 * datos ocultos de la foto, como el lugar donde se tomó.
 */
async function preparar(archivo: Blob): Promise<Adjunta> {
  const original = await createImageBitmap(archivo);
  const escala = Math.min(1, LADO_IMAGEN / Math.max(original.width, original.height));
  const lienzo = document.createElement('canvas');
  lienzo.width = Math.max(1, Math.round(original.width * escala));
  lienzo.height = Math.max(1, Math.round(original.height * escala));
  const pincel = lienzo.getContext('2d');
  if (!pincel) throw new Error('Este navegador no puede preparar imágenes.');
  const codificar = (tipo: string, calidad: number) =>
    new Promise<Blob | null>((listo) => lienzo.toBlob(listo, tipo, calidad));

  pincel.drawImage(original, 0, 0, lienzo.width, lienzo.height);
  for (const calidad of CALIDADES) {
    let blob = await codificar('image/webp', calidad);
    if (blob?.type !== 'image/webp') {
      // Sin WebP queda JPEG, que no tiene transparencia: lo transparente saldría negro.
      pincel.fillStyle = '#fff';
      pincel.fillRect(0, 0, lienzo.width, lienzo.height);
      pincel.drawImage(original, 0, 0, lienzo.width, lienzo.height);
      blob = await codificar('image/jpeg', calidad);
    }
    if (!blob || blob.size > MAX_BYTES_IMAGEN) continue;
    original.close();
    return {
      clave: crypto.randomUUID(),
      vista: URL.createObjectURL(blob),
      datos: await enBase64(blob),
      ancho: lienzo.width,
      alto: lienzo.height,
      descripcion: '',
    };
  }
  throw new Error('La imagen es demasiado grande.');
}

export interface Adjuntas {
  lista: Adjunta[];
  aviso: string | null;
  /** Se están reduciendo: guardar ahora las dejaría fuera. */
  preparando: boolean;
  anadir(archivos: Iterable<File>): Promise<void>;
  describir(clave: string, descripcion: string): void;
  quitar(clave: string): void;
  /** Se queda solo con estas: las demás ya se guardaron. */
  dejar(pendientes: Adjunta[]): void;
}

/** Las imágenes que se están añadiendo a un apunte. `puestas` son las que ya tiene guardadas. */
export function useAdjuntas(puestas = 0): Adjuntas {
  const [lista, setLista] = useState<Adjunta[]>([]);
  const [aviso, setAviso] = useState<string | null>(null);
  const [enCurso, setEnCurso] = useState(0);
  const abiertas = useRef(new Set<string>());
  const soltar = useCallback((vista: string) => {
    URL.revokeObjectURL(vista);
    abiertas.current.delete(vista);
  }, []);
  useEffect(() => () => [...abiertas.current].forEach(soltar), [soltar]);

  return {
    lista,
    aviso,
    preparando: enCurso > 0,
    async anadir(archivos) {
      const elegidos = [...archivos];
      const caben = elegidos.slice(0, Math.max(0, MAX_IMAGENES - puestas - lista.length));
      setEnCurso((n) => n + 1);
      const hechas = await Promise.allSettled(caben.map(preparar));
      setEnCurso((n) => n - 1);
      const nuevas = hechas.flatMap((h) => (h.status === 'fulfilled' ? [h.value] : []));
      for (const { vista } of nuevas) abiertas.current.add(vista);
      setLista((antes) => [...antes, ...nuevas]);
      setAviso(
        nuevas.length < caben.length
          ? 'No se pudo abrir alguna imagen. Prueba con una foto JPG o PNG.'
          : caben.length < elegidos.length
            ? `Cada apunte admite hasta ${MAX_IMAGENES} imágenes.`
            : null,
      );
    },
    describir: (clave, descripcion) =>
      setLista((antes) => antes.map((a) => (a.clave === clave ? { ...a, descripcion } : a))),
    quitar(clave) {
      const fuera = lista.find((a) => a.clave === clave);
      if (fuera) soltar(fuera.vista);
      setLista((antes) => antes.filter((a) => a.clave !== clave));
      setAviso(null);
    },
    dejar(pendientes) {
      for (const adjunta of lista) if (!pendientes.includes(adjunta)) soltar(adjunta.vista);
      setLista(pendientes);
      setAviso(null);
    },
  };
}

/** Las imágenes que hay en el portapapeles, si las hay. */
export const imagenesDe = (datos: DataTransfer): File[] =>
  [...datos.files].filter((f) => f.type.startsWith('image/'));
