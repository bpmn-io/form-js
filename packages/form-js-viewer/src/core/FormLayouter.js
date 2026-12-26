import { Ids } from 'ids';

import { groupBy } from 'min-dash';

import { isContainer } from '../util/structure';

/**
 * @typedef { { id: String, components: Array<String> } } FormRow
 * @typedef { { formFieldId: String, rows: Array<FormRow> } } FormRows
 */

/**
 * Maintains the Form layout in a given structure, for example
 *
 *  [
 *    {
 *      formFieldId: 'FormField_1',
 *      rows: [
 *        { id: 'Row_1', components: [ 'Text_1', 'Textdield_1', ... ]  }
 *      ]
 *    }
 *  ]
 *
 */
export class FormLayouter {
  constructor(eventBus) {
    /** @type Array<FormRows>  */
    this._rows = [];
    this._ids = new Ids([32, 36, 1]);

    this._eventBus = eventBus;
  }

  /**
   * @param {FormRow} row
   */
  addRow(formFieldId, row) {
    let rowsPerComponent = this._rows.find((r) => r.formFieldId === formFieldId);

    if (!rowsPerComponent) {
      rowsPerComponent = {
        formFieldId,
        rows: [],
      };

      this._rows.push(rowsPerComponent);
    }

    rowsPerComponent.rows.push(row);
  }

  /**
   * @param {String} id
   * @returns {FormRow}
   */
  getRow(id) {
    const rows = allRows(this._rows);
    return rows.find((r) => r.id === id);
  }

  /**
   * @param {any} formField
   * @returns {FormRow}
   */
  getRowForField(formField) {
    return allRows(this._rows).find((r) => {
      const { components } = r;

      return components.includes(formField.id);
    });
  }

  /**
   * Get the position of a form field within the rows of its parent.
   *
   * @param {any} formField
   * @returns { { rowIndex: number, index: number } | null } nothing, if the form field is not laid out
   */
  getPosition(formField) {
    const rows = this.getRows(formField._parent);

    const rowIndex = rows.findIndex((row) => row.components.includes(formField.id));

    if (rowIndex === -1) {
      return null;
    }

    return {
      rowIndex,
      index: rows[rowIndex].components.indexOf(formField.id),
    };
  }

  /**
   * @param {String} formFieldId
   * @returns { Array<FormRow> }
   */
  getRows(formFieldId) {
    const rowsForField = this._rows.find((r) => formFieldId === r.formFieldId);

    if (!rowsForField) {
      return [];
    }

    return rowsForField.rows;
  }

  /**
   * @returns {string}
   */
  nextRowId() {
    return this._ids.nextPrefixed('Row_');
  }

  /**
   * @param {any} formField
   */
  calculateLayout(formField) {
    const { components } = formField;

    if (!isContainer(formField) || !components) {
      return;
    }

    // (1) calculate rows order (by component order)
    const rowsInOrder = groupByRow(components, this._ids);

    Object.entries(rowsInOrder).forEach(([id, components]) => {
      // (2) add fields to rows
      this.addRow(formField.id, {
        id: id,
        components: components.map((c) => c.id),
      });
    });

    // (3) traverse through nested components
    components.forEach((field) => this.calculateLayout(field));

    // (4) fire event to notify interested parties
    this._eventBus.fire('form.layoutCalculated', { rows: this._rows });
  }

  clear() {
    this._rows = [];
    this._ids.clear();

    // fire event to notify interested parties
    this._eventBus.fire('form.layoutCleared');
  }
}

FormLayouter.$inject = ['eventBus'];

// helpers //////

function groupByRow(components, ids) {
  return groupBy(components, (c) => {
    // mitigate missing row by creating new (handle legacy)
    const { layout } = c;

    if (!layout || !layout.row) {
      return ids.nextPrefixed('Row_');
    }

    return layout.row;
  });
}

/**
 * @param {Array<FormRows>} formRows
 * @returns {Array<FormRow>}
 */
function allRows(formRows) {
  return formRows.map((r) => r.rows).flat();
}
