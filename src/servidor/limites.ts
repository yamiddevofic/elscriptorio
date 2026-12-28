import {
  type ASTVisitor,
  type FragmentDefinitionNode,
  GraphQLError,
  Kind,
  type SelectionSetNode,
  type ValidationContext,
} from 'graphql';

/**
 * Regla de validación que limita la profundidad y el número de campos de una operación.
 * El grafo de relaciones permitirá consultas circulares: sin límite, una sola petición
 * podría recorrer toda la biblioteca.
 */
export function limitarConsulta(maxProfundidad: number, maxCampos: number) {
  return (contexto: ValidationContext): ASTVisitor => ({
    OperationDefinition(operacion) {
      let campos = 0;

      const recorrer = (
        seleccion: SelectionSetNode,
        nivel: number,
        abiertos: ReadonlySet<string>,
      ): boolean => {
        for (const nodo of seleccion.selections) {
          if (nodo.kind === Kind.FIELD) {
            campos += 1;
            if (campos > maxCampos || nivel > maxProfundidad) return false;
            if (nodo.selectionSet && !recorrer(nodo.selectionSet, nivel + 1, abiertos))
              return false;
          } else if (nodo.kind === Kind.INLINE_FRAGMENT) {
            if (!recorrer(nodo.selectionSet, nivel, abiertos)) return false;
          } else {
            const nombre = nodo.name.value;
            const fragmento: FragmentDefinitionNode | null | undefined =
              contexto.getFragment(nombre);
            // Los fragmentos circulares o inexistentes los rechaza la validación estándar.
            if (!fragmento || abiertos.has(nombre)) continue;
            if (!recorrer(fragmento.selectionSet, nivel, new Set([...abiertos, nombre]))) {
              return false;
            }
          }
        }
        return true;
      };

      if (!recorrer(operacion.selectionSet, 1, new Set())) {
        contexto.reportError(
          new GraphQLError('La consulta es demasiado extensa.', { nodes: operacion }),
        );
      }
    },
  });
}
