import type { Gesto } from '../gesto.ts';

const PIEL = '#efc29c';
const PIEL_SOMBRA = '#e8b991';
const PELO = '#6b4a32';
const PELO_OSCURO = '#4a3120';
const TINTA = '#2f2018';
const LATON = '#b98222';

/**
 * Primer plano de Antonio. Cada gesto cambia lo que se distingue en pequeño: la inclinación
 * de la cabeza, los ojos, las cejas y la boca. Los movimientos están en `scrib.css`.
 */
export function CaraMonje({ gesto = 'normal' }: { gesto?: Gesto }) {
  return (
    <svg className="monje" data-gesto={gesto} viewBox="126 88 148 148" aria-hidden="true">
      <circle cx="200" cy="162" r="74" fill="#f6efe2" />
      <path d="M126 236c4-26 26-40 74-40s70 14 74 40v14H126z" fill="#5f3d27" />
      <g className="monje-cabeza">
        <circle cx="149" cy="162" r="11" fill={PIEL_SOMBRA} />
        <circle cx="251" cy="162" r="11" fill={PIEL_SOMBRA} />
        <circle cx="200" cy="152" r="53" fill={PIEL} />
        <path
          d="M147 148c2-22 21-29 53-27 32-2 51 5 53 27 4 12 1 24-5 34-1-16-4-32-12-40q-36-10-72 0c-8 8-11 24-12 40-6-10-9-22-5-34Z"
          fill={PELO}
        />
        <path
          d="M152 172c0 38 24 62 48 62s48-24 48-62c-12 18-26 10-48 10s-36 8-48-10Z"
          fill={PELO}
        />
        <circle cx="169" cy="175" r="8" fill="#e58f7b" className="monje-rubor" />
        <circle cx="231" cy="175" r="8" fill="#e58f7b" className="monje-rubor" />

        <g className="monje-mirada">
          <ellipse cx="180" cy="160" rx="10.5" ry="8.2" fill="#fffaf0" />
          <ellipse cx="220" cy="160" rx="10.5" ry="8.2" fill="#fffaf0" />
          <g className="monje-pupilas" fill={TINTA}>
            <circle cx="180" cy="160" r="6" />
            <circle cx="220" cy="160" r="6" />
            <circle cx="182" cy="158" r="1.7" fill="#fff" />
            <circle cx="222" cy="158" r="1.7" fill="#fff" />
          </g>
        </g>
        <g fill="none" stroke={TINTA} strokeWidth="4.6" strokeLinecap="round">
          <path className="monje-ojos-felices" d="M170.5 163q9.5-11 19 0M210.5 163q9.5-11 19 0" />
          <path className="monje-ojos-dormidos" d="M170.5 159q9.5 8 19 0M210.5 159q9.5 8 19 0" />
        </g>
        <g fill="none" stroke={PELO_OSCURO} strokeWidth="4.6" strokeLinecap="round">
          <path className="monje-ceja" d="M169 146q11-6 21-1" />
          <path className="monje-ceja monje-ceja-derecha" d="M210 145q10-5 21 1" />
        </g>
        <path
          d="M199 160q-6 14 3 17"
          fill="none"
          stroke="#c58a66"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        <path className="monje-boca" d="M187 194q13 5 26 0-2 15-13 15t-13-15Z" fill="#8c3f36" />
        <path d="M200 181q-14-4-27 12 16 2 27-5 11 7 27 5-13-16-27-12Z" fill={PELO_OSCURO} />
        <g className="monje-mano" stroke="#a8744d" strokeWidth="2.6" strokeLinejoin="round">
          <path
            d="M222 205l6-20c1.5-5 9-3.5 8.3 2l-2 14c9-1 14 5 14 13v18c0 8-6 12-14 12h-10c-9 0-14-6-14-14v-9c0-8 5-14 11.7-16Z"
            fill={PIEL}
          />
          <path d="M238 214h9M238 224h9" fill="none" strokeLinecap="round" />
        </g>
        {/* La lupa agranda el ojo que mira por ella: así se distingue también en pequeño. */}
        <g className="monje-lupa">
          <path d="M235 178l15 25" stroke={PELO_OSCURO} strokeWidth="8" strokeLinecap="round" />
          <circle cx="222" cy="160" r="22" fill="#eef4f2" stroke={LATON} strokeWidth="6" />
          <ellipse cx="222" cy="160" rx="16" ry="13" fill="#fffaf0" />
          <g className="monje-pupilas" fill={TINTA}>
            <circle cx="222" cy="160" r="9" />
            <circle cx="225" cy="157" r="2.8" fill="#fff" />
          </g>
          <circle cx="251" cy="208" r="11" fill={PIEL} stroke="#a8744d" strokeWidth="2.6" />
        </g>
      </g>
    </svg>
  );
}

/** La señal que acompaña a cada gesto junto al botón. En reposo no hay ninguna. */
export function SenalMonje({ gesto }: { gesto: Gesto }) {
  if (gesto === 'normal' || gesto === 'leyendo') return null;
  return (
    <span className="monje-senal" data-gesto={gesto} aria-hidden="true">
      {gesto === 'pensando' && (
        <>
          <i />
          <i />
          <i />
        </>
      )}
      {gesto === 'explicando' && (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M8.5 15.5c-2-1.3-3.2-3.4-3.2-5.7a6.7 6.7 0 0 1 13.4 0c0 2.3-1.2 4.4-3.2 5.7v2h-7z" />
          <path d="M9.5 21h5" />
        </svg>
      )}
      {gesto === 'durmiendo' && (
        <>
          <b>z</b>
          <b>z</b>
        </>
      )}
    </span>
  );
}
