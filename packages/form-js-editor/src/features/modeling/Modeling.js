import { AddFormFieldHandler } from './cmd/AddFormFieldHandler';
import { EditFormFieldHandler } from './cmd/EditFormFieldHandler';
import { MoveFormFieldHandler } from './cmd/MoveFormFieldHandler';
import { MoveFormFieldsHandler } from './cmd/MoveFormFieldsHandler';
import { RemoveFormFieldHandler } from './cmd/RemoveFormFieldHandler';
import { ResizeFormFieldHandler } from './cmd/ResizeFormFieldHandler';
import { UpdateIdClaimHandler } from './cmd/UpdateIdClaimHandler';
import { UpdateKeyClaimHandler } from './cmd/UpdateKeyClaimHandler';
import { UpdatePathClaimHandler } from './cmd/UpdatePathClaimHandler';
import { UpdatePagingHandler } from './cmd/UpdatePagingHandler';

import { isNumber, isObject, isUndefined } from 'min-dash';

/**
 * Where a form field goes within its parent: as a new row, before row `index`
 * or after the last row if `index` is omitted (`kind: 'row'`); or into the
 * existing row `rowIndex`, before position `index` (`kind: 'column'`).
 *
 * @typedef { {
 *   kind: 'row',
 *   index?: number
 * } | {
 *   kind: 'column',
 *   rowIndex: number,
 *   index: number
 * } } FormFieldPosition
 */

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
      'formFields.move': MoveFormFieldsHandler,
      'formField.remove': RemoveFormFieldHandler,
      'formField.resize': ResizeFormFieldHandler,
      'id.updateClaim': UpdateIdClaimHandler,
      'key.updateClaim': UpdateKeyClaimHandler,
      'path.updateClaim': UpdatePathClaimHandler,
      'form.updatePaging': UpdatePagingHandler,
    };
  }

  /**
   * Create a form field and add it to a parent.
   *
   * @param {Object} attrs
   * @param {Object} parent
   * @param {FormFieldPosition} [position] after the last row, if omitted
   *
   * @return {Object} the created form field
   */
  addFormField(attrs, parent, position) {
    if (isNumber(position)) {
      throw new Error(
        'modeling.addFormField(attrs, parent, index) is no longer supported, ' +
          'use modeling.addFormField(attrs, parent, position) instead, see FormFieldPosition',
      );
    }

    this._assertPosition(parent, position);

    position = this._getPosition(parent, position, [attrs]);

    const formField = this._fieldFactory.create({
      ...attrs,
      _parent: parent.id,
    });

    const context = {
      formField,
      target: parent,
      position,
    };

    this._commandStack.execute('formField.add', context);

    return context.formField;
  }

  /**
   * Turn the form into a multi-page form or back into a single-page form.
   *
   * @param {boolean} paged
   */
  updatePaging(paged) {
    this._commandStack.execute('form.updatePaging', { paged });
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

  /**
   * Move a form field to a (new) parent.
   *
   * @param {Object} formField
   * @param {Object} newParent
   * @param {FormFieldPosition} [position] after the last row, if omitted
   */
  moveFormField(formField, newParent, position) {
    if (arguments.length > 3) {
      throw new Error(
        'modeling.moveFormField(formField, sourceFormField, targetFormField, sourceIndex, targetIndex, sourceRow, targetRow) ' +
          'is no longer supported, use modeling.moveFormField(formField, newParent, position) instead',
      );
    }

    this._assertPosition(newParent, position);

    position = this._getPosition(newParent, position, [formField]);

    const context = {
      formField,
      target: newParent,
      position,
    };

    this._commandStack.execute('formField.move', context);
  }

  /**
   * Move form fields together, in their order, to a (new) parent:
   * as one new row, or into an existing row. They must share a parent.
   *
   * @param {Array<Object>} formFields
   * @param {Object} newParent
   * @param {FormFieldPosition} [position] after the last row, if omitted
   */
  moveFormFields(formFields, newParent, position) {
    this._assertPosition(newParent, position);

    position = this._getPosition(newParent, position, formFields);

    const context = {
      formFields,
      target: newParent,
      position,
    };

    this._commandStack.execute('formFields.move', context);
  }

  /**
   * Resize a form field. Set `columns` to `null` to make it auto sized.
   *
   * Pass the dragged `edge` as a hint to adjust its row neighbors, too,
   * in a single step.
   *
   * @param {Object} formField
   * @param {number|null} columns
   * @param { { edge?: 'left'|'right' } } [hints]
   */
  resizeFormField(formField, columns, hints = {}) {
    this._commandStack.execute('formField.resize', { formField, columns, hints });
  }

  /**
   * Form fields added to the end of a form go above its form actions, which stay last.
   *
   * @param {Object} parent
   * @param {FormFieldPosition|undefined} position
   * @param {Array<Object>} formFields
   *
   * @return {FormFieldPosition|undefined}
   */
  _getPosition(parent, position, formFields) {
    if (parent._parent || (position && !isUndefined(position.index)) || formFields.some(isActions)) {
      return position;
    }

    const actions = (parent.components || []).find(isActions);

    if (!actions) {
      return position;
    }

    return {
      kind: 'row',
      index: this._formLayouter.getRows(parent.id).findIndex((row) => row.components.includes(actions.id)),
    };
  }

  /**
   * Ensure a position exists within the given parent before executing a command,
   * so that command handlers can rely on it.
   *
   * @param {Object} parent
   * @param {FormFieldPosition} [position]
   */
  _assertPosition(parent, position) {
    if (!position) {
      return;
    }

    const rows = this._formLayouter.getRows(parent.id);

    if (position.kind === 'row' && (isUndefined(position.index) || isInRange(position.index, rows.length))) {
      return;
    }

    const row = position.kind === 'column' && rows[position.rowIndex];

    if (row && isInRange(position.index, row.components.length)) {
      return;
    }

    throw new Error(`position <${JSON.stringify(position)}> does not exist in <${parent.id}>`);
  }

  /**
   * Remove a form field from its parent.
   *
   * @param {Object} formField
   */
  removeFormField(formField) {
    if (arguments.length > 1) {
      throw new Error(
        'modeling.removeFormField(formField, sourceFormField, sourceIndex) ' +
          'is no longer supported, use modeling.removeFormField(formField) instead',
      );
    }

    const context = {
      formField,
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

// helpers //////

function isInRange(index, max) {
  return Number.isInteger(index) && index >= 0 && index <= max;
}

function isActions(formField) {
  return formField.type === 'actions';
}
