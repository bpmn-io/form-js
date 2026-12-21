/**
 * Columns of a row, thus the most a form field may occupy.
 */
export const MAX_COLUMNS = 16;
export const MIN_COLUMNS = 2;
export const MAX_FIELDS_PER_ROW = 4;

/**
 * Columns an auto sized field occupies at least.
 */
export const MIN_AUTO_COLUMNS = 2;

/**
 * Check whether fields with the given columns fit into a single row.
 *
 * @param {Array<number|null|undefined>} columns of each field, empty for auto
 *
 * @return {boolean}
 */
export function fitsRow(columns) {
  const fixedColumns = columns.reduce((sum, value) => sum + (value || 0), 0);
  const autoFields = columns.filter((value) => !value).length;

  return fixedColumns + autoFields * MIN_AUTO_COLUMNS <= MAX_COLUMNS;
}

/**
 * How a form field fits into a row next to other fields:
 * as is (`fits`), only once auto sized (`auto`) or not at all (`overflow`).
 *
 * @param {Array<number|null>} otherColumns of the other fields in the row, empty for auto
 * @param {number|null} columns of the form field, empty for auto
 *
 * @return {'fits'|'auto'|'overflow'}
 */
export function getRowFit(otherColumns, columns) {
  if (fitsRow([...otherColumns, columns])) {
    return 'fits';
  }

  if (columns && fitsRow([...otherColumns, null])) {
    return 'auto';
  }

  return 'overflow';
}

/**
 * Get the columns of a form field, empty for auto.
 *
 * @param {Object} formField
 *
 * @return {number|null}
 */
export function getColumns(formField) {
  return (formField.layout && formField.layout.columns) || null;
}

/**
 * Get the columns of the other form fields in a row, empty for auto.
 *
 * @param { { components: Array<string> } } row
 * @param {Object} formField
 * @param { { get: (id: string) => Object } } formFieldRegistry
 *
 * @return {Array<number|null>}
 */
export function getOtherColumns(row, formField, formFieldRegistry) {
  return row.components.filter((id) => id !== formField.id).map((id) => getColumns(formFieldRegistry.get(id)));
}
