import { DeleteIcon } from '../../render/components/icons';

/**
 * A context pad provider that contributes the delete action for form fields.
 *
 * @param {import('./FormFieldContextActions').FormFieldContextActions} formFieldContextActions
 * @param {import('../editor-actions/FormEditorActions').FormEditorActions} editorActions
 * @param {import('../../core/FormFieldEntries').FormFieldEntries} formFieldEntries
 */
export class DeleteActionProvider {
  constructor(formFieldContextActions, editorActions, formFieldEntries, translate) {
    this._editorActions = editorActions;
    this._formFieldEntries = formFieldEntries;
    this._translate = translate;

    formFieldContextActions.registerProvider(500, this);
  }

  /**
   * @param {Object} formField
   * @return {Object} entries
   */
  getContextPadEntries(formField) {
    if (formField.type === 'default') {
      return {};
    }

    const editorActions = this._editorActions;
    const formFieldEntries = this._formFieldEntries;
    const translate = this._translate;

    return {
      delete: {
        action: (event) => {
          event.stopPropagation();

          // the context pad shows for the selected form field only
          editorActions.trigger('removeSelection');
        },
        title: getRemoveButtonTitle(formField, formFieldEntries, translate),
        icon: DeleteIcon,
        group: 'actions',
      },
    };
  }
}

DeleteActionProvider.$inject = ['formFieldContextActions', 'editorActions', 'formFieldEntries', 'translate'];

// helpers //////////

function getRemoveButtonTitle(formField, formFieldEntries, translate) {
  const entry = formFieldEntries.get(formField.type);

  if (!entry) {
    return translate('Remove form field');
  }

  return translate('Remove {label}', { label: translate(entry.label) });
}
