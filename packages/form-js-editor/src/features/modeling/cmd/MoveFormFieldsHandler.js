/**
 * Move form fields together, in their order, to a position within a (new) parent:
 * as a new row, or into an existing row.
 *
 * Composed of one `formField.move` per form field.
 */
export class MoveFormFieldsHandler {
  /**
   * @constructor
   * @param { import('../Modeling').Modeling } modeling
   * @param { import('@bpmn-io/form-js-viewer').FormLayouter } formLayouter
   */
  constructor(modeling, formLayouter) {
    this._modeling = modeling;
    this._formLayouter = formLayouter;
  }

  postExecute(context) {
    const { formFields, target, position } = context;

    formFields.reduce((previous, formField) => {
      if (!previous) {
        this._modeling.moveFormField(formField, target, position);
      } else {
        // the layout is up to date after each move
        const { rowIndex, index } = this._formLayouter.getPosition(previous);

        this._modeling.moveFormField(formField, target, { kind: 'column', rowIndex, index: index + 1 });
      }

      return formField;
    }, null);
  }
}

MoveFormFieldsHandler.$inject = ['modeling', 'formLayouter'];
