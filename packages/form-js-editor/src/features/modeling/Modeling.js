import { AddFormFieldHandler } from './cmd/AddFormFieldHandler';
import { EditFormFieldHandler } from './cmd/EditFormFieldHandler';
import { MoveFormFieldHandler } from './cmd/MoveFormFieldHandler';
import { RemoveFormFieldHandler } from './cmd/RemoveFormFieldHandler';
import { UpdateIdClaimHandler } from './cmd/UpdateIdClaimHandler';
import { UpdateKeyClaimHandler } from './cmd/UpdateKeyClaimHandler';
import { UpdatePathClaimHandler } from './cmd/UpdatePathClaimHandler';
import { UpdatePagingHandler } from './cmd/UpdatePagingHandler';
import { validatePaging } from './validatePaging';

import { isObject } from 'min-dash';

export class Modeling {
  constructor(commandStack, eventBus, formEditor, formFieldRegistry, fieldFactory, formLayouter) {
    this._commandStack = commandStack;
    this._formEditor = formEditor;
    this._formFieldRegistry = formFieldRegistry;
    this._fieldFactory = fieldFactory;
    this._formLayouter = formLayouter;

    eventBus.on('form.init', () => {
      this.registerHandlers();
    });
  }

  registerHandlers() {
    Object.entries(this.getHandlers()).forEach(([id, handler]) => {
      this._commandStack.registerHandler(id, handler);
    });
  }

  getHandlers() {
    return {
      'formField.add': AddFormFieldHandler,
      'formField.edit': EditFormFieldHandler,
      'formField.move': MoveFormFieldHandler,
      'formField.remove': RemoveFormFieldHandler,
      'id.updateClaim': UpdateIdClaimHandler,
      'key.updateClaim': UpdateKeyClaimHandler,
      'path.updateClaim': UpdatePathClaimHandler,
      'form.updatePaging': UpdatePagingHandler,
    };
  }

  /**
   * Turn the form into a multi-page form or back into a single-page form.
   *
   * @param {boolean} paged
   */
  updatePaging(paged) {
    this._commandStack.execute('form.updatePaging', { paged });
  }

  addFormField(attrs, targetFormField, targetIndex, converting = false) {
    const row = attrs.layout?.row && this._formLayouter.getRow(attrs.layout.row);

    this._validatePlacement(attrs.type, targetFormField, !!row, converting, { row });

    const formField = this._fieldFactory.create(attrs);

    const context = {
      formField,
      targetFormField,
      targetIndex:
        attrs.type === 'formcontrols'
          ? targetFormField.components.length
          : beforeControls(targetFormField, targetIndex),
    };

    this._commandStack.execute('formField.add', context);

    return formField;
  }

  editFormField(formField, properties, value) {
    if (!isObject(properties)) {
      properties = {
        [properties]: value,
      };
    }

    const context = {
      formField,
      properties,
    };

    this._commandStack.execute('formField.edit', context);
  }

  moveFormField(
    formField,
    sourceFormField,
    targetFormField,
    sourceIndex,
    targetIndex,
    sourceRow,
    targetRow,
    converting = false,
  ) {
    this._validatePlacement(formField.type, targetFormField, !!targetRow && targetRow !== sourceRow, converting, {
      row: targetRow,
      ...(formField.type === 'formcontrols' && { moving: true, before: targetIndex < sourceIndex }),
    });

    const context = {
      formField,
      sourceFormField,
      targetFormField,
      sourceIndex,
      targetIndex: beforeControls(targetFormField, targetIndex),
      sourceRow,
      targetRow,
    };

    this._commandStack.execute('formField.move', context);
  }

  _validatePlacement(type, parent, intoRow, converting, placement) {
    const error = validatePaging(this._formFieldRegistry.getForm(), [type], parent, intoRow, converting, placement);

    if (error) {
      throw new Error(error);
    }
  }

  removeFormField(formField, sourceFormField, sourceIndex) {
    const context = {
      formField,
      sourceFormField,
      sourceIndex,
    };

    this._commandStack.execute('formField.remove', context);
  }

  claimId(formField, id) {
    const context = {
      formField,
      id,
      claiming: true,
    };

    this._commandStack.execute('id.updateClaim', context);
  }

  unclaimId(formField, id) {
    const context = {
      formField,
      id,
      claiming: false,
    };

    this._commandStack.execute('id.updateClaim', context);
  }

  claimKey(formField, key) {
    const context = {
      formField,
      key,
      claiming: true,
    };

    this._commandStack.execute('key.updateClaim', context);
  }

  unclaimKey(formField, key) {
    const context = {
      formField,
      key,
      claiming: false,
    };

    this._commandStack.execute('key.updateClaim', context);
  }

  claimPath(formField, path) {
    const context = {
      formField,
      path,
      claiming: true,
    };

    this._commandStack.execute('path.updateClaim', context);
  }

  unclaimPath(formField, path) {
    const context = {
      formField,
      path,
      claiming: false,
    };

    this._commandStack.execute('path.updateClaim', context);
  }
}

Modeling.$inject = ['commandStack', 'eventBus', 'formEditor', 'formFieldRegistry', 'fieldFactory', 'formLayouter'];

function beforeControls(parent, index) {
  return parent.components.at(-1)?.type === 'formcontrols' ? Math.min(index, parent.components.length - 1) : index;
}
