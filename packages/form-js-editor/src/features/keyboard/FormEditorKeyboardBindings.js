import { isKey, isUndo, isRedo } from 'diagram-js/lib/features/keyboard/KeyboardUtil';

const LOW_PRIORITY = 500;

export class FormEditorKeyboardBindings {
  constructor(eventBus, keyboard) {
    eventBus.on('editorActions.init', LOW_PRIORITY, (event) => {
      const { editorActions } = event;

      this.registerBindings(keyboard, editorActions);
    });
  }

  registerBindings(keyboard, editorActions) {
    function addListener(action, fn) {
      if (editorActions.isRegistered(action)) {
        keyboard.addListener(fn);
      }
    }

    // undo
    // (CTRL|CMD) + Z
    addListener('undo', (context) => {
      const { keyEvent } = context;

      if (isUndo(keyEvent)) {
        editorActions.trigger('undo');

        return true;
      }
    });

    // redo
    // CTRL + Y
    // CMD + SHIFT + Z
    addListener('redo', (context) => {
      const { keyEvent } = context;

      if (isRedo(keyEvent)) {
        editorActions.trigger('redo');

        return true;
      }
    });

    // remove selection
    // DEL | BACKSPACE
    addListener('removeSelection', (context) => {
      const { keyEvent } = context;

      if (isKey(['Delete', 'Del', 'Backspace'], keyEvent) && isFormTarget(keyEvent.target)) {
        return editorActions.trigger('removeSelection');
      }
    });
  }
}

FormEditorKeyboardBindings.$inject = ['eventBus', 'keyboard'];

/**
 * Check whether a key event targets the form, rather than an input or
 * another part of the editor, such as the palette or the properties panel.
 *
 * @param {Element} target
 *
 * @return {boolean}
 */
function isFormTarget(target) {
  if (!target || !target.closest) {
    return true;
  }

  return (
    !!target.closest('.fjs-form-container') &&
    !target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"]), .cm-editor')
  );
}
