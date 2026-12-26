import CommandInterceptor from 'diagram-js/lib/command/CommandInterceptor';

import { getColumns, getOtherColumns, getRowFit } from '../../../core/LayoutUtil';

/**
 * Make a fixed width form field auto sized if,
 * and only if, that is necessary to fit into its row.
 */
export class AutoWidthBehavior extends CommandInterceptor {
  constructor(eventBus, modeling, formFieldRegistry) {
    super(eventBus);

    const fitsOnlyAuto = (formField, row) => {
      if (!row) {
        return false;
      }

      return getRowFit(getOtherColumns(row, formField, formFieldRegistry), getColumns(formField)) === 'auto';
    };

    // after the command handlers resolved the target
    this.preExecuted(
      'formField.add',
      function (context) {
        const { formField, targetRow } = context;

        if (fitsOnlyAuto(formField, targetRow)) {
          // not yet part of the form, so it can be changed in place
          formField.layout = { ...formField.layout, columns: null };
        }
      },
      true,
    );

    this.preExecuted(
      'formField.move',
      function (context) {
        const { formField, targetRow } = context;

        if (fitsOnlyAuto(formField, targetRow)) {
          modeling.editFormField(formField, 'layout', { ...formField.layout, columns: null });
        }
      },
      true,
    );
  }
}

AutoWidthBehavior.$inject = ['eventBus', 'modeling', 'formFieldRegistry'];
