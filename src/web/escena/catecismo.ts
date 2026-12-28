import {
  BackSide,
  BoxGeometry,
  FrontSide,
  Group,
  Mesh,
  MeshStandardMaterial,
  type Texture,
  Vector4,
} from 'three';
import { crearCanto, crearHoja, type Hoja } from './hoja.ts';
import type { Imprenta, Pagina } from './imprenta.ts';
import { cantos, color } from './materia.ts';
import { LIBRO } from './mirada.ts';

/** Lo que tarda una hoja en pasar, en segundos. */
const PASAR = 0.95;
const PASAR_DEPRISA = 0.42;
/** Las que pasan solas al entrar en el libro, y cada cuánto se suelta una. */
const AL_ENTRAR = 5;
const CADA = 0.11;
/** Al soltar una hoja a medio pasar, desde aquí termina de caer al otro lado. */
const MITAD = 0.32;
const ALTURA = 0.055;

/** Una cara impresa. El realce señala el renglón sobre el que está el puntero. */
function cara(lado: typeof FrontSide | typeof BackSide) {
  const material = new MeshStandardMaterial({ roughness: 0.94, side: lado, shadowSide: FrontSide });
  const realce = { value: new Vector4(0, 0, 0, 0) };
  material.onBeforeCompile = (sombreador) => {
    sombreador.uniforms.uRealce = realce;
    sombreador.fragmentShader = sombreador.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec4 uRealce;')
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        float enRenglon = smoothstep(uRealce.x - 0.004, uRealce.x + 0.004, 1.0 - vMapUv.y)
          * (1.0 - smoothstep(uRealce.y - 0.004, uRealce.y + 0.004, 1.0 - vMapUv.y))
          * smoothstep(0.05, 0.08, vMapUv.x) * (1.0 - smoothstep(0.92, 0.95, vMapUv.x));
        diffuseColor.rgb *= mix(vec3(1.0), vec3(1.0, 0.86, 0.56), enRenglon * uRealce.z);`,
      );
  };
  return { material, realce };
}

interface Suelta {
  hoja: Hoja;
  grupo: Group;
  frente: MeshStandardMaterial;
  dorso: MeshStandardMaterial;
  /** El pliego que queda a la vista con la hoja a la derecha. */
  desde: number;
  giro: number;
  /** A qué lado va, o nulo si la lleva la mano. */
  hacia: 0 | 1 | null;
  espera: number;
  dura: number;
  libre: boolean;
}

/** El libro abierto: dos páginas quietas y las hojas que van de una a otra. */
export function crearCatecismo(imprenta: Imprenta, total: number) {
  const grupo = new Group();
  const cuero = new MeshStandardMaterial({ color: color('#5a2318'), roughness: 0.62 });
  const { ancho, largo } = LIBRO;
  for (const lado of [-1, 1]) {
    const tapa = new Mesh(new BoxGeometry(ancho * 1.03, 0.035, largo * 1.05), cuero);
    tapa.position.set(lado * ancho * 0.515, 0.018, 0);
    tapa.castShadow = true;
    tapa.receiveShadow = true;
    grupo.add(tapa);
  }
  const textoDeCanto = cantos();
  const papelDeCanto = new MeshStandardMaterial({ map: textoDeCanto, roughness: 0.95 });
  for (const lado of [-1, 1] as const) {
    const canto = new Mesh(crearCanto(lado, 0.036 - ALTURA), papelDeCanto);
    canto.material.side = 2;
    canto.position.y = ALTURA;
    canto.castShadow = true;
    canto.receiveShadow = true;
    grupo.add(canto);
  }

  const quieta = (giro: 0 | 1) => {
    const hoja = crearHoja();
    hoja.poner(giro, ALTURA);
    const { material, realce } = cara(giro === 0 ? FrontSide : BackSide);
    const malla = new Mesh(giro === 0 ? hoja.frente : hoja.dorso, material);
    malla.receiveShadow = true;
    malla.name = giro === 0 ? 'derecha' : 'izquierda';
    grupo.add(malla);
    return { malla, material, realce };
  };
  const derecha = quieta(0);
  const izquierda = quieta(1);

  const sueltas: Suelta[] = [];
  const nuevaSuelta = (): Suelta => {
    const libre = sueltas.find((s) => s.libre);
    if (libre) return libre;
    const hoja = crearHoja();
    const conjunto = new Group();
    const [frente, dorso] = [cara(FrontSide).material, cara(BackSide).material];
    for (const [forma, material] of [
      [hoja.frente, frente],
      [hoja.dorso, dorso],
    ] as const) {
      const malla = new Mesh(forma, material);
      malla.castShadow = material === frente;
      malla.receiveShadow = true;
      conjunto.add(malla);
    }
    grupo.add(conjunto);
    const suelta: Suelta = {
      hoja,
      grupo: conjunto,
      frente,
      dorso,
      desde: 0,
      giro: 0,
      hacia: null,
      espera: 0,
      dura: PASAR,
      libre: true,
    };
    sueltas.push(suelta);
    return suelta;
  };

  const vestir = (material: MeshStandardMaterial, mapa: Texture) => {
    if (material.map === mapa) return;
    const estrena = !material.map;
    material.map = mapa;
    if (estrena) material.needsUpdate = true;
  };

  let actual = 0;
  /** La única hoja que se puede llevar con la mano o pasar de una en una. */
  let enCurso: Suelta | null = null;
  let entrando = false;

  const asentar = () => {
    vestir(izquierda.material, imprenta.izquierda(actual).textura);
    vestir(derecha.material, imprenta.derecha(actual).textura);
  };
  asentar();

  /** Prepara la hoja que separa el pliego `n` del siguiente. */
  const soltar = (n: number, giro: 0 | 1): Suelta => {
    const s = nuevaSuelta();
    s.libre = false;
    s.desde = n;
    s.giro = giro;
    s.espera = 0;
    s.dura = PASAR;
    s.grupo.visible = true;
    vestir(s.frente, imprenta.derecha(n).textura);
    vestir(s.dorso, imprenta.izquierda(n + 1).textura);
    vestir(izquierda.material, imprenta.izquierda(n).textura);
    vestir(derecha.material, imprenta.derecha(n + 1).textura);
    s.hoja.poner(giro, ALTURA + 0.004);
    return s;
  };

  const puede = (paso: 1 | -1) => !entrando && actual + paso >= 0 && actual + paso < total;

  return {
    grupo,
    paginas: [izquierda.malla, derecha.malla],
    actual: () => actual,
    puede,
    /** Empieza a pasar una hoja. Con la mano espera a que se la suelte. */
    tomar(paso: 1 | -1, conLaMano: boolean): boolean {
      if (enCurso || !puede(paso)) return false;
      enCurso = soltar(paso === 1 ? actual : actual - 1, paso === 1 ? 0 : 1);
      enCurso.hacia = conLaMano ? null : paso === 1 ? 1 : 0;
      return true;
    },
    llevar(giro: number) {
      if (enCurso?.hacia === null) enCurso.giro = Math.min(1, Math.max(0, giro));
    },
    dejar(impulso: number) {
      if (enCurso?.hacia !== null || !enCurso) return;
      const venia = enCurso.giro;
      const pasa = impulso !== 0 ? impulso < 0 : venia > 0.5;
      enCurso.hacia = Math.abs(impulso) < 0.2 && venia < MITAD ? 0 : pasa ? 1 : 0;
    },
    renglonEn(lado: 'izquierda' | 'derecha', y: number) {
      if (lado === 'izquierda' || enCurso) return null;
      const pagina: Pagina = imprenta.derecha(actual);
      return pagina.renglones.find((r) => y >= r.arriba && y <= r.abajo) ?? null;
    },
    realzar(renglon: { arriba: number; abajo: number } | null) {
      const { value } = derecha.realce;
      const antes = value.z;
      if (renglon) value.set(renglon.arriba, renglon.abajo, 1, 0);
      else value.z = 0;
      return antes !== value.z || !!renglon;
    },
    /** Las hojas corren hasta dar con una en blanco, que es por donde se entra. */
    correr() {
      if (enCurso) {
        enCurso.libre = true;
        enCurso.grupo.visible = false;
        enCurso = null;
      }
      entrando = true;
      const [corrida, blanca] = [imprenta.corrida().textura, imprenta.blanca().textura];
      for (let i = 0; i < AL_ENTRAR; i++) {
        const s = nuevaSuelta();
        s.libre = false;
        s.giro = 0;
        s.hacia = 1;
        s.espera = i * CADA;
        s.dura = PASAR_DEPRISA;
        s.grupo.visible = true;
        s.hoja.poner(0, ALTURA + 0.02 - i * 0.003);
        vestir(s.frente, i === 0 ? imprenta.derecha(actual).textura : corrida);
        vestir(s.dorso, corrida);
      }
      vestir(derecha.material, blanca);
    },
    salir() {
      entrando = false;
      for (const s of sueltas) {
        s.libre = true;
        s.grupo.visible = false;
      }
      asentar();
    },
    /** Avanza lo que se esté moviendo. Devuelve si algo se movió. */
    mover(paso: number): boolean {
      let movido = false;
      for (const [i, s] of sueltas.entries()) {
        if (s.libre) continue;
        movido = true;
        s.espera -= paso;
        if (s.espera > 0) continue;
        if (s.hacia !== null) {
          const sentido = s.hacia === 1 ? 1 : -1;
          s.giro = Math.min(1, Math.max(0, s.giro + (sentido * paso) / s.dura));
        }
        s.hoja.poner(s.giro, ALTURA + 0.004 + (entrando ? 0.016 - i * 0.003 : 0));
        if (s.hacia === null || s.giro !== s.hacia) continue;
        if (entrando) continue;
        s.libre = true;
        s.grupo.visible = false;
        if (s === enCurso) {
          enCurso = null;
          actual = s.hacia === 1 ? s.desde + 1 : s.desde;
        }
        asentar();
      }
      return movido;
    },
    cerrar() {
      textoDeCanto.dispose();
    },
  };
}

export type Catecismo = ReturnType<typeof crearCatecismo>;
