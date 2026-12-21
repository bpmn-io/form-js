import { get } from 'min-dash';

import { arrayAdd, arrayRemove, updatePath, getTargetPosition } from './Util';

export class AddFormFieldHandler {
  /**
   * @constructor
   * @param { import('../../../FormEditor').FormEditor } formEditor
   * @param { import('../../../core/FormFieldRegistry').FormFieldRegistry } formFieldRegistry
   * @param { import('@bpmn-io/form-js-viewer').FormLayouter } formLayouter
   */
  constructor(formEditor, formFieldRegistry, formLayouter) {
    this._formEditor = formEditor;
    this._formFieldRegistry = formFieldRegistry;
    this._formLayouter = formLayouter;
  }

  preExecute(context) {
    const { formField, target: targetFormField, position: targetPosition } = context;

    const position = getTargetPosition(targetPosition, targetFormField, this._formLayouter.getRows(targetFormField.id));

    const { targetIndex, targetRow } = position;

    // not yet part of the form, so it can be changed in place
    formField.layout = {
      columns: null,
      ...formField.layout,
      row: targetRow ? targetRow.id : this._formLayouter.nextRowId(),
    };

    Object.assign(context, { targetFormField, targetIndex, targetRow });
  }

  execute(context) {
    const { formField, targetFormField, targetIndex } = context;

    const { schema } = this._formEditor._getState();

    const targetPath = [...targetFormField._path, 'components'];

    formField._parent = targetFormField.id;

    // (1) Add new form field
    arrayAdd(get(schema, targetPath), targetIndex, formField);

    // (2) Update internal paths of new form field and its siblings (and their children)
    get(schema, targetPath).forEach((formField, index) => updatePath(this._formFieldRegistry, formField, index));

    // (3) Add new form field to form field registry
    this._formFieldRegistry.add(formField);

    // TODO: Create updater/change support that automatically updates paths and schema on command execution
    this._formEditor._setState({ schema });
  }

  revert(context) {
    const { formField, targetFormField, targetIndex } = context;

    const { schema } = this._formEditor._getState();

    const targetPath = [...targetFormField._path, 'components'];

    // (1) Remove new form field
    arrayRemove(get(schema, targetPath), targetIndex);

    // (2) Update internal paths of new form field and its siblings (and their children)
    get(schema, targetPath).forEach((formField, index) => updatePath(this._formFieldRegistry, formField, index));

    // (3) Remove new form field from form field registry
    this._formFieldRegistry.remove(formField);

    // TODO: Create updater/change support that automatically updates paths and schema on command execution
    this._formEditor._setState({ schema });
  }
}

AddFormFieldHandler.$inject = ['formEditor', 'formFieldRegistry', 'formLayouter'];
