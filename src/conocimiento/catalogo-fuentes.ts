/** Documentos oficiales en español. Los textos descargados permanecen en datos/ (ADR-006). */
export interface DocumentoOficial {
  id: string;
  titulo: string;
  institucion: string;
  tipo: 'constitucion' | 'directorio' | 'carta' | 'catequesis';
  url: string;
  temas: string[];
}

export const DOCUMENTOS: DocumentoOficial[] = [
  {
    id: 'sacrosanctum-concilium',
    titulo: 'Sacrosanctum Concilium',
    institucion: 'Concilio Vaticano II',
    tipo: 'constitucion',
    url: 'https://www.vatican.va/archive/hist_councils/ii_vatican_council/documents/vat-ii_const_19631204_sacrosanctum-concilium_sp.html',
    temas: ['liturgia', 'sacramentos', 'misa', 'signos', 'ritos', 'música litúrgica'],
  },
  {
    id: 'dei-verbum',
    titulo: 'Dei Verbum',
    institucion: 'Concilio Vaticano II',
    tipo: 'constitucion',
    url: 'https://www.vatican.va/archive/hist_councils/ii_vatican_council/documents/vat-ii_const_19651118_dei-verbum_sp.html',
    temas: ['Biblia', 'Escritura', 'Tradición', 'revelación', 'lectura bíblica'],
  },
  {
    id: 'lumen-gentium',
    titulo: 'Lumen Gentium',
    institucion: 'Concilio Vaticano II',
    tipo: 'constitucion',
    url: 'https://www.vatican.va/archive/hist_councils/ii_vatican_council/documents/vat-ii_const_19641121_lumen-gentium_sp.html',
    temas: ['Iglesia', 'santos', 'santidad', 'María', 'comunión de los santos', 'historia'],
  },
  {
    id: 'piedad-popular',
    titulo: 'Directorio sobre la piedad popular y la liturgia',
    institucion: 'Congregación para el Culto Divino y la Disciplina de los Sacramentos',
    tipo: 'directorio',
    url: 'https://www.vatican.va/roman_curia/congregations/ccdds/documents/rc_con_ccdds_doc_20020513_vers-direttorio_sp.html',
    temas: ['piedad popular', 'devociones', 'rosario', 'procesiones', 'liturgia', 'oración'],
  },
  {
    id: 'in-unitate-fidei',
    titulo: 'In unitate fidei',
    institucion: 'Papa León XIV',
    tipo: 'carta',
    url: 'https://www.vatican.va/content/leo-xiv/es/apost_letters/documents/20251123-in-unitate-fidei.html',
    temas: ['historia de la Iglesia', 'Concilio de Nicea', 'Credo', 'símbolo niceno'],
  },
  {
    id: 'rito-signo-simbolo',
    titulo: 'El rito, el signo, el símbolo',
    institucion: 'Papa León XIV',
    tipo: 'catequesis',
    url: 'https://www.vatican.va/content/leo-xiv/es/audiences/2026/documents/20260603-udienza-generale.html',
    temas: ['símbolos cristianos', 'signos', 'ritos', 'gestos', 'liturgia'],
  },
  {
    id: 'duodecimum-saeculum',
    titulo: 'Duodecimum Saeculum',
    institucion: 'Papa Juan Pablo II',
    tipo: 'carta',
    url: 'https://www.vatican.va/content/john-paul-ii/es/apost_letters/1987/documents/hf_jp-ii_apl_19871204_duodecimum-saeculum.html',
    temas: ['arte sacro', 'iconografía', 'imágenes sagradas', 'iconos', 'Concilio de Nicea'],
  },
  {
    id: 'rezar-con-los-santos',
    titulo: 'Rezar en comunión con los santos',
    institucion: 'Papa Francisco',
    tipo: 'catequesis',
    url: 'https://www.vatican.va/content/francesco/es/audiences/2021/documents/papa-francesco_20210407_udienza-generale.html',
    temas: ['oración', 'santos', 'intercesión', 'comunión de los santos'],
  },
  {
    id: 'oracion-de-los-salmos',
    titulo: 'Los Salmos, una sinfonía de oración en la Biblia',
    institucion: 'Papa Francisco',
    tipo: 'catequesis',
    url: 'https://www.vatican.va/content/francesco/es/audiences/2024/documents/20240619-udienza-generale.html',
    temas: ['oración', 'salmos', 'Biblia', 'alabanza', 'súplica', 'acción de gracias'],
  },
  {
    id: 'teresa-del-nino-jesus',
    titulo: 'Santa Teresa del Niño Jesús, patrona de las misiones',
    institucion: 'Papa Francisco',
    tipo: 'catequesis',
    url: 'https://www.vatican.va/content/francesco/es/audiences/2023/documents/20230607-udienza-generale.html',
    temas: ['santa Teresa del Niño Jesús', 'santos', 'misiones', 'espiritualidad'],
  },
];

/** El año del documento: la Santa Sede lleva su fecha en la dirección. */
export const anioDe = ({ url }: Pick<DocumentoOficial, 'url'>): string | null =>
  /((?:19|20)\d{2})(?:0\d|1[0-2])[0-3]\d/.exec(url.split('/').at(-1) ?? '')?.[1] ?? null;
