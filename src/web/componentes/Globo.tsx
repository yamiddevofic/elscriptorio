import { useEffect, useState } from 'react';
import { NOMBRE_AGENTE } from '../../dominio/agente.ts';

/**
 * Invitación junto a Antonio. Solo acompaña a la primera pantalla: al bajar a leer se retira.
 * Va dentro de su botón, que ya tiene ese mismo nombre para el lector de pantalla.
 */
export function Globo() {
  const [visible, setVisible] = useState(true);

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
    visible && (
      <span className="scrib-globo" aria-hidden="true">
        Chatea con {NOMBRE_AGENTE}
      </span>
    )
  );
}
