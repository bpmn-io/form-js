/**
 * Keeps the selection valid: removing the selected form field selects the form.
 *
 * Modeling never selects; interactions select what they create.
 */
export class SelectionBehavior {
  constructor(eventBus, selection) {
    eventBus.on('formField.remove', ({ formField }) => {
      if (selection.isSelected(formField)) {
        selection.clear();
      }
    });
  }
}

SelectionBehavior.$inject = ['eventBus', 'selection'];
