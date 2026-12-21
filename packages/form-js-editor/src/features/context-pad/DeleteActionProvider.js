/**
 * A context pad provider that contributes the delete action for form fields.
 *
 * @param {import('./FormFieldContextActions').FormFieldContextActions} formFieldContextActions
 * @param {import('../modeling/Modeling').Modeling} modeling
 * @param {import('../../core/FormFieldEntries').FormFieldEntries} formFieldEntries
 */
export class DeleteActionProvider {
  constructor(formFieldContextActions, modeling, formFieldEntries, translate) {
    this._modeling = modeling;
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

    const modeling = this._modeling;
    const formFieldEntries = this._formFieldEntries;
    const translate = this._translate;

    return {
      delete: {
        action: (event) => {
          event.stopPropagation();

          modeling.removeFormField(formField);
        },
        title: getRemoveButtonTitle(formField, formFieldEntries, translate),
        icon: 'delete',
        group: 'actions',
      },
    };
  }
}

DeleteActionProvider.$inject = ['formFieldContextActions', 'modeling', 'formFieldEntries', 'translate'];

// helpers //////////

function getRemoveButtonTitle(formField, formFieldEntries, translate) {
  const entry = formFieldEntries.get(formField.type);

  if (!entry) {
    return translate('Remove form field');
  }

  return translate('Remove {label}', { label: translate(entry.label) });
}
