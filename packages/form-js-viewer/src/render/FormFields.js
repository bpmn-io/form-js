import { formFields } from './components';

export class FormFields {
  constructor() {
    this._formFields = {};

    formFields.forEach((formField) => {
      this.register(formField.config.type, formField);
    });
  }

  register(type, formField) {
    this._formFields[type] = formField;
  }

  get(type) {
    return this._formFields[type];
  }

  /**
   * @return {Array<string>} the types form fields got registered under
   */
  getTypes() {
    return Object.keys(this._formFields);
  }
}
