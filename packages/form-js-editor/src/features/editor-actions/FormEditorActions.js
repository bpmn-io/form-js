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

    if (selection && modeling) {
      // @ts-ignore
      this.register('removeSelection', () => {
        const formField = selection.get();

        if (!formField || !formField._parent) {
          return false;
        }

        modeling.removeFormField(formField);

        return true;
      });
    }
  }
}

FormEditorActions.$inject = ['eventBus', 'injector'];
