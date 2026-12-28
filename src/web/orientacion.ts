import { useEffect, useState } from 'react';
import { interpretar } from '../dominio/intencion.ts';
import { cliente } from './cliente.ts';
import { ORIENTACION, type OrientacionVista } from './consultas.ts';

/** Lo que se sabe solo con las palabras llega al instante. */
const PAUSA = 180;
/** Buscar por significado consulta un modelo: se espera a que quien escribe se detenga. */
const PAUSA_LARGA = 480;
/** «La gracia» se resuelve con el diccionario; por significado hace falta algo más que un tema. */
const PALABRAS_PARA_SIGNIFICADO = 3;
/** Si al pulsar Intro aún no se sabe, no se hace esperar más que esto. */
const ESPERA_AL_ENVIAR = 900;

export interface Hallazgo extends OrientacionVista {
  /** Para qué texto se calculó: lo escrito pudo cambiar después. */
  consulta: string;
}

const pedir = async (consulta: string, aFondo: boolean): Promise<Hallazgo | null> => {
  const { data } = await cliente.query(ORIENTACION, { consulta, aFondo }).toPromise();
  return data ? { ...data.orientacion, consulta } : null;
};

const mereceMas = (consulta: string, o: Hallazgo | null) =>
  o?.destino !== 'texto' && consulta.split(/\s+/).length >= PALABRAS_PARA_SIGNIFICADO;

/** Sin servidor que oriente, deciden las reglas de siempre. */
const aCiegas = (consulta: string): Hallazgo => ({
  consulta,
  destino: interpretar(consulta).tipo === 'pregunta' ? 'antonio' : 'resultados',
  certeza: 0,
  numeral: null,
  hasta: 0,
  citas: [],
});

/** A quién le toca lo que se va escribiendo. Conserva lo anterior hasta saber lo nuevo. */
export function useOrientacion(consulta: string, activa: boolean): Hallazgo | null {
  const [hallazgo, setHallazgo] = useState<Hallazgo | null>(null);
  useEffect(() => {
    if (!activa || consulta.length < 2) {
      setHallazgo(null);
      return;
    }
    let vigente = true;
    let espera = setTimeout(async () => {
      const pronto = await pedir(consulta, false);
      if (!vigente) return;
      if (!mereceMas(consulta, pronto)) return setHallazgo(pronto);
      espera = setTimeout(async () => {
        const aFondo = await pedir(consulta, true);
        if (vigente) setHallazgo(aFondo ?? pronto);
      }, PAUSA_LARGA - PAUSA);
    }, PAUSA);
    return () => {
      vigente = false;
      clearTimeout(espera);
    };
  }, [consulta, activa]);
  return hallazgo;
}

/** Lo mismo al enviar deprisa, antes de que la barra alcanzara a decirlo. */
export async function orientarAhora(consulta: string): Promise<Hallazgo> {
  const respuesta = pedir(consulta, true).catch(() => null);
  const limite = new Promise<null>((seguir) => setTimeout(() => seguir(null), ESPERA_AL_ENVIAR));
  return (await Promise.race([respuesta, limite])) ?? aCiegas(consulta);
}
