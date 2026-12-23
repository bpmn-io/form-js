import CommandInterceptor from 'diagram-js/lib/command/CommandInterceptor';

/**
 * Turns a form into a multi-page form once it gets its first page:
 * the other content of the form moves into that page, keeping its rows.
 * Form actions stay at the root.
 */
export class PagingBehavior extends CommandInterceptor {
  constructor(eventBus, formFieldRegistry, formLayouter, modeling) {
    super(eventBus);

    this.postExecute(
      'formField.add',
      function (context) {
        const { formField, target } = context;

        const form = formFieldRegistry.getForm();

        if (formField.type !== 'page' || target.id !== form.id) {
          return;
        }

        const others = form.components.filter((component) => component !== formField);

        if (others.some((component) => component.type === 'page')) {
          return;
        }

        formLayouter
          .getRows(form.id)
          .map((row) =>
            row.components
              .map((id) => formFieldRegistry.get(id))
              .filter((component) => component !== formField && component.type !== 'actions'),
          )
          .filter((formFields) => formFields.length)
          .forEach((formFields) => modeling.moveFormFields(formFields, formField, { kind: 'row' }));
      },
      true,
    );
  }
}

PagingBehavior.$inject = ['eventBus', 'formFieldRegistry', 'formLayouter', 'modeling'];
