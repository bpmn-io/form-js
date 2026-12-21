import { collectPaletteEntries } from '../palette/components/Palette';

/**
 * A context pad provider that contributes the delete action for form fields.
 *
 * @param {import('./FormFieldContextActions').FormFieldContextActions} formFieldContextActions
 * @param {import('../modeling/Modeling').Modeling} modeling
 * @param {import('../../render/EditorFormFields').EditorFormFields} formFields
 */
export class DeleteActionProvider {
  constructor(formFieldContextActions, modeling, formFields, translate) {
    this._modeling = modeling;
    this._formFields = formFields;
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
    const formFields = this._formFields;
    const translate = this._translate;

    return {
      delete: {
        action: (event) => {
          event.stopPropagation();

          modeling.removeFormField(formField);
        },
        title: getRemoveButtonTitle(formField, formFields, translate),
        icon: 'delete',
        group: 'actions',
      },
    };
  }
}

DeleteActionProvider.$inject = ['formFieldContextActions', 'modeling', 'formFields', 'translate'];

// helpers //////////

function findPaletteEntry(type, formFields) {
  return collectPaletteEntries(formFields).find((entry) => entry.type === type);
}

function getRemoveButtonTitle(formField, formFields, translate) {
  const entry = findPaletteEntry(formField.type, formFields);

  if (!entry) {
    return translate('Remove form field');
  }

  return translate('Remove {label}', { label: translate(entry.label) });
}
