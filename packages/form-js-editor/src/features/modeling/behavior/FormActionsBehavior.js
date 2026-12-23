import CommandInterceptor from 'diagram-js/lib/command/CommandInterceptor';

import { isPagedForm } from '@bpmn-io/form-js-viewer';

const LABELS = {
  previous: 'Back',
  next: 'Next',
  submit: 'Submit',
};

/**
 * Starts new form actions with the buttons the form offers by default:
 * _Back_, _Next_ and _Submit_ on multi-page forms, _Submit_ otherwise.
 */
export class FormActionsBehavior extends CommandInterceptor {
  constructor(eventBus, formFieldRegistry, modeling, translate) {
    super(eventBus);

    this.postExecute(
      'formField.add',
      function (context) {
        const { formField } = context;

        if (formField.type !== 'actions' || formField.components.length) {
          return;
        }

        const actions = [...(isPagedForm(formFieldRegistry.getForm()) ? ['previous', 'next'] : []), 'submit'];

        actions.forEach((action, index) => {
          modeling.addFormField(
            { type: 'button', action, label: translate(LABELS[action]) },
            formField,
            index ? { kind: 'column', rowIndex: 0, index } : undefined,
          );
        });
      },
      true,
    );
  }
}

FormActionsBehavior.$inject = ['eventBus', 'formFieldRegistry', 'modeling', 'translate'];
