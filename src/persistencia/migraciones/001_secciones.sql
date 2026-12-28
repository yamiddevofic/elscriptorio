CREATE TABLE seccion (
  slug    TEXT PRIMARY KEY CHECK (slug GLOB '[a-z]*' AND slug NOT GLOB '*[^a-z-]*'),
  nombre  TEXT NOT NULL UNIQUE,
  resumen TEXT NOT NULL,
  orden   INTEGER NOT NULL UNIQUE
) STRICT;

CREATE TABLE seccion_tema (
  seccion TEXT NOT NULL REFERENCES seccion (slug) ON DELETE CASCADE,
  orden   INTEGER NOT NULL,
  nombre  TEXT NOT NULL,
  PRIMARY KEY (seccion, orden)
) STRICT, WITHOUT ROWID;

INSERT INTO seccion (slug, nombre, resumen, orden) VALUES
  ('catecismo', 'Catecismo y doctrina', 'La fe que la Iglesia profesa, celebra, vive y reza.', 1),
  ('escritura', 'Sagrada Escritura', 'Los libros de la Biblia, su contexto y su lectura en la Tradición.', 2),
  ('liturgia', 'Liturgia y sacramentos', 'Las celebraciones, los tiempos del año y los signos que los acompañan.', 3),
  ('santos', 'Santos y espiritualidad', 'Vidas, escritos y caminos de quienes nos preceden en la fe.', 4),
  ('arte', 'Arte sacro', 'Arquitectura, pintura, escultura y manuscritos al servicio de la fe.', 5),
  ('simbolos', 'Simbología cristiana', 'Signos bíblicos, litúrgicos e iconográficos, explicados en su contexto.', 6),
  ('historia', 'Historia de la Iglesia', 'Comunidades, concilios, personas y documentos a través de los siglos.', 7);

INSERT INTO seccion_tema (seccion, orden, nombre) VALUES
  ('catecismo', 1, 'Credo'), ('catecismo', 2, 'Sacramentos'), ('catecismo', 3, 'Mandamientos'),
  ('catecismo', 4, 'Oración cristiana'), ('catecismo', 5, 'Virtudes'), ('catecismo', 6, 'Doctrina social'),
  ('escritura', 1, 'Antiguo Testamento'), ('escritura', 2, 'Nuevo Testamento'), ('escritura', 3, 'Personajes bíblicos'),
  ('escritura', 4, 'Géneros literarios'), ('escritura', 5, 'Escritura y Tradición'),
  ('liturgia', 1, 'Celebración eucarística'), ('liturgia', 2, 'Año litúrgico'), ('liturgia', 3, 'Solemnidades y fiestas'),
  ('liturgia', 4, 'Colores litúrgicos'), ('liturgia', 5, 'Signos y gestos'),
  ('santos', 1, 'Biografías'), ('santos', 2, 'Escritos'), ('santos', 3, 'Celebraciones'),
  ('santos', 4, 'Patronazgos'), ('santos', 5, 'Iconografía'),
  ('arte', 1, 'Arquitectura religiosa'), ('arte', 2, 'Pintura'), ('arte', 3, 'Escultura'),
  ('arte', 4, 'Manuscritos'), ('arte', 5, 'Patrimonio'),
  ('simbolos', 1, 'Símbolos bíblicos'), ('simbolos', 2, 'Símbolos litúrgicos'), ('simbolos', 3, 'Simbología mariana'),
  ('simbolos', 4, 'Símbolos patrísticos'),
  ('historia', 1, 'Primeras comunidades'), ('historia', 2, 'Padres de la Iglesia'), ('historia', 3, 'Concilios'),
  ('historia', 4, 'América Latina'), ('historia', 5, 'La Iglesia en Colombia');
