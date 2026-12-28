/**
 * Erratas de tecleo de la página de vatican.va, comprobadas contra la edición impresa del Opus Dei
 * el 25 de diciembre de 2026. Solo se corrige lo que no puede leerse de otro modo: letras de más,
 * palabras repetidas o signos sin cerrar. Las variantes con sentido se dejan como en la página.
 */
export const ERRATAS: Record<number, [errata: string, correccion: string]> = {
  43: ['relación a Ël', 'relación a Él'],
  54: ['con Ël', 'con Él'],
  79: ['sigue conversando siempre', 'sigue conservando siempre'],
  241: ['esencia" Hb 1,3)', 'esencia" (Hb 1,3)'],
  359: ['el el ', 'el '],
  553: ['éÉl', 'Él'],
  556: ['"es es sacramento', '"es el sacramento'],
  555: ['("Apareció', '"Apareció'],
  715: ['3, 1-5, cuyo', '3, 1-5), cuyo'],
  755: ['a a ', 'a '],
  790: ['a a ', 'a '],
  896: ['súbditos, a a los', 'súbditos, a los'],
  1118: ['Cocmunión', 'Comunión'],
  1249: ['una una ', 'una '],
  1288: ['la la ', 'la '],
  1333: ['ve en en el', 've en el'],
  1355: ['/cf. San', '(cf. San'],
  1368: ['todas alas ', 'todas las '],
  1380: ['por muestra salvación', 'por nuestra salvación'],
  1386: ['te te ', 'te '],
  1389: ['s i ', 'si '],
  1394: ['en nuestro propios corazones', 'en nuestros propios corazones'],
  1444: ['28,16-20)" LG 22)', '28,16-20)" (LG 22)'],
  1475: ['que que ', 'que '],
  1515: ['edad edad ', 'edad '],
  1809: ['es los propio', 'es lo propio'],
  1993: ['[Concilio de Trento', '(Concilio de Trento'],
  2058: ['25, 169, pues', '25, 16), pues'],
  2191: ['(cf SC 106.', '(cf SC 106).'],
  2265: ['causar prejuicio', 'causar perjuicio'],
  2760: ['y ésta la fórmula', 'y ésta es la fórmula'],
};

/** Lo mismo en los textos sin número que anteceden a un numeral. */
export const ERRATAS_PREVIAS: typeof ERRATAS = {
  206: ['Este es ni nombre', 'Este es mi nombre'],
  2052: ['codiciarás l os bienes', 'codiciarás los bienes'],
  2559: ['como en la alegría (', 'como en la alegría» ('],
};
