# ADR-007: Calendario litúrgico

**Estado:** Propuesto
**Fecha:** 25 de diciembre de 2026

## Contexto

Las fechas deben ser exactas y propias de Colombia. La biblioteca `romcal` no tiene calendario colombiano, y su versión con calendarios nacionales sigue en desarrollo.

La Conferencia Episcopal [publicó en noviembre de 2023](https://www.cec.org.co/sistema-informativo/mar-adentro-blog/nueva-edicion-del-calendario-liturgico-propio-de-colombia) el nuevo calendario propio, confirmado por la Santa Sede el 9 de noviembre de 2023 (Prot. N. 190/23).

## Decisión

Un módulo propio y sin dependencias que separa:

1. **Cálculo:** Pascua, tiempos y precedencia entre celebraciones.
2. **Datos:** calendario general y propio de Colombia en JSON, cada entrada con su fuente.
3. **Presentación:** colores, textos y relaciones con santos y símbolos.

La IA consulta este módulo como herramienta. Nunca calcula fechas.

## Particularidades ya identificadas

- Epifanía, Ascensión y Corpus Christi se celebran en **domingo**. El festivo civil cae en lunes y es otra cosa: en 2027 la Epifanía es el domingo 3 de enero y el festivo es el lunes 11. La interfaz mostrará la fecha litúrgica.
- El 3 de mayo es la fiesta de la Exaltación de la Santa Cruz, y santos Felipe y Santiago pasan al 4 de mayo.
- Son propios, entre otros, Nuestra Señora de Chiquinquirá (9 de julio, fiesta), san Pedro Claver (9 de septiembre, memoria obligatoria) y san Luis Bertrán (9 de octubre, memoria facultativa).
- **Las fuentes no coinciden sobre santa Laura Montoya** (21 de octubre): la CEC indica memoria obligatoria y [GCatholic](https://gcatholic.org/calendar/2027/CO-es), facultativa. Prevalece la CEC.

## Alternativas

- **Usar `romcal` en producción:** obligaría a crear el calendario colombiano sobre una versión inestable. Sirve como contraste en las pruebas del calendario general.
- **Copiar las fechas de un sitio cada año:** frágil y sin permiso claro.

## Consecuencias

- La precedencia entre celebraciones es la parte más delicada. Se prueba con los años 2025 a 2028, contrastando con la CEC y GCatholic.
- El artículo de la CEC no enlaza el decreto completo. Hay que conseguir el documento o el ordo vigente antes de dar por validado el módulo.
