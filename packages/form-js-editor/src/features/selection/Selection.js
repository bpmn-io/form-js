export class Selection {
  constructor(eventBus) {
    this._eventBus = eventBus;
    this._selection = null;

    eventBus.on('form.clear', () => this.clear());
  }

  /**
   * @return {Object|null} the selected form field, or `null` if the form is selected
   */
  get() {
    return this._selection;
  }

  /**
   * Select a form field. Selecting the form clears the selection,
   * as nothing selected means the form is selected.
   *
   * @param {Object|null} formField
   */
  set(formField) {
    const selection = formField && formField._parent ? formField : null;

    if (this._selection === selection) {
      return;
    }

    this._selection = selection;

    this._eventBus.fire('selection.changed', {
      selection: this._selection,
    });
  }

  toggle(selection) {
    const newSelection = this._selection === selection ? null : selection;

    this.set(newSelection);
  }

  clear() {
    this.set(null);
  }

  isSelected(formField) {
    return this._selection === formField;
  }
}

Selection.$inject = ['eventBus'];
