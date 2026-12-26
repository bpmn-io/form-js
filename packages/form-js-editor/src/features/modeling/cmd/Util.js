import { isUndefined } from 'min-dash';

export function arrayAdd(array, index, item) {
  array.splice(index, 0, item);

  return array;
}

export { arrayMoveMutable as arrayMove } from 'array-move';

export function arrayRemove(array, index) {
  array.splice(index, 1);

  return array;
}

export function updatePath(formFieldRegistry, formField, index) {
  const parent = formFieldRegistry.get(formField._parent);
  refreshPathsRecursively(formField, [...parent._path, 'components', index]);
  return formField;
}

export function refreshPathsRecursively(formField, path) {
  formField._path = path;
  const components = formField.components || [];

  components.forEach((component, index) => {
    refreshPathsRecursively(component, [...path, 'components', index]);
  });
}

export function updateRow(formField, rowId) {
  formField.layout = {
    ...(formField.layout || {}),
    row: rowId,
  };

  return formField;
}

/**
 * Resolve a position within a parent to an index into its components and,
 * if the position is within an existing row, that row.
 *
 * @param {import('../Modeling').FormFieldPosition|undefined} position
 * @param {Object} parent
 * @param {Array<{ id: string, components: Array<string> }>} rows of the parent
 *
 * @return { { targetIndex: number, targetRow: Object|null } }
 */
export function getTargetPosition(position, parent, rows) {
  const components = parent.components || [];

  const indexOf = (id) => components.findIndex((component) => component.id === id);

  if (!position || position.kind === 'row') {
    const row = position && !isUndefined(position.index) ? rows[position.index] : null;

    return {
      targetIndex: row ? indexOf(row.components[0]) : components.length,
      targetRow: null,
    };
  }

  const targetRow = rows[position.rowIndex];

  const id = targetRow.components[position.index];

  return {
    targetIndex: id ? indexOf(id) : indexOf(targetRow.components[targetRow.components.length - 1]) + 1,
    targetRow,
  };
}
