/** Solo estas secciones públicas pueden acompañar una pregunta a Antonio. */
export const TEMAS_DE_PAGINA: Record<string, string> = {
  escritura: 'Sagrada Escritura, Biblia y Tradición',
  liturgia: 'Liturgia, sacramentos, ritos y signos',
  santos: 'Santos, espiritualidad e intercesión',
  arte: 'Arte sacro e iconografía',
  simbolos: 'Simbología cristiana y signos',
  historia: 'Historia de la Iglesia y concilios',
};

export function seccionDeRuta(ruta: string): string | undefined {
  const slug = /^\/biblioteca\/([a-z-]+)\/?$/.exec(ruta)?.[1];
  return slug && Object.hasOwn(TEMAS_DE_PAGINA, slug) ? slug : undefined;
}

/** Con el Catecismo abierto, Antonio lee; en la portada y la biblioteca puede llegar a dormirse. */
export function actitudEnRuta(ruta: string): 'leer' | 'descansar' | 'atender' {
  if (/^\/(?:catecismo|biblioteca\/(?:antiguos|diccionario))(?:\/|$)/.test(ruta)) return 'leer';
  // Los recursos de la biblioteca son anotaciones de la persona, como el cuaderno.
  if (/^\/biblioteca\/recursos(?:\/|$)/.test(ruta)) return 'atender';
  return ruta === '/' || /^\/biblioteca(?:\/|$)/.test(ruta) ? 'descansar' : 'atender';
}

export function temaDeSeccion(seccion?: string | null): string {
  return seccion && Object.hasOwn(TEMAS_DE_PAGINA, seccion) ? (TEMAS_DE_PAGINA[seccion] ?? '') : '';
}
