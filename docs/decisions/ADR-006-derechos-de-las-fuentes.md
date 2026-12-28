# ADR-006: Derechos de las fuentes

**Estado:** Aplicado en el código. Pendiente de confirmar por el responsable
**Fecha:** 25 de diciembre de 2026

## Contexto

El Catecismo es la fuente principal y sus derechos pertenecen a la Libreria Editrice Vaticana. Los dos PDF completos lo indican en sus primeras páginas. El [aviso de la LEV](https://www.vatican.va/roman_curia/institutions_connected/lev/docs_lev/copyright_en.htm) exige autorización expresa para reproducir los textos que gestiona y no menciona excepciones para internet ni citas breves.

## Decisión

Cada fuente declara uno de cuatro niveles, y el servidor lo aplica en la API, los paquetes sin conexión y el asistente:

| Nivel | Qué se entrega |
|---|---|
| `completo` | Todo el texto |
| `extracto` | Pasajes breves con referencia y enlace |
| `referencia` | Solo título, numeral y enlace |
| `privado` | Nada fuera del modo local |

El Catecismo empieza como `privado`: completo en el equipo del responsable y convertido en `referencia` en cualquier modo público, o en `extracto` si se enciende Antonio en público ([ADR-012](ADR-012-antonio-publico.md)). Con un permiso escrito se cambia el nivel y se adjunta el documento a la fuente.

La variable `MODO` elige entre `local` y `publico`. El servidor arranca en `publico` salvo que se indique lo contrario, para que un descuido muestre de menos y no de más. `MODO=local` puede servir en localhost; el acceso desde una red privada requiere autenticación y una instancia separada de la pública (ADR-010 en la red doméstica, ADR-011 desde el dominio).

Las páginas para buscadores siguen la misma regla: un numeral solo se indexa y se describe con su texto cuando ese texto se puede mostrar.

## Alternativas

- **Publicar y retirar si reclaman:** inaceptable para un proyecto que se apoya en la confianza.
- **No usar el Catecismo hasta tener permiso:** detendría el desarrollo sin necesidad.

## Consecuencias

- En modo público sin permiso, el explorador muestra la estructura y los enlaces, no el texto. El asistente explica y cita con brevedad, según ADR-012.
- También en local, el asistente envía pasajes al proveedor de IA. La solicitud a la LEV debe mencionar ese uso.
- La persona puede compartir citas desde su equipo. Van siempre con la referencia y el enlace oficial.
- La ley colombiana permite citar, sin fijar una extensión exacta (ADR-012). Esta decisión no es asesoría legal.
