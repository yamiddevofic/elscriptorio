import {
  CanvasTexture,
  Color,
  LinearMipmapLinearFilter,
  MirroredRepeatWrapping,
  RepeatWrapping,
  SRGBColorSpace,
} from 'three';
import { azar } from './azar.ts';

/** Los colores se escriben como se ven; la luz se calcula sobre su valor lineal. */
export const color = (de: string) => new Color(de).convertSRGBToLinear();

export function lienzo(ancho: number, alto: number) {
  const nodo = document.createElement('canvas');
  nodo.width = ancho;
  nodo.height = alto;
  const pincel = nodo.getContext('2d');
  if (!pincel) throw new Error('El navegador no permite dibujar en un lienzo.');
  return { nodo, pincel };
}

export function textura(nodo: HTMLCanvasElement) {
  const t = new CanvasTexture(nodo);
  t.colorSpace = SRGBColorSpace;
  t.minFilter = LinearMipmapLinearFilter;
  t.anisotropy = 8;
  return t;
}

/** Ruido suave con semilla, para que la misma mesa tenga siempre las mismas vetas. */
export function crearRuido(semilla: number) {
  const LADO = 64;
  const dado = azar(semilla);
  const red = Float32Array.from({ length: LADO * LADO }, dado);
  const en = (x: number, y: number) => red[(y & (LADO - 1)) * LADO + (x & (LADO - 1))] ?? 0;
  return (x: number, y: number) => {
    const [x0, y0] = [Math.floor(x), Math.floor(y)];
    const [dx, dy] = [x - x0, y - y0];
    const [sx, sy] = [dx * dx * (3 - 2 * dx), dy * dy * (3 - 2 * dy)];
    const arriba = en(x0, y0) + (en(x0 + 1, y0) - en(x0, y0)) * sx;
    const abajo = en(x0, y0 + 1) + (en(x0 + 1, y0 + 1) - en(x0, y0 + 1)) * sx;
    return arriba + (abajo - arriba) * sy;
  };
}

/** Deja que la página atienda a quien la usa entre un trozo de dibujo y el siguiente. */
export const respiro = () => new Promise<void>((seguir) => setTimeout(seguir));

const TABLAS = 4;

/** Roble viejo en tablas a lo largo de la mesa: vetas, grietas, clavijas y años de tinta y cera. */
export async function madera(detalle: number) {
  const ancho = Math.round(1024 * detalle);
  const alto = Math.round(1536 * detalle);
  const { nodo, pincel } = lienzo(ancho, alto);
  const ruido = crearRuido(7);
  const dado = azar(21);
  const tablas = Array.from({ length: TABLAS }, () => ({
    tono: 0.84 + dado() * 0.24,
    salto: dado() * 50,
    centro: 0.2 + dado() * 0.6,
    calor: dado() * 0.05,
    // Se abren siguiendo la fibra: dónde, desde dónde y cuánto corren.
    grietas: Array.from(
      { length: 3 },
      () => [0.1 + dado() * 0.8, dado(), 0.1 + dado() * 0.3] as const,
    ),
  }));
  const FRANJA = 96;
  for (let y0 = 0; y0 < alto; y0 += FRANJA) {
    const filas = Math.min(FRANJA, alto - y0);
    const imagen = pincel.createImageData(ancho, filas);
    for (let fila = 0; fila < filas; fila++) {
      const v = (y0 + fila) / alto;
      for (let x = 0; x < ancho; x++) {
        const lugar = (x / ancho) * TABLAS;
        const n = Math.floor(lugar);
        const u = lugar - n;
        const tabla = tablas[n];
        if (!tabla) continue;
        const { salto } = tabla;
        // Los anillos del tronco, cortados a lo largo: se abren hacia los lados de la tabla.
        const onda = ruido(u * 2.2 + salto, v * 2.4 + salto) - 0.5;
        const anillos = Math.abs(u - tabla.centro) * 9 + onda * 3.4;
        const veta = 0.5 + 0.5 * Math.sin(anillos * 6.283);
        const poro = ruido(u * 150 + salto, v * 22);
        const fibra = ruido(u * 90 + salto, v * 7) * 0.6 + ruido(u * 210, v * 16) * 0.4;
        // Por el centro, donde se apoyan los brazos, la madera está más gastada.
        const gastada =
          ruido(u * 2 + 9 + salto, v * 4) * 0.7 + ruido(lugar * 0.9, v * 3 + 30) * 0.5;
        const junta =
          Math.min(u, 1 - u) * (ancho / TABLAS) + (ruido(v * 60, n * 7) - 0.5) * 1.6 * detalle;
        let sombra =
          junta < 2.2 * detalle
            ? 0.2
            : junta < 7 * detalle
              ? 0.62 + (0.38 * junta) / (7 * detalle)
              : 1;
        for (const [donde, desde, corre] of tabla.grietas) {
          const t = (v - desde) / corre;
          if (t < 0 || t > 1) continue;
          const lejos = Math.abs(u - donde - (ruido(v * 26 + salto, donde * 40) - 0.5) * 0.035);
          const abierta = 0.0052 * Math.sin(t * Math.PI);
          if (lejos < abierta * 2.4) sombra *= lejos < abierta ? 0.34 : 0.78;
        }
        const luz =
          tabla.tono *
          (0.56 + veta * veta * 0.13 + fibra * 0.2 + gastada * 0.22 - (poro > 0.76 ? 0.1 : 0)) *
          sombra;
        const i = (fila * ancho + x) * 4;
        imagen.data[i] = 176 * luz * (1 + tabla.calor);
        imagen.data[i + 1] = 131 * luz;
        imagen.data[i + 2] = 88 * luz * (1 - tabla.calor);
        imagen.data[i + 3] = 255;
      }
    }
    pincel.putImageData(imagen, 0, y0);
    await respiro();
  }
  pincel.scale(detalle, detalle);
  // Clavijas de madera que sujetan las tablas.
  for (let n = 0; n < TABLAS; n++)
    for (const [u, v] of [
      [0.16, 0.055],
      [0.84, 0.062],
    ] as const) {
      const [x, y] = [(n + u) * (1024 / TABLAS), v * 1536];
      pincel.fillStyle = 'rgb(20 11 4 / 75%)';
      pincel.beginPath();
      pincel.arc(x, y, 8.5, 0, 6.3);
      pincel.fill();
      pincel.fillStyle = '#7d5936';
      pincel.beginPath();
      pincel.arc(x - 0.6, y - 0.8, 6.8, 0, 6.3);
      pincel.fill();
    }
  // Tinta derramada y cera caída.
  for (let i = 0; i < 26; i++) {
    const cera = i % 4 === 3;
    const [x, y, r] = [
      dado() * 1024,
      dado() * 1536,
      cera ? 2 + dado() * 4 : 0.8 + dado() * dado() * 6,
    ];
    pincel.fillStyle = cera ? 'rgb(226 206 164 / 60%)' : 'rgb(18 12 14 / 46%)';
    pincel.beginPath();
    pincel.ellipse(x, y, r, r * (0.7 + dado() * 0.3), dado() * 3, 0, 6.3);
    pincel.fill();
  }
  const t = textura(nodo);
  t.wrapS = RepeatWrapping;
  // En espejo, el final de una tabla casa con el comienzo de la siguiente.
  t.wrapT = MirroredRepeatWrapping;
  return t;
}

/** Medidas de la madera sobre la mesa: cuánto ocupa el dibujo antes de repetirse. */
export const PASO_DE_MADERA = { ancho: 4.4, largo: 7 };

/** Pergamino: nubes de la piel, el punteado del pelo y alguna fibra. Sobre él se escribe. */
export function papel(ancho: number, alto: number, semilla = 3) {
  const { nodo, pincel } = lienzo(ancho, alto);
  const dado = azar(semilla);
  const ruido = crearRuido(semilla + 90);
  // Las nubes se calculan en pequeño y se estiran: son suaves de por sí.
  const nubes = lienzo(48, 68);
  const imagen = nubes.pincel.createImageData(48, 68);
  for (let i = 0; i < 48 * 68; i++) {
    const [x, y] = [i % 48, Math.floor(i / 48)];
    const n = ruido(x * 0.12, y * 0.12) * 0.65 + ruido(x * 0.38 + 7, y * 0.38) * 0.35;
    imagen.data.set([236 + n * 16, 222 + n * 18, 188 + n * 28, 255], i * 4);
  }
  nubes.pincel.putImageData(imagen, 0, 0);
  pincel.imageSmoothingQuality = 'high';
  pincel.drawImage(nubes.nodo, 0, 0, ancho, alto);
  for (let i = 0; i < 1500; i++) {
    const [x, y] = [dado() * ancho, dado() * alto];
    // El pelo se nota por zonas, sobre todo hacia los bordes de la piel.
    if (ruido((x / ancho) * 5, (y / alto) * 7) < 0.52) continue;
    pincel.fillStyle = 'rgb(126 92 52 / 13%)';
    pincel.fillRect(x, y, 1 + dado() * 1.4, 1 + dado());
  }
  for (let i = 0; i < 260; i++) {
    pincel.strokeStyle = dado() > 0.5 ? 'rgb(255 250 236 / 40%)' : 'rgb(140 106 62 / 8%)';
    pincel.lineWidth = 0.6 + dado() * 1.2;
    const [x, y, giro] = [dado() * ancho, dado() * alto, dado() * 6.28];
    const largo = 6 + dado() * 26;
    pincel.beginPath();
    pincel.moveTo(x, y);
    pincel.lineTo(x + Math.cos(giro) * largo, y + Math.sin(giro) * largo);
    pincel.stroke();
  }
  // El tiempo oscurece los bordes.
  for (const [x0, y0, x1, y1] of [
    [0, 0, ancho * 0.06, 0],
    [ancho, 0, ancho * 0.94, 0],
    [0, 0, 0, alto * 0.045],
    [0, alto, 0, alto * 0.955],
  ] as const) {
    const borde = pincel.createLinearGradient(x0, y0, x1, y1);
    borde.addColorStop(0, 'rgb(132 92 44 / 24%)');
    borde.addColorStop(1, 'rgb(132 92 44 / 0%)');
    pincel.fillStyle = borde;
    pincel.fillRect(0, 0, ancho, alto);
  }
  return { nodo, pincel };
}

/** El canto de un bloque de hojas. */
export function cantos() {
  const { nodo, pincel } = lienzo(8, 128);
  const dado = azar(11);
  for (let y = 0; y < 128; y += 2) {
    const tono = 214 + Math.round(dado() * 32);
    pincel.fillStyle = `rgb(${tono} ${tono - 14} ${tono - 42})`;
    pincel.fillRect(0, y, 8, 2);
  }
  const t = textura(nodo);
  t.wrapS = RepeatWrapping;
  return t;
}

/**
 * La luz que entra por una ventana de arco: con parteluz de día. De noche, la de una vela, que solo
 * se apaga hacia los bordes.
 */
export function luzDeVentana() {
  const { nodo, pincel } = lienzo(256, 256);
  pincel.fillStyle = '#3d3d3d';
  pincel.fillRect(0, 0, 256, 256);
  pincel.filter = 'blur(5px)';
  pincel.fillStyle = '#fff';
  for (const x of [38, 134]) {
    pincel.beginPath();
    pincel.moveTo(x, 226);
    pincel.lineTo(x, 92);
    pincel.quadraticCurveTo(x + 4, 44, x + 42, 22);
    pincel.quadraticCurveTo(x + 80, 44, x + 84, 92);
    pincel.lineTo(x + 84, 226);
    pincel.closePath();
    pincel.fill();
  }
  pincel.fillStyle = '#3d3d3d';
  for (const y of [96, 160]) pincel.fillRect(30, y, 200, 6);
  return textura(nodo);
}

export function luzDeVela() {
  const { nodo, pincel } = lienzo(128, 128);
  const foco = pincel.createRadialGradient(64, 64, 4, 64, 64, 64);
  foco.addColorStop(0, '#fff');
  foco.addColorStop(0.55, '#a8a8a8');
  foco.addColorStop(1, '#000');
  pincel.fillStyle = foco;
  pincel.fillRect(0, 0, 128, 128);
  return textura(nodo);
}

/** Una mancha que se deshace hacia fuera: sombras de contacto, motas y el halo de la llama. */
export function mancha(de: string) {
  const lado = 256;
  const centro = lado / 2;
  const { nodo, pincel } = lienzo(lado, lado);
  const foco = pincel.createRadialGradient(centro, centro, 0, centro, centro, centro);
  foco.addColorStop(0, de);
  foco.addColorStop(0.35, `color-mix(in srgb, ${de} 45%, transparent)`);
  foco.addColorStop(1, 'transparent');
  pincel.fillStyle = foco;
  pincel.fillRect(0, 0, lado, lado);
  return textura(nodo);
}

/** Cuero curtido, con el grano de la piel. En claro: el color lo pone cada libro. */
function piel(pincel: CanvasRenderingContext2D, ancho: number, alto: number, semilla: number) {
  const ruido = crearRuido(semilla);
  const imagen = pincel.createImageData(ancho, alto);
  for (let i = 0; i < ancho * alto; i++) {
    const [x, y] = [i % ancho, Math.floor(i / ancho)];
    const grano =
      Math.abs(ruido(x * 0.21, y * 0.21) - 0.5) + Math.abs(ruido(x * 0.47, y * 0.47) - 0.5) * 0.5;
    const roce = ruido(x * 0.013, y * 0.017);
    const luz = 178 + grano * 74 + roce * 58;
    imagen.data.set([luz, luz * 0.985, luz * 0.96, 255], i * 4);
  }
  pincel.putImageData(imagen, 0, 0);
}

export function cuero() {
  const { nodo, pincel } = lienzo(256, 256);
  piel(pincel, 256, 256, 23);
  return textura(nodo);
}

/** Una tapa gofrada en seco: marcos y rombos hundidos en el cuero, como en los libros de coro. */
export function tapaGofrada() {
  const [ancho, alto] = [640, 448];
  const { nodo, pincel } = lienzo(ancho, alto);
  piel(pincel, ancho, alto, 29);
  /** Cada surco lleva su sombra y, al lado, el canto que recoge la luz. */
  const surco = (trazar: () => void, grueso: number) => {
    for (const [corre, tono] of [
      [1.6, 'rgb(255 255 255 / 34%)'],
      [0, 'rgb(20 8 2 / 62%)'],
    ] as const) {
      pincel.save();
      pincel.translate(corre, corre);
      pincel.strokeStyle = tono;
      pincel.lineWidth = grueso;
      pincel.beginPath();
      trazar();
      pincel.stroke();
      pincel.restore();
    }
  };
  for (const [margen, grueso] of [
    [26, 3],
    [36, 1.6],
    [84, 1.6],
    [92, 3],
  ] as const)
    surco(() => pincel.rect(margen, margen, ancho - 2 * margen, alto - 2 * margen), grueso);
  pincel.save();
  pincel.beginPath();
  pincel.rect(94, 94, ancho - 188, alto - 188);
  pincel.clip();
  surco(() => {
    for (let x = -alto; x < ancho + alto; x += 66) {
      pincel.moveTo(x, 94);
      pincel.lineTo(x + alto - 188, alto - 94);
      pincel.moveTo(x, alto - 94);
      pincel.lineTo(x + alto - 188, 94);
    }
  }, 2);
  pincel.restore();
  // Florecillas entre los dos marcos.
  for (let i = 0; i < 40; i++) {
    const enAncho = i < 26;
    const x = enAncho ? 74 + (i % 13) * 41 : i % 2 ? 60 : ancho - 60;
    const y = enAncho ? (i < 13 ? 60 : alto - 60) : 104 + Math.floor((i - 26) / 2) * 41;
    surco(() => {
      for (let p = 0; p < 4; p++) {
        const a = (p * Math.PI) / 2;
        pincel.moveTo(x, y);
        pincel.arc(x + Math.cos(a) * 5, y + Math.sin(a) * 5, 4, 0, 6.3);
      }
    }, 1.3);
  }
  return textura(nodo);
}

/** Una llama: azul en la mecha, casi blanca en el centro y naranja hacia la punta. */
export function llama() {
  const { nodo, pincel } = lienzo(96, 192);
  const gota = (ancho: number, punta: number, pie: number) => {
    pincel.beginPath();
    pincel.moveTo(48, punta);
    pincel.bezierCurveTo(
      48 + ancho * 0.35,
      punta + (pie - punta) * 0.42,
      48 + ancho,
      pie - 44,
      48 + ancho * 0.82,
      pie - 20,
    );
    pincel.quadraticCurveTo(48 + ancho * 0.5, pie, 48, pie);
    pincel.quadraticCurveTo(48 - ancho * 0.5, pie, 48 - ancho * 0.82, pie - 20);
    pincel.bezierCurveTo(
      48 - ancho,
      pie - 44,
      48 - ancho * 0.35,
      punta + (pie - punta) * 0.42,
      48,
      punta,
    );
    pincel.fill();
  };
  const capa = (borroso: number, tono: string, ancho: number, punta: number, pie: number) => {
    pincel.filter = `blur(${borroso}px)`;
    pincel.fillStyle = tono;
    gota(ancho, punta, pie);
  };
  capa(7, 'rgb(255 128 32 / 62%)', 27, 14, 180);
  capa(4, 'rgb(255 176 66 / 92%)', 21, 30, 177);
  capa(3, 'rgb(255 236 178)', 15, 62, 170);
  capa(3, 'rgb(70 96 220 / 55%)', 13, 150, 182);
  return textura(nodo);
}

/** Una pluma de ganso, larga y estrecha, con las barbas abiertas por algún sitio. */
export function pluma() {
  const { nodo, pincel } = lienzo(1024, 192);
  const dado = azar(17);
  const abiertas = crearRuido(17);
  const eje = (t: number) => 96 + Math.sin(t * 2.6) * 10;
  for (const lado of [-1, 1]) {
    // Un lado de la pluma es siempre más ancho que el otro.
    const vuelo = lado === 1 ? 66 : 44;
    for (let i = 0; i < 900; i++) {
      const t = i / 900;
      const ancho = vuelo * Math.min(1, (t * 7) ** 0.7) * (1 - Math.max(0, t - 0.55) * 1.1);
      // Por donde se coge al escribir se le quitan las barbas.
      if (t > 0.76 || (abiertas(t * 34, lado + 3) > 0.93 && t > 0.12)) continue;
      const tono = 232 + Math.round(dado() * 23);
      pincel.strokeStyle = `rgb(${tono} ${tono} ${tono} / 90%)`;
      pincel.lineWidth = 1.7;
      const x = 14 + t * 960;
      const largo = ancho * (0.93 + dado() * 0.09);
      pincel.beginPath();
      pincel.moveTo(x + 44, eje(t));
      pincel.quadraticCurveTo(x + 20, eje(t) + lado * largo * 0.55, x - 18, eje(t) + lado * largo);
      pincel.stroke();
    }
  }
  // El cañón: claro arriba y con algo de sombra debajo.
  for (const [corre, tono, grueso] of [
    [1.6, '#c8c8c8', 5],
    [0, '#ffffff', 3.6],
  ] as const) {
    pincel.strokeStyle = tono;
    pincel.lineWidth = grueso;
    pincel.beginPath();
    for (let i = 0; i <= 60; i++)
      pincel.lineTo(30 + (i / 60) * 988, eje(Math.min(1, i / 54)) + corre);
    pincel.stroke();
  }
  return textura(nodo);
}
