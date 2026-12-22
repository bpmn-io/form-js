/**
 * @typedef { import('diagram-js/lib/i18n/translate/translate').default } Translate
 */

export const MAX_COLUMNS_PER_ROW = 16;
export const MAX_COLUMNS = 16;
export const MIN_COLUMNS = 2;
export const MAX_FIELDS_PER_ROW = 4;

export class FormLayoutValidator {
  /**
   * @constructor
   *
   * @param { import('@bpmn-io/form-js-viewer').FormLayouter } formLayouter
   * @param { import('./FormFieldRegistry').FormFieldRegistry } formFieldRegistry
   * @param {Translate} translate
   */
  constructor(formLayouter, formFieldRegistry, translate) {
    this._formLayouter = formLayouter;
    this._formFieldRegistry = formFieldRegistry;
    this._translate = translate;
  }

  validateField(field = {}, columns, row) {
    // allow empty (auto columns)
    if (Number.isInteger(columns)) {
      // allow minimum cols
      if (columns < MIN_COLUMNS) {
        return this._translate('Minimum {value} columns are allowed', { value: MIN_COLUMNS.toString() });
      }

      // allow maximum cols
      if (columns > MAX_COLUMNS) {
        return this._translate('Maximum {value} columns are allowed', { value: MAX_COLUMNS.toString() });
      }
    }

    if (!row) {
      row = this._formLayouter.getRowForField(field);
    }

    // calculate columns with and without updated field
    let sumColumns = parseInt(columns) || 0;
    let sumFields = 1;
    let sumAutoCols = columns ? 0 : 1;

    row.components.forEach((id) => {
      if (field.id === id) {
        return;
      }

      const component = this._formFieldRegistry.get(id);

      const cols = (component.layout || {}).columns;

      if (!cols) {
        sumAutoCols++;
      }

      sumColumns += parseInt(cols) || 0;
      sumFields++;
    });

    // do not allow overflows
    if (
      sumColumns > MAX_COLUMNS_PER_ROW ||
      (sumAutoCols > 0 && sumColumns > calculateMaxColumnsWithAuto(sumAutoCols)) ||
      (columns === MAX_COLUMNS_PER_ROW && sumFields > 1)
    ) {
      return this._translate('New value exceeds the maximum of {value} columns per row', {
        value: MAX_COLUMNS_PER_ROW.toString(),
      });
    }

    if (sumFields > MAX_FIELDS_PER_ROW) {
      return this._translate('Maximum {value} fields per row are allowed', { value: MAX_FIELDS_PER_ROW.toString() });
    }

    return null;
  }
}

FormLayoutValidator.$inject = ['formLayouter', 'formFieldRegistry', 'translate'];

// helper //////////////////////

// on normal screen sizes, auto columns take minimum 2 columns
function calculateMaxColumnsWithAuto(autoCols) {
  return MAX_COLUMNS_PER_ROW - autoCols * 2;
}
