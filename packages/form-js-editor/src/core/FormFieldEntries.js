/**
 * @typedef { import('@bpmn-io/form-js-viewer').FormFields } FormFields
 *
 * @typedef { {
 *  label: string,
 *  type: string,
 *  group: ('basic-input'|'selection'|'presentation'|'container'|'action'),
 *  search?: string[],
 *  icon: Function,
 *  iconUrl: string
 * } } FormFieldEntry
 */

/**
 * The types of form fields that can be added, as offered by the palette.
 */
export class FormFieldEntries {
  /**
   * @param {FormFields} formFields
   * @param {Function} translate
   */
  constructor(formFields, translate) {
    this._formFields = formFields;
    this._translate = translate;
  }

  /**
   * @return {Array<FormFieldEntry>}
   */
  getAll() {
    return this._formFields
      .getTypes()
      .filter((type) => type !== 'default')
      .map((type) => getEntry(type, this._formFields.get(type)));
  }

  /**
   * @param {string} type
   *
   * @return {FormFieldEntry|null}
   */
  get(type) {
    const formField = this._formFields.get(type);

    return formField ? getEntry(type, formField) : null;
  }

  /**
   * @param {Object} formField
   *
   * @return {string} a human readable name of the form field
   */
  getLabel(formField) {
    const translate = this._translate;

    if (!formField._parent) {
      return translate('Form');
    }

    if (formField.label) {
      return formField.label;
    }

    const entry = this.get(formField.type);

    return entry && entry.label ? translate(entry.label) : formField.type;
  }
}

FormFieldEntries.$inject = ['formFields', 'translate'];

// helpers //////////

function getEntry(type, formField) {
  const { config: fieldConfig } = formField;

  return {
    // fieldConfig.label is used to maintain backwards compatibility with custom form fields
    label: fieldConfig.name || fieldConfig.label,
    type,
    group: fieldConfig.group,
    search: fieldConfig.search,
    icon: fieldConfig.icon,
    iconUrl: fieldConfig.iconUrl,
  };
}
