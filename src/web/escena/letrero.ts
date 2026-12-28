import ruta from '@fontsource/pirata-one/files/pirata-one-latin-400-normal.woff2?url';
import {
  BoxGeometry,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  Shape,
  SphereGeometry,
  type Texture,
  TorusGeometry,
} from 'three';
import { crearResorte } from './fisica.ts';
import { type Lumbre, luzEn, type Pieza, unir } from './horno.ts';
import { lienzo, textura } from './materia.ts';

/** Lo que mide el tablón, y lo que cuelga hasta él. */
export const LETRERO = { ancho: 2.9, alto: 0.7, cuelga: 0.46, delante: 0.2 };
const NOMBRE = 'El Scriptorio';
const LETRA = 'Pirata One';

/** La gótica solo hace falta para el letrero: se baja con la escena, y sin ella vale otra con serifa. */
async function cargarGotica() {
  try {
    const letra = new FontFace(LETRA, `url(${ruta})`);
    document.fonts.add(await letra.load());
  } catch (error) {
    console.warn('No se pudo cargar la letra del letrero.', error);
  }
}

/** Un tablón de roble con el nombre tallado y dorado. */
function tallar(veta: Texture): Texture {
  const [ancho, alto] = [1160, 280];
  const { nodo, pincel } = lienzo(ancho, alto);
  const tabla = veta.image as HTMLCanvasElement;
  // La fibra corre a lo largo del tablón.
  pincel.save();
  pincel.translate(0, alto);
  pincel.rotate(-Math.PI / 2);
  pincel.drawImage(tabla, 8, 0, tabla.width / 4 - 16, tabla.height, 0, 0, alto, ancho);
  pincel.restore();
  const borde = pincel.createLinearGradient(0, 0, 0, alto);
  borde.addColorStop(0, 'rgb(255 226 178 / 26%)');
  borde.addColorStop(0.14, 'rgb(0 0 0 / 0%)');
  borde.addColorStop(0.84, 'rgb(0 0 0 / 0%)');
  borde.addColorStop(1, 'rgb(14 6 0 / 55%)');
  pincel.fillStyle = borde;
  pincel.fillRect(0, 0, ancho, alto);
  for (const [corre, tono] of [
    [2, 'rgb(255 228 184 / 30%)'],
    [0, 'rgb(20 9 2 / 72%)'],
  ] as const) {
    pincel.strokeStyle = tono;
    pincel.lineWidth = 4;
    pincel.strokeRect(24 + corre, 24 + corre, ancho - 48, alto - 48);
  }
  pincel.textAlign = 'center';
  pincel.textBaseline = 'alphabetic';
  pincel.font = `196px "${LETRA}", "Literata Variable", Georgia, serif`;
  const [x, y] = [ancho / 2, alto / 2 + 62];
  // Hundido en la madera: sombra por arriba, canto claro por abajo y oro viejo en el fondo.
  pincel.fillStyle = 'rgb(255 232 190 / 42%)';
  pincel.fillText(NOMBRE, x + 2, y + 4);
  pincel.fillStyle = '#160a03';
  pincel.fillText(NOMBRE, x - 3, y - 4);
  const oro = pincel.createLinearGradient(0, y - 150, 0, y + 30);
  oro.addColorStop(0, '#c98f35');
  oro.addColorStop(0.55, '#f3cf78');
  oro.addColorStop(1, '#d9a549');
  pincel.fillStyle = oro;
  pincel.fillText(NOMBRE, x, y);
  return textura(nodo);
}

/** El letrero de la biblioteca: cuelga de dos cadenas y se mece si algo mueve el aire. */
export async function crearLetrero(veta: Texture) {
  await cargarGotica();
  const { ancho, alto, cuelga } = LETRERO;
  const dibujo = tallar(veta);
  const perfil = new Shape();
  const [x, y, muesca] = [ancho / 2, alto / 2, 0.09];
  perfil.moveTo(-x + muesca, -y);
  perfil.lineTo(x - muesca, -y + 0.01);
  perfil.quadraticCurveTo(x - muesca, -y + muesca, x, -y + muesca);
  perfil.lineTo(x - 0.012, y - muesca);
  perfil.quadraticCurveTo(x - muesca, y - muesca, x - muesca, y);
  perfil.lineTo(-x + muesca, y - 0.008);
  perfil.quadraticCurveTo(-x + muesca, y - muesca, -x, y - muesca);
  perfil.lineTo(-x + 0.01, -y + muesca);
  perfil.quadraticCurveTo(-x + muesca, -y + muesca, -x + muesca, -y);
  const tablon = new ExtrudeGeometry(perfil, {
    depth: 0.09,
    bevelEnabled: false,
    curveSegments: 5,
  });
  const uv = tablon.getAttribute('uv');
  const p = tablon.getAttribute('position');
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / ancho + 0.5, p.getY(i) / alto + 0.5);
  const cara = new MeshBasicMaterial({ map: dibujo });
  const madera = new Mesh(tablon, cara);

  const hierros: Pieza[] = [];
  for (const lado of [-1, 1]) {
    const cx = lado * ancho * 0.36;
    hierros.push(
      [new BoxGeometry(0.16, 0.1, 0.13).translate(cx, y, 0.045), '#3c3733'],
      [new SphereGeometry(0.03, 8, 6).translate(cx - 0.045, y - 0.075, 0.095), '#59524b'],
      [new SphereGeometry(0.03, 8, 6).translate(cx + 0.045, y - 0.075, 0.095), '#59524b'],
    );
    const paso = 0.072;
    for (let i = 0; i * paso < cuelga; i++)
      hierros.push([
        new TorusGeometry(0.032, 0.0095, 5, 9)
          .scale(0.8, 1.5, 1)
          .rotateY(i % 2 ? Math.PI / 2 : 0)
          .translate(cx, y + 0.07 + i * paso, 0.045),
        '#4b4540',
      ]);
    hierros.push([
      new BoxGeometry(0.07, 0.07, 0.16).translate(cx, y + cuelga + 0.07, 0),
      '#3c3733',
    ]);
  }
  const cadenas = unir(hierros);
  const grupo = new Group();
  // Gira por arriba, que es de donde cuelga.
  const colgado = new Group();
  const cuerpo = new Group();
  cuerpo.add(madera, new Mesh(cadenas.forma, new MeshBasicMaterial({ vertexColors: true })));
  cuerpo.position.y = -(y + cuelga);
  colgado.position.y = y + cuelga;
  colgado.add(cuerpo);
  grupo.add(colgado);
  const mece = crearResorte(22, 1.1);
  return {
    grupo,
    empujar: (fuerza: number) => mece.empujar(fuerza),
    hornear(lumbres: readonly Lumbre[] | null) {
      cadenas.hornear(lumbres);
      const [r, g, b] = luzEn([0, 0, 0.1], [0, 0, 1], lumbres);
      // Lo primero que se lee del lugar: las antorchas lo alumbran de lleno.
      const sube = lumbres ? 1.9 : 1.08;
      cara.color.setRGB(r * sube, g * sube * 1.1, b * sube * 1.25);
    },
    mover(dt: number) {
      if (mece.quieto()) return;
      const n = mece.mover(dt);
      colgado.rotation.set(n * 0.05, 0, n * 0.03);
    },
    cerrar: () => dibujo.dispose(),
  };
}
