import {
  BackSide,
  BoxGeometry,
  type BufferGeometry,
  FrontSide,
  Group,
  Mesh,
  MeshLambertMaterial,
  MeshStandardMaterial,
  type Texture,
  Vector4,
} from 'three';
import { crearResorte, crearVuelo, giroBajoElDedo, type Vuelo } from './fisica.ts';
import { crearCanto, crearHoja, type Hoja } from './hoja.ts';
import type { Imprenta, Pagina } from './imprenta.ts';
import { cantos, color, cuero } from './materia.ts';
import { LIBRO } from './mirada.ts';
import { cantonera, fundir, laton } from './objetos.ts';

/** Las que pasan solas al entrar en el libro, lo que tarda cada una y cada cuánto se suelta otra. */
const PASAR_DEPRISA = 0.42;
const AL_ENTRAR = 5;
const CADA = 0.11;
const ALTURA = 0.055;
/** Cuánto mayor que la página es lo que se puede coger. */
const ALCANCE = 1.08;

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
  hasta: number;
  vuelo: Vuelo;
  /** Al entrar en el libro pasan por su cuenta: cuánto llevan, contando la espera. */
  sola: number;
  libre: boolean;
}

/** El libro abierto: dos páginas quietas y las hojas que van de una a otra. */
export function crearCatecismo(imprenta: Imprenta, total: number) {
  const grupo = new Group();
  const { ancho, largo } = LIBRO;
  const grano = cuero();
  const [tapaAncha, tapaLarga] = [ancho * 1.075, largo * 1.1];
  const caja = (w: number, h: number, l: number, x: number, y: number, z = 0) =>
    new BoxGeometry(w, h, l).translate(x, y, z);
  // Dos tablas forradas de cuero, con los broches que lo cierran abiertos a los lados.
  grupo.add(
    fundir(
      new MeshLambertMaterial({ map: grano, color: color('#8a3524') }),
      [-1, 1].flatMap((lado) => [
        caja(tapaAncha, 0.04, tapaLarga, (lado * tapaAncha) / 2, 0.016),
        ...[-0.5, 0.5].map((z) =>
          caja(0.26, 0.014, 0.13, lado * (tapaAncha + 0.1), 0.02, z * largo * 0.62),
        ),
      ]),
    ),
    fundir(
      laton(),
      [-1, 1].flatMap((lado): BufferGeometry[] => [
        ...[-1, 1].flatMap((fondo) =>
          cantonera(lado * tapaAncha, 0.036, (fondo * tapaLarga) / 2, 0.2, [lado, fondo]),
        ),
        ...[-0.5, 0.5].map((z) =>
          caja(0.07, 0.026, 0.17, lado * (tapaAncha + 0.24), 0.02, z * largo * 0.62),
        ),
      ]),
    ),
  );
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
    hoja.poner({ giro }, ALTURA);
    const { material, realce } = cara(giro === 0 ? FrontSide : BackSide);
    // Lo que se ve al levantar la esquina: la hoja siguiente.
    const otra = crearHoja();
    otra.poner({ giro }, ALTURA - 0.006);
    const debajo = new Mesh(
      giro === 0 ? otra.frente : otra.dorso,
      new MeshLambertMaterial({ color: color('#efe1c0'), side: material.side }),
    );
    debajo.receiveShadow = true;
    debajo.visible = false;
    // Se toca una hoja algo mayor y que nadie ve: la de verdad se aparta de la mano por la esquina.
    const mayor = crearHoja(ALCANCE);
    mayor.poner({ giro }, ALTURA);
    const toque = new Mesh(giro === 0 ? mayor.frente : mayor.dorso, debajo.material);
    toque.name = giro === 0 ? 'derecha' : 'izquierda';
    toque.visible = false;
    grupo.add(debajo, toque);
    const esquina = crearResorte(85, 11);
    const malla = new Mesh(giro === 0 ? hoja.frente : hoja.dorso, material);
    malla.receiveShadow = true;
    grupo.add(malla);
    return {
      toque,
      material,
      realce,
      esquina,
      mover(dt: number) {
        if (esquina.quieto()) return false;
        const n = Math.max(0, esquina.mover(dt));
        debajo.visible = n > 0.01;
        hoja.poner({ giro, esquina: n }, ALTURA);
        return true;
      },
    };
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
      hasta: 0,
      vuelo: crearVuelo(),
      sola: 0,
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
  /** Por dónde se la cogió, desde el lomo: es el punto que tiene que ir bajo el dedo. */
  let cogida = 1;

  const asentar = () => {
    vestir(izquierda.material, imprenta.izquierda(actual).textura);
    vestir(derecha.material, imprenta.derecha(actual).textura);
  };
  asentar();

  /** Prepara la hoja que separa el pliego `n` del siguiente, o de otro más allá si se saltan varios. */
  const separar = (n: number, giro: 0 | 1, siguiente = n + 1): Suelta => {
    const s = nuevaSuelta();
    s.libre = false;
    s.desde = n;
    s.hasta = siguiente;
    s.vuelo.coger(giro);
    s.grupo.visible = true;
    vestir(s.frente, imprenta.derecha(n).textura);
    vestir(s.dorso, imprenta.izquierda(siguiente).textura);
    vestir(izquierda.material, imprenta.izquierda(n).textura);
    vestir(derecha.material, imprenta.derecha(siguiente).textura);
    s.hoja.poner({ giro }, ALTURA + 0.004);
    izquierda.esquina.ir(0);
    derecha.esquina.ir(0);
    return s;
  };

  const puede = (paso: 1 | -1) => !entrando && actual + paso >= 0 && actual + paso < total;

  return {
    grupo,
    paginas: [izquierda.toque, derecha.toque],
    /** Dónde se tocó una página, de 0 a 1 desde su esquina de arriba a la izquierda. */
    enPagina(lado: 'izquierda' | 'derecha', { x, y }: { x: number; y: number }) {
      const desdeElLomo = Math.min(1, (lado === 'derecha' ? x : 1 - x) * ALCANCE);
      return {
        x: lado === 'derecha' ? desdeElLomo : 1 - desdeElLomo,
        y: Math.min(1, Math.max(0, 0.5 - (y - 0.5) * ALCANCE)),
      };
    },
    actual: () => actual,
    puede,
    /**
     * Empieza a pasar una hoja. Con la mano se dice por dónde se la coge, desde el lomo, y espera a
     * que se la suelte.
     */
    tomar(paso: 1 | -1, desde: number | null): boolean {
      if (enCurso || !puede(paso)) return false;
      enCurso = separar(paso === 1 ? actual : actual - 1, paso === 1 ? 0 : 1);
      if (desde === null) enCurso.vuelo.soltar(paso === 1 ? 1 : 0);
      else cogida = Math.min(1, Math.abs(desde));
      return true;
    },
    /** Abre el libro por ese pliego, de un solo golpe de hojas. */
    abrirPor(n: number): boolean {
      if (enCurso || entrando || n === actual || n < 0 || n >= total) return false;
      const adelante = n > actual;
      enCurso = separar(Math.min(n, actual), adelante ? 0 : 1, Math.max(n, actual));
      enCurso.vuelo.soltar(adelante ? 1 : 0);
      return true;
    },
    /** La mano está a esa distancia del lomo, de -1 a 1. */
    llevar(x: number) {
      if (enCurso?.vuelo.enLaMano()) enCurso.vuelo.llevar(giroBajoElDedo(x, cogida));
    },
    /** Suelta en el aire cae por su peso, salvo que lleve impulso. */
    dejar(impulso: number) {
      if (!enCurso?.vuelo.enLaMano()) return;
      const pasa = Math.abs(impulso) > 0.2 ? impulso < 0 : enCurso.vuelo.giro() > 0.5;
      enCurso.vuelo.soltar(pasa ? 1 : 0);
    },
    /** La esquina que se despega al acercar la mano dice que por ahí se pasa la hoja. */
    asomar(lado: 1 | -1 | 0) {
      const si = (de: 1 | -1) => (lado === de && !enCurso && puede(de) ? 1 : 0);
      derecha.esquina.ir(si(1));
      izquierda.esquina.ir(si(-1));
    },
    /** El aire que mueve la hoja: dónde está su borde y a qué velocidad va. */
    aire(): { de: [number, number, number]; velocidad: [number, number, number] } | null {
      if (!enCurso) return null;
      const angulo = Math.PI * enCurso.vuelo.giro();
      const rapidez = enCurso.vuelo.velocidad() * Math.PI * ancho;
      return {
        de: [Math.cos(angulo) * ancho, LIBRO.alto + Math.sin(angulo) * ancho, 0],
        velocidad: [-Math.sin(angulo) * rapidez, Math.cos(angulo) * rapidez, 0],
      };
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
        s.sola = -i * CADA;
        s.grupo.visible = true;
        s.hoja.poner({ giro: 0 }, ALTURA + 0.02 - i * 0.003);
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
      for (const lado of [izquierda, derecha]) movido = lado.mover(paso) || movido;
      for (const [i, s] of sueltas.entries()) {
        if (s.libre) continue;
        movido = true;
        if (entrando) {
          s.sola += paso;
          const giro = Math.min(1, Math.max(0, s.sola / PASAR_DEPRISA));
          s.hoja.poner({ giro, curva: 1 - 2 * giro }, ALTURA + 0.02 - i * 0.003);
          continue;
        }
        const cayo = s.vuelo.mover(paso);
        s.hoja.poner({ giro: s.vuelo.giro(), curva: s.vuelo.curva() }, ALTURA + 0.004);
        if (!cayo) continue;
        s.libre = true;
        s.grupo.visible = false;
        if (s === enCurso) {
          enCurso = null;
          actual = s.vuelo.giro() === 1 ? s.hasta : s.desde;
        }
        asentar();
      }
      return movido;
    },
    /** Termina de una vez lo que estuviera en el aire. */
    detener() {
      for (let i = 0; i < 60 && this.mover(0.1); i++);
    },
    cerrar() {
      grano.dispose();
      textoDeCanto.dispose();
    },
  };
}

export type Catecismo = ReturnType<typeof crearCatecismo>;
