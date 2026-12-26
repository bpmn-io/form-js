import { getColumns, resizeColumns } from '../../../core/LayoutUtil';

/**
 * Resizes a form field. Resizing via an edge adjusts its row neighbors, too.
 */
export class ResizeFormFieldHandler {
  /**
   * @constructor
   * @param { import('../Modeling').Modeling } modeling
   * @param { import('@bpmn-io/form-js-viewer').FormLayouter } formLayouter
   * @param { import('../../../core/FormFieldRegistry').FormFieldRegistry } formFieldRegistry
   */
  constructor(modeling, formLayouter, formFieldRegistry) {
    this._modeling = modeling;
    this._formLayouter = formLayouter;
    this._formFieldRegistry = formFieldRegistry;
  }

  preExecute(context) {
    const { formField, columns, hints = {} } = context;

    const row = this._formLayouter.getRowForField(formField);

    if (!hints.edge || !row) {
      return this._setColumns(formField, columns);
    }

    const fields = row.components.map((id) => this._formFieldRegistry.get(id));

    const newColumns = resizeColumns(fields.map(getColumns), fields.indexOf(formField), columns, hints.edge);

    fields.forEach((field, index) => {
      if (newColumns[index] !== getColumns(field)) {
        this._setColumns(field, newColumns[index]);
      }
    });
  }

  _setColumns(formField, columns) {
    this._modeling.editFormField(formField, 'layout', { ...formField.layout, columns });
  }
}

ResizeFormFieldHandler.$inject = ['modeling', 'formLayouter', 'formFieldRegistry'];
