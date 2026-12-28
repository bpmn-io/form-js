import { expect } from 'chai';
import { bootstrapFormEditor, inject } from '../../../../TestHelper';

import schema from '../../rules/FormRules.form.json';

describe('features/modeling - AutoWidthBehavior', function () {
  beforeEach(bootstrapFormEditor(schema));

  function moveToRow(formFieldId, rowId) {
    return inject(function (formFieldRegistry, formLayouter, modeling) {
      const formField = formFieldRegistry.get(formFieldId);
      const parent = formFieldRegistry.get(formField._parent);

      const rowIndex = formLayouter.getRows(parent.id).findIndex((row) => row.id === rowId);

      return modeling.moveFormField(formField, parent, { kind: 'column', rowIndex, index: 0 });
    });
  }

  it('should make field auto sized if it does not fit', function () {
    // when
    moveToRow('Checkbox_1', 'Row_4')();

    // then
    return inject(function (formFieldRegistry) {
      expect(formFieldRegistry.get('Checkbox_1').layout).to.eql({ row: 'Row_4', columns: null });
    })();
  });

  it('should make added field auto sized if it does not fit', inject(function (
    formFieldRegistry,
    formLayouter,
    modeling,
  ) {
    // given
    const parent = formFieldRegistry.get(formFieldRegistry.get('Textfield_2')._parent);

    const rowIndex = formLayouter.getRows(parent.id).findIndex((row) => row.id === 'Row_4');

    // when
    const formField = modeling.addFormField({ type: 'textfield', layout: { columns: 16 } }, parent, {
      kind: 'column',
      rowIndex,
      index: 0,
    });

    // then
    expect(formField.layout).to.eql({ row: 'Row_4', columns: null });
  }));

  it('should make form fields moved together auto sized if they do not fit', inject(function (
    formFieldRegistry,
    formLayouter,
    modeling,
  ) {
    // given
    const formFields = [formFieldRegistry.get('Textfield_2'), formFieldRegistry.get('Textarea_1')];

    const parent = formFieldRegistry.getForm();

    const rowIndex = formLayouter.getRows(parent.id).findIndex((row) => row.id === 'Row_4');

    // when
    modeling.moveFormFields(formFields, parent, { kind: 'column', rowIndex, index: 0 });

    // then
    expect(formFieldRegistry.get('Textfield_2').layout).to.eql({ row: 'Row_4', columns: 6 });
    expect(formFieldRegistry.get('Textarea_1').layout).to.eql({ row: 'Row_4', columns: null });
  }));

  it('should keep width if field fits', function () {
    // when
    moveToRow('Textfield_2', 'Row_4')();

    // then
    return inject(function (formFieldRegistry) {
      expect(formFieldRegistry.get('Textfield_2').layout).to.eql({ row: 'Row_4', columns: 6 });
    })();
  });

  it('should undo', inject(function (commandStack, formFieldRegistry) {
    // given
    moveToRow('Checkbox_1', 'Row_4')();

    // when
    commandStack.undo();

    // then
    expect(formFieldRegistry.get('Checkbox_1').layout).to.eql({ row: 'Row_2', columns: 16 });
  }));
});
