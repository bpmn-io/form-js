import EditorActions from 'diagram-js/lib/features/editor-actions/EditorActions';

export class FormEditorActions extends EditorActions {
  constructor(eventBus, injector) {
    super(eventBus, injector);

    eventBus.on('form.init', () => {
      this._registerDefaultActions(injector);

      eventBus.fire('editorActions.init', {
        editorActions: this,
      });
    });
  }

  _registerDefaultActions(injector) {
    const commandStack = injector.get('commandStack', false),
      formFieldRegistry = injector.get('formFieldRegistry', false),
      selection = injector.get('selection', false),
      modeling = injector.get('modeling', false);

    if (commandStack) {
      // @ts-ignore
      this.register('undo', () => {
        commandStack.undo();
      });

      // @ts-ignore
      this.register('redo', () => {
        commandStack.redo();
      });
    }

    if (formFieldRegistry && selection) {
      // @ts-ignore
      this.register('selectFormField', (options = {}) => {
        const { id } = options;

        if (!id) {
          return;
        }

        const formField = formFieldRegistry.get(id);

        if (formField) {
          selection.set(formField);
        }
      });
    }

    if (formFieldRegistry && selection && modeling) {
      // @ts-ignore
      this.register('removeSelection', () => {
        const formField = selection.get();

        if (!formField || !formField._parent) {
          return false;
        }

        const next = getNextSelection(formField, formFieldRegistry);

        modeling.removeFormField(formField);

        selection.set(next);

        return true;
      });
    }
  }
}

FormEditorActions.$inject = ['eventBus', 'injector'];

// helpers //////////

/**
 * @param {Object} formField
 * @param {import('../../core/FormFieldRegistry').FormFieldRegistry} formFieldRegistry
 *
 * @return {Object} the next sibling, else the previous one, else the parent
 */
function getNextSelection(formField, formFieldRegistry) {
  const parent = formFieldRegistry.get(formField._parent);

  const { components } = parent;

  const index = components.indexOf(formField);

  return components[index + 1] || components[index - 1] || parent;
}
