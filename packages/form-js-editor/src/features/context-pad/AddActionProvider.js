import { AddBelowIcon, AddInsideIcon, AddRightIcon } from '../../render/components/icons';

const ICONS = {
  below: AddBelowIcon,
  right: AddRightIcon,
  inside: AddInsideIcon,
};

/**
 * A context pad provider that contributes actions to add a form field
 * below, right of or inside the selected one.
 *
 * Each action opens a type picker; hovering it shows where the form field gets added.
 *
 * @param {import('./FormFieldContextActions').FormFieldContextActions} formFieldContextActions
 * @param {import('../../core/EventBus').EventBus} eventBus
 * @param {import('../add-targets/AddTargets').AddTargets} addTargets
 * @param {import('../../core/FormFieldEntries').FormFieldEntries} formFieldEntries
 * @param {Function} translate
 */
export class AddActionProvider {
  constructor(formFieldContextActions, eventBus, addTargets, formFieldEntries, translate) {
    this._eventBus = eventBus;
    this._addTargets = addTargets;
    this._formFieldEntries = formFieldEntries;
    this._translate = translate;

    formFieldContextActions.registerProvider(1000, this);
  }

  /**
   * @param {Object} formField
   * @return {Object} entries
   */
  getContextPadEntries(formField) {
    const eventBus = this._eventBus;
    const translate = this._translate;

    const name = this._formFieldEntries.getLabel(formField);

    const labels = {
      below: translate('Add below “{name}”', { name }),
      right: translate('Add right of “{name}”', { name }),
      inside: translate('Add inside “{name}”', { name }),
    };

    return this._addTargets.getTargets(formField).reduce((entries, addTarget) => {
      const { id, parent, position, allowed, reason } = addTarget;

      const target = { parent, position };

      const label = labels[id];

      entries[`add-${id}`] = {
        action: (event) => {
          event.stopPropagation();

          eventBus.fire('typePicker.open', {
            anchor: event.currentTarget,
            label,
            target,
          });
        },
        title: allowed ? label : `${label}: ${reason}`,
        icon: ICONS[id],
        group: 'add',
        disabled: !allowed,
        target,
      };

      return entries;
    }, {});
  }
}

AddActionProvider.$inject = ['formFieldContextActions', 'eventBus', 'addTargets', 'formFieldEntries', 'translate'];
