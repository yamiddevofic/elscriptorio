/** Una de las grandes áreas de la biblioteca (los siete dominios de PROJECT.md §4). */
export interface Seccion {
  slug: string;
  nombre: string;
  resumen: string;
  temas: string[];
  orden: number;
}

/** Lo que el dominio necesita de la persistencia, sin saber cómo se guarda. */
export interface RepositorioSecciones {
  todas(): Seccion[];
}
