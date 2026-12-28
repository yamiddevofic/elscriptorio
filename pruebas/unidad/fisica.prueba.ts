import { describe, expect, it } from 'vitest';
import { azar } from '../../src/web/escena/azar.ts';
import {
  crearPolvo,
  crearResorte,
  crearTira,
  crearVuelo,
  giroBajoElDedo,
} from '../../src/web/escena/fisica.ts';

/** Deja correr el tiempo y dice cuánto tardó en cumplirse algo. */
function hasta(mover: (dt: number) => unknown, cumplido: () => boolean, dt = 1 / 60, tope = 5) {
  let t = 0;
  while (t < tope && !cumplido()) {
    mover(dt);
    t += dt;
  }
  return t;
}

describe('una hoja que se pasa', () => {
  it.each([1 / 120, 1 / 60, 1 / 30, 1 / 15])(
    'cae al otro lado en menos de un segundo (%f s por cuadro)',
    (dt) => {
      const hoja = crearVuelo();
      hoja.coger(0);
      hoja.soltar(1);
      let cayo = false;
      const tarda = hasta(
        (t) => (cayo = hoja.mover(t)),
        () => cayo,
        dt,
      );
      expect(hoja.giro()).toBe(1);
      expect(tarda).toBeGreaterThan(0.5);
      expect(tarda).toBeLessThan(1.05);
    },
  );

  it('con la mano, la esquina va por delante; al caer, el aire la retrasa', () => {
    const hoja = crearVuelo();
    hoja.coger(0);
    hoja.soltar(1);
    hasta(hoja.mover, () => hoja.giro() > 0.45);
    expect(hoja.curva()).toBeGreaterThan(0.2);
    hasta(hoja.mover, () => hoja.giro() > 0.9);
    expect(hoja.curva()).toBeLessThan(0);
  });

  it('soltada antes de la vertical vuelve por su peso', () => {
    const hoja = crearVuelo();
    hoja.coger(0);
    hoja.llevar(0.3);
    hasta(hoja.mover, () => hoja.giro() > 0.28);
    expect(hoja.enLaMano()).toBe(true);
    hoja.soltar(0);
    let cayo = false;
    hasta(
      (t) => (cayo = hoja.mover(t)),
      () => cayo,
    );
    expect(hoja.giro()).toBe(0);
  });

  it('va justo debajo del dedo', () => {
    // Cogida por el borde: a la derecha está tendida; sobre el lomo, de pie; a la izquierda, pasada.
    expect(giroBajoElDedo(1, 1)).toBeCloseTo(0);
    expect(giroBajoElDedo(0, 1)).toBeCloseTo(0.5);
    expect(giroBajoElDedo(-1, 1)).toBeCloseTo(1);
    // Cogida por en medio, el punto cogido no puede ir más lejos.
    expect(giroBajoElDedo(0.5, 0.5)).toBeCloseTo(0);
    expect(giroBajoElDedo(0.9, 0.5)).toBeCloseTo(0);
  });
});

describe('una cinta que cuelga', () => {
  const colgada = () =>
    crearTira({
      ancla: [0, 1, 0],
      hacia: [0, 0, 1],
      nodos: 12,
      largo: 1.4,
      gravedad: [0, -9.8, 0],
      apoyar(p) {
        if (p[1] >= 0) return false;
        p[1] = 0;
        return true;
      },
    });
  const largoDe = (cinta: ReturnType<typeof colgada>) =>
    cinta.puntos.slice(1).reduce((suma, p, i) => {
      const q = cinta.puntos[i] ?? p;
      return suma + Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
    }, 0);

  it('conserva su largo, no atraviesa la mesa y acaba quieta', () => {
    const cinta = colgada();
    expect(hasta(cinta.mover, cinta.quieta)).toBeLessThan(3);
    expect(largoDe(cinta)).toBeCloseTo(1.4, 1);
    for (const [, y] of cinta.puntos) expect(y).toBeGreaterThanOrEqual(-1e-6);
    expect(cinta.puntos[0]).toEqual([0, 1, 0]);
  });

  it('se aparta al pasarle la mano y vuelve', () => {
    const cinta = colgada();
    hasta(cinta.mover, cinta.quieta);
    const antes = cinta.puntos[6]?.[0] ?? 0;
    cinta.empujar([0, 0.4, 0], [6, 0, 0], 0.9);
    cinta.mover(0.1);
    expect((cinta.puntos[6]?.[0] ?? 0) - antes).toBeGreaterThan(0.02);
    expect(largoDe(cinta)).toBeCloseTo(1.4, 1);
    expect(hasta(cinta.mover, cinta.quieta)).toBeLessThan(5);
  });
});

it('un resorte no se dispara aunque el equipo vaya lento', () => {
  const pluma = crearResorte(90, 4);
  pluma.empujar(8);
  let mayor = 0;
  for (let i = 0; i < 60; i++) mayor = Math.max(mayor, Math.abs(pluma.mover(0.1)));
  expect(mayor).toBeLessThan(1.2);
  expect(pluma.quieto()).toBe(true);
});

it('el polvo se aparta y nunca se sale de su sitio', () => {
  const dado = azar(9);
  const polvo = crearPolvo(40, dado, { min: [-1, 0, -1], max: [1, 1, 1] });
  for (let i = 0; i < 300; i++) {
    if (i % 20 === 0) polvo.empujar([0, 0.5, 0], [5, 2, -5], 1.5);
    polvo.mover(1 / 30, i / 30);
  }
  for (let i = 0; i < 40; i++) {
    expect(Math.abs(polvo.lugares[i * 3] ?? 9)).toBeLessThanOrEqual(1);
    expect(polvo.lugares[i * 3 + 1]).toBeGreaterThanOrEqual(0);
    expect(polvo.lugares[i * 3 + 1]).toBeLessThanOrEqual(1);
  }
});
