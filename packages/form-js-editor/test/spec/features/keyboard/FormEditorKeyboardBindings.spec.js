import { expect } from 'chai';
import * as sinon from 'sinon';
import { bootstrapFormEditor, getFormEditor, inject } from 'test/TestHelper';

import { EditorActionsModule } from 'src/features/editor-actions';
import { FormEditorKeyboardModule } from 'src/features/keyboard';
import { ModelingModule } from 'src/features/modeling';
import { SelectionModule } from 'src/features/selection';

import { createKeyEvent } from 'diagram-js/test/util/KeyEvents';

import { KEYS_REDO, KEYS_UNDO } from 'diagram-js/lib/features/keyboard/KeyboardBindings';

import schema from '../../form.json';

describe('features/editor-actions', function () {
  beforeEach(
    bootstrapFormEditor(schema, {
      modules: [ModelingModule, SelectionModule, EditorActionsModule, FormEditorKeyboardModule],
    }),
  );

  afterEach(function () {
    getFormEditor().destroy();
  });

  KEYS_UNDO.forEach((key) => {
    it('should undo', inject(function (keyboard, editorActions) {
      // given
      const undoSpy = sinon.spy(editorActions, 'trigger');

      const event = createKeyEvent(key, {
        ctrlKey: true,
        shiftKey: false,
      });

      // when
      keyboard._keyHandler(event);

      // then
      expect(undoSpy).to.have.been.calledWith('undo');
    }));
  });

  KEYS_REDO.forEach((key) => {
    it('should redo', inject(function (keyboard, editorActions) {
      // given
      const redoSpy = sinon.spy(editorActions, 'trigger');

      const event = createKeyEvent(key, {
        ctrlKey: true,
        shiftKey: false,
      });

      // when
      keyboard._keyHandler(event);

      // then
      expect(redoSpy).to.have.been.calledWith('redo');
    }));
  });

  it('should undo/redo when focused on input', inject(function (formEditor, keyboard, editorActions) {
    // given
    const spy = sinon.spy(editorActions, 'trigger');

    const container = formEditor._container;
    const inputField = document.createElement('input');

    container.appendChild(inputField);

    // when
    // select all
    keyboard._keyHandler({ key: 'a', ctrlKey: true, target: inputField });

    // then
    expect(spy).to.not.have.been.called;

    // when
    // undo/redo
    keyboard._keyHandler({ key: 'z', ctrlKey: true, target: inputField, preventDefault: () => {} });
    keyboard._keyHandler({ key: 'y', ctrlKey: true, target: inputField, preventDefault: () => {} });

    // then
    expect(spy).to.have.been.called.calledTwice;
  }));

  ['Delete', 'Backspace'].forEach((key) => {
    it(`should remove selection on <${key}>`, inject(function (keyboard, editorActions) {
      // given
      const triggerSpy = sinon.stub(editorActions, 'trigger');

      const event = createKeyEvent(key);

      // when
      keyboard._keyHandler(event);

      // then
      expect(triggerSpy).to.have.been.calledWith('removeSelection');
    }));
  });

  it('should NOT remove selection when focused on input', inject(function (formEditor, keyboard, editorActions) {
    // given
    const triggerSpy = sinon.stub(editorActions, 'trigger');

    const inputField = document.createElement('input');

    formEditor._container.appendChild(inputField);

    // when
    keyboard._keyHandler({ key: 'Delete', target: inputField, preventDefault: () => {} });

    // then
    expect(triggerSpy).not.to.have.been.called;
  }));

  it('should NOT remove selection when focused outside of the form', inject(function (
    formEditor,
    keyboard,
    editorActions,
  ) {
    // given
    const triggerSpy = sinon.stub(editorActions, 'trigger');

    const button = document.createElement('button');

    formEditor._container.appendChild(button);

    // when
    keyboard._keyHandler({ key: 'Delete', target: button, preventDefault: () => {} });

    // then
    expect(triggerSpy).not.to.have.been.called;
  }));

  it('should remove selection when focused on form field', inject(function (formEditor, keyboard, editorActions) {
    // given
    const triggerSpy = sinon.stub(editorActions, 'trigger');

    const formField = formEditor._container.querySelector('.fjs-form-container .fjs-editor-field');

    // when
    keyboard._keyHandler({ key: 'Delete', target: formField, preventDefault: () => {} });

    // then
    expect(triggerSpy).to.have.been.calledWith('removeSelection');
  }));

  it('should NOT prevent default if nothing was removed', inject(function (keyboard, selection) {
    // given
    selection.clear();

    const event = createKeyEvent('Delete');

    const preventDefaultSpy = sinon.spy(event, 'preventDefault');

    // when
    keyboard._keyHandler(event);

    // then
    expect(preventDefaultSpy).not.to.have.been.called;
  }));
});
