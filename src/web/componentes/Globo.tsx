import { useEffect, useState } from 'react';
import { NOMBRE_AGENTE } from '../../dominio/agente.ts';
import { cercania } from '../acercarse.ts';

/**
 * Invitación junto a Antonio. Solo acompaña a la primera pantalla: al acercarse o bajar a leer se retira.
 * Va dentro de su botón, que ya tiene ese mismo nombre para el lector de pantalla.
 */
export function Globo() {
  const [visible, setVisible] = useState(true);
  const cerca = cercania.usar();

  useEffect(() => {
    const barra = document.querySelector('.portada .campo');
    if (!barra) return;
    const vigia = new IntersectionObserver(([entrada]) =>
      setVisible(entrada?.isIntersecting ?? true),
    );
    vigia.observe(barra);
    return () => vigia.disconnect();
  }, []);

  return (
    visible &&
    !cerca && (
      <span className="scrib-globo" aria-hidden="true">
        Chatea con {NOMBRE_AGENTE}
      </span>
    )
  );
}
