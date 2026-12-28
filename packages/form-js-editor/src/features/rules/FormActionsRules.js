import RuleProvider from 'diagram-js/lib/features/rules/RuleProvider';

import { isUndefined } from 'min-dash';

const HIGH_PRIORITY = 1500;

/**
 * Rules for form actions: a form has at most one `actions` field, in the last row at its root,
 * and it contains buttons only. Other form fields go above it.
 */
export class FormActionsRules extends RuleProvider {
  /**
   * @param {import('../../core/EventBus').EventBus} eventBus
   * @param {import('../../core/FormFieldRegistry').FormFieldRegistry} formFieldRegistry
   * @param {import('@bpmn-io/form-js-viewer').FormLayouter} formLayouter
   * @param {Function} translate
   */
  constructor(eventBus, formFieldRegistry, formLayouter, translate) {
    super(eventBus);

    this._formFieldRegistry = formFieldRegistry;
    this._formLayouter = formLayouter;
    this._translate = translate;
  }

  init() {
    this.addRule('formField.add', HIGH_PRIORITY, (context) => this.canPlace(context, [context.formField]));

    this.addRule('formFields.move', HIGH_PRIORITY, (context) => this.canPlace(context, context.formFields));
  }

  /**
   * @param { { target: Object, position?: import('../modeling/Modeling').FormFieldPosition } } context
   * @param {Array<Object>} formFields
   *
   * @return {false|undefined} rejected, or left to other rules
   */
  canPlace(context, formFields) {
    const { target, position } = context;

    const form = this._formFieldRegistry.getForm();

    if (!target || !form) {
      return;
    }

    const isRoot = target.id === form.id;

    const actions = form.components.find(isActions);

    for (const formField of formFields) {
      if (isActions(formField)) {
        if (
          !isRoot ||
          formFields.length > 1 ||
          (actions && actions !== formField) ||
          !this._isLast(form, formField, position)
        ) {
          return this._reject(context, this._translate('Form actions go last at the root of a form, at most once'));
        }

        continue;
      }

      if (isActions(target) && formField.type !== 'button') {
        return this._reject(context, this._translate('Form actions can only contain buttons'));
      }

      if (isRoot && actions && !this._isAbove(form, actions, position)) {
        return this._reject(context, this._translate('Form fields go above form actions'));
      }
    }
  }

  /**
   * @return {boolean} whether only the form field itself would follow the position
   */
  _isLast(form, formField, position) {
    if (!position || (position.kind === 'row' && isUndefined(position.index))) {
      return true;
    }

    if (position.kind !== 'row') {
      return false;
    }

    return this._formLayouter
      .getRows(form.id)
      .slice(position.index)
      .every((row) => row.components.every((id) => id === formField.id));
  }

  /**
   * @return {boolean} whether the position is above the form actions, cf. `Modeling` for positions omitted
   */
  _isAbove(form, actions, position) {
    if (!position || (position.kind === 'row' && isUndefined(position.index))) {
      return true;
    }

    const actionsRowIndex = this._formLayouter.getRows(form.id).findIndex((row) => row.components.includes(actions.id));

    return position.kind === 'row' ? position.index <= actionsRowIndex : position.rowIndex < actionsRowIndex;
  }

  /**
   * @param {Object} context
   * @param {string} reason
   *
   * @return {false}
   */
  _reject(context, reason) {
    context.reason = reason;

    return false;
  }
}

FormActionsRules.$inject = ['eventBus', 'formFieldRegistry', 'formLayouter', 'translate'];

function isActions(formField) {
  return formField.type === 'actions';
}
