/** Cuánta tinta lleva cada casilla de la imagen, tal como se ve: recortada y centrada por CSS. */
export function leerTinta(
  imagen: HTMLImageElement,
  columnas: number,
  filas: number,
  enOscuro: boolean,
) {
  const lienzo = document.createElement('canvas');
  lienzo.width = columnas;
  lienzo.height = filas;
  const pincel = lienzo.getContext('2d', { willReadFrequently: true });
  if (!pincel) return null;
  const { naturalWidth: ancho, naturalHeight: alto } = imagen;
  const escala = Math.max(columnas / ancho, filas / alto);
  const [, vertical = '50%'] = getComputedStyle(imagen).objectPosition.split(' ');
  const x = (columnas - ancho * escala) / 2;
  const y = ((filas - alto * escala) * Number.parseFloat(vertical)) / 100;
  pincel.imageSmoothingQuality = 'high';
  pincel.drawImage(imagen, x, y, ancho * escala, alto * escala);
  const { data } = pincel.getImageData(0, 0, columnas, filas);
  // Se estira el contraste: con letras hay menos tonos que en el papel.
  const luces = Array.from({ length: columnas * filas }, (_, i) => data[i * 4] ?? 0);
  const enOrden = luces.toSorted((a, b) => a - b);
  const negro = enOrden[Math.floor(enOrden.length * 0.06)] ?? 0;
  const blanco = enOrden[Math.floor(enOrden.length * 0.96)] ?? 255;
  return (i: number) => {
    const luz = Math.min(1, Math.max(0, ((luces[i] ?? 0) - negro) / (blanco - negro || 1)));
    // Sobre fondo oscuro las letras son claras: dibujan la luz, no la sombra.
    return (enOscuro ? luz : 1 - luz) ** 1.5;
  };
}
