import RuleProvider from 'diagram-js/lib/features/rules/RuleProvider';

import { isPagedForm } from '@bpmn-io/form-js-viewer';

const HIGH_PRIORITY = 1500;

/**
 * Rules for multi-page forms: pages go into rows of their own at the root of a form,
 * and the root of a multi-page form contains nothing but pages, and its form actions.
 *
 * The first page encloses the form content, cf. `PagingBehavior`: it is added
 * to the form as a whole, never at a position.
 */
export class PagingRules extends RuleProvider {
  /**
   * @param {import('../../core/EventBus').EventBus} eventBus
   * @param {import('../../core/FormFieldRegistry').FormFieldRegistry} formFieldRegistry
   * @param {Function} translate
   */
  constructor(eventBus, formFieldRegistry, translate) {
    super(eventBus);

    this._formFieldRegistry = formFieldRegistry;
    this._translate = translate;
  }

  init() {
    this.addRule('formField.add', HIGH_PRIORITY, (context) => this.canPlace(context, [context.formField]));

    this.addRule('formFields.move', HIGH_PRIORITY, (context) => this.canPlace(context, context.formFields));
  }

  /**
   * @param { { target: Object, position?: import('../modeling/Modeling').FormFieldPosition } } context
   * @param {Array<{ type: string }>} formFields
   *
   * @return {false|undefined} rejected, or left to other rules
   */
  canPlace(context, formFields) {
    const { target, position } = context;

    const form = this._formFieldRegistry.getForm();

    const isRoot = !!target && target.id === form.id;

    for (const { type } of formFields) {
      if (type === 'page' && (!isRoot || (position && position.kind === 'column'))) {
        return this._reject(context, this._translate('Pages can only be placed at the root of a form'));
      }

      if (type === 'page' && position && !isPagedForm(form)) {
        return this._reject(context, this._translate('The first page is added to the form as a whole'));
      }

      if (type !== 'page' && type !== 'actions' && isRoot && isPagedForm(form)) {
        return this._reject(context, this._translate('Multi-page forms can only contain pages at the root'));
      }
    }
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

PagingRules.$inject = ['eventBus', 'formFieldRegistry', 'translate'];
