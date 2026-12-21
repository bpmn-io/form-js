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

/**
 * Get the columns each field in a row actually occupies.
 * Auto sized fields share the remaining columns equally.
 *
 * @param {Array<number|null>} columns of each field, empty for auto
 *
 * @return {Array<number>}
 */
export function getSpans(columns) {
  const autoFields = columns.filter((value) => !value).length;

  const share = autoFields ? (MAX_COLUMNS - sum(columns.filter(Boolean))) / autoFields : 0;

  return columns.map((value) => value || share);
}

/**
 * Round the spans of fields in a row to whole columns.
 * Rounds the edges between fields rather than each span,
 * so that the rounded spans still fill the row.
 *
 * @param {Array<number>} spans
 *
 * @return {Array<number>}
 */
export function getRoundedSpans(spans) {
  let edge = 0;

  return spans.map((span, index) => {
    const start = Math.round(edge);

    edge += span;

    return Math.round(edge) - start;
  });
}

/**
 * Resize a field in a row to the given columns.
 *
 * Dragging an `edge` adjusts the neighbors the same way an interactive resize does
 * (cf. `resizeLeft`, `resizeRight`); without it, only the field changes.
 *
 * @param {Array<number|null>} columns of each field in the row, empty for auto
 * @param {number} index of the resized field
 * @param {number|null} newColumns of the field, empty for auto
 * @param {'left'|'right'} [edge]
 *
 * @return {Array<number|null>} the new columns of all fields in the row
 */
export function resizeColumns(columns, index, newColumns, edge) {
  if (!edge || !newColumns) {
    return columns.map((value, i) => (i === index ? newColumns : value));
  }

  const spans = getSpans(columns);
  const roundedSpans = getRoundedSpans(spans);

  const start = { index, columns, spans };

  if (edge === 'right') {
    return resizeRight(start, sum(roundedSpans.slice(0, index)) + newColumns);
  }

  return resizeLeft(start, sum(roundedSpans.slice(0, index + 1)) - newColumns);
}

/**
 * The state of a row when a resize starts.
 *
 * @typedef { {
 *   index: number,
 *   columns: Array<number|null>,
 *   spans: Array<number>
 * } } RowResizeStart
 *
 * `index` is the resized field, `columns` the configured columns of all fields
 * in the row (empty for auto), and `spans` the columns they actually occupy.
 */

/**
 * Resize a field via its right edge. The field grows into free space first,
 * then shrinks fixed fields to its right, nearest first. Other fields never grow.
 *
 * @param {RowResizeStart} start
 * @param {number} pointer position of the edge, in columns from the start of the row
 *
 * @return {Array<number|null>} the new columns of all fields in the row
 */
export function resizeRight(start, pointer) {
  const { index, columns: startColumns, spans } = start;

  const count = startColumns.length;

  const roundedSpans = getRoundedSpans(spans);

  const startWidth = roundedSpans[index];
  const left = sum(roundedSpans.slice(0, index));

  const width = clamp(
    Math.round(pointer - left),
    MIN_COLUMNS,
    MAX_COLUMNS - left - MIN_AUTO_COLUMNS * (count - 1 - index),
  );

  if (width === startWidth) {
    return startColumns.slice();
  }

  const columns = freezeLeft(startColumns, roundedSpans, index);

  columns[index] = width;

  const right = columns.slice(index + 1);

  let overflow =
    left + width + sum(right.filter(Boolean)) + right.filter((value) => !value).length * MIN_AUTO_COLUMNS - MAX_COLUMNS;

  for (let i = index + 1; i < count && overflow > 0; i++) {
    if (columns[i]) {
      const take = Math.min(overflow, columns[i] - MIN_COLUMNS);

      columns[i] -= take;
      overflow -= take;
    }
  }

  return releaseFrozen(startColumns, columns, index);
}

/**
 * Resize a field via its left edge, moving the boundary to its left neighbor.
 * Both trade columns.
 *
 * @param {RowResizeStart} start
 * @param {number} pointer position of the edge, in columns from the start of the row
 *
 * @return {Array<number|null>} the new columns of all fields in the row
 */
export function resizeLeft(start, pointer) {
  const { index, columns: startColumns, spans } = start;

  if (index === 0) {
    return startColumns.slice();
  }

  const neighborIndex = index - 1;

  const roundedSpans = getRoundedSpans(spans);

  const left = sum(roundedSpans.slice(0, neighborIndex));
  const total = roundedSpans[neighborIndex] + roundedSpans[index];

  const neighbor = clamp(Math.round(pointer - left), MIN_COLUMNS, total - MIN_COLUMNS);

  if (neighbor === roundedSpans[neighborIndex]) {
    return startColumns.slice();
  }

  const columns = freezeLeft(startColumns, roundedSpans, neighborIndex);

  columns[neighborIndex] = neighbor;
  columns[index] = total - neighbor;

  return releaseFrozen(startColumns, columns, index);
}

/**
 * Fix the columns of auto sized fields before the given index,
 * so that they keep their place while a field right of them is resized.
 */
function freezeLeft(columns, roundedSpans, end) {
  return columns.map((value, index) => (index < end ? value || roundedSpans[index] : value));
}

/**
 * Turn fields that were auto sized and got fixed during a resize back to auto,
 * unless that changes the layout. Auto fields share the remaining columns equally.
 */
function releaseFrozen(startColumns, columns, resizedIndex) {
  const frozen = columns
    .map((_, index) => index)
    .filter((index) => index !== resizedIndex && !startColumns[index] && columns[index]);

  if (!frozen.length) {
    return columns;
  }

  const released = columns.map((value, index) => (frozen.includes(index) ? null : value));

  const fixed = sum(released.filter(Boolean));
  const share = (MAX_COLUMNS - fixed) / released.filter((value) => !value).length;

  return frozen.every((index) => columns[index] === share) ? released : columns;
}

function sum(values) {
  return values.reduce((total, value) => total + value, 0);
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}
