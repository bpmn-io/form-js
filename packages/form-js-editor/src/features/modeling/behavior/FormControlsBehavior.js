import CommandInterceptor from 'diagram-js/lib/command/CommandInterceptor';
import { isPagedForm } from '@bpmn-io/form-js-viewer';

export class FormControlsBehavior extends CommandInterceptor {
  constructor(eventBus, modeling, formLayouter, translate) {
    super(eventBus);

    this.postExecute(
      'formField.add',
      ({ formField, targetFormField }) => {
        if (formField.type !== 'formcontrols') {
          return;
        }

        const buttons = isPagedForm(targetFormField)
          ? [
              ['previous', translate('Previous')],
              ['next', translate('Next')],
            ]
          : [];
        buttons.push(['submit', translate('Submit')]);

        const row = formLayouter.nextRowId();

        buttons.forEach(([action, label], index) => {
          modeling.addFormField({ type: 'button', action, label, layout: { row } }, formField, index);
        });
      },
      true,
    );
  }
}

FormControlsBehavior.$inject = ['eventBus', 'modeling', 'formLayouter', 'translate'];
