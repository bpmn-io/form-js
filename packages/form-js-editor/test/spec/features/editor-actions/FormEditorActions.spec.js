import { expect } from 'chai';
import { bootstrapFormEditor, getFormEditor, inject } from 'test/TestHelper';

import { EditorActionsModule } from 'src/features/editor-actions';
import { ModelingModule } from 'src/features/modeling';
import { SelectionModule } from 'src/features/selection';

import schema from '../../form.json';

describe('features/editor-actions', function () {
  let formFieldsLength;

  beforeEach(
    bootstrapFormEditor(schema, {
      modules: [EditorActionsModule, ModelingModule, SelectionModule],
    }),
  );

  beforeEach(inject(function (formFieldRegistry, modeling) {
    formFieldsLength = formFieldRegistry.getAll().length;

    const targetIndex = 0;

    const formField = {
      id: 'foo',
      type: 'button',
    };

    const parent = formFieldRegistry.get('Form_1');

    modeling.addFormField(formField, parent, { kind: 'row', index: targetIndex });
  }));

  afterEach(function () {
    getFormEditor().destroy();
  });

  it('should undo', inject(function (editorActions, formFieldRegistry) {
    // when
    editorActions.trigger('undo');

    // then
    expect(formFieldRegistry.get('foo')).not.to.exist;
    expect(formFieldRegistry.getAll()).to.have.length(formFieldsLength);
  }));

  it('should redo', inject(function (editorActions, formFieldRegistry) {
    // when
    editorActions.trigger('undo');
    editorActions.trigger('redo');

    // then
    expect(formFieldRegistry.get('foo')).to.exist;
    expect(formFieldRegistry.getAll()).to.have.length(formFieldsLength + 1);
  }));

  it('should select form field', inject(function (editorActions, formFieldRegistry, selection) {
    // given
    const formField = formFieldRegistry.get('Text_1');

    // when
    editorActions.trigger('selectFormField', { id: 'Text_1' });

    // then
    expect(selection.get()).to.equal(formField);
  }));

  describe('removeSelection', function () {
    it('should remove selected form field', inject(function (editorActions, formFieldRegistry, selection) {
      // given
      selection.set(formFieldRegistry.get('Text_1'));

      // when
      const removed = editorActions.trigger('removeSelection');

      // then
      expect(removed).to.be.true;
      expect(formFieldRegistry.get('Text_1')).not.to.exist;
    }));

    it('should select next form field', inject(function (editorActions, formFieldRegistry, selection) {
      // given
      selection.set(formFieldRegistry.get('Text_1'));

      // when
      editorActions.trigger('removeSelection');

      // then
      expect(selection.get()).to.equal(formFieldRegistry.get('Html_1'));
    }));

    it('should select previous form field', inject(function (editorActions, formFieldRegistry, selection) {
      // given
      selection.set(formFieldRegistry.get('Button_2'));

      // when
      editorActions.trigger('removeSelection');

      // then
      expect(selection.get()).to.equal(formFieldRegistry.get('Button_1'));
    }));

    it('should select parent', inject(function (editorActions, formFieldRegistry, modeling, selection) {
      // given
      modeling.removeFormField(formFieldRegistry.get('GroupTextfield_2'));

      selection.set(formFieldRegistry.get('GroupTextfield_1'));

      // when
      editorActions.trigger('removeSelection');

      // then
      expect(selection.get()).to.equal(formFieldRegistry.get('Group_1'));
    }));

    it('should select form', inject(function (editorActions, formFieldRegistry, modeling, selection) {
      // given
      const form = formFieldRegistry.getForm();

      [...form.components].slice(1).forEach((formField) => modeling.removeFormField(formField));

      selection.set(form.components[0]);

      // when
      editorActions.trigger('removeSelection');

      // then
      // the form is selected
      expect(form.components).to.be.empty;
      expect(selection.get()).to.be.null;
    }));

    it('should NOT remove form', inject(function (editorActions, formFieldRegistry, selection) {
      // given
      selection.set(formFieldRegistry.get('Form_1'));

      // when
      const removed = editorActions.trigger('removeSelection');

      // then
      expect(removed).to.be.false;
      expect(formFieldRegistry.get('Form_1')).to.exist;
    }));
  });
});
