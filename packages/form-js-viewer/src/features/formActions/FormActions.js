import isEqual from 'lodash/isEqual';
import { groupBy, merge } from 'min-dash';

import { buildExpressionContext, clone } from '../../util';
import { isActionOnPage } from './util';

/**
 * @typedef { import('../../types').FormAction } FormAction
 * @typedef { { action: FormAction, field?: Object, instance?: Object } } ResolvedAction
 */

const NAVIGATION_ROLES = ['previous', 'next'];

const DEFAULT_LABELS = {
  previous: 'Back',
  next: 'Next',
  submit: 'Submit',
};

/**
 * Resolves the actions a form offers: the buttons it renders in place (`inline`)
 * and its `footer` actions, with their availability. The footer actions are the buttons
 * of the form's `actions` field or, without one, the default _Back_, _Next_ and _Submit_.
 *
 * An action has a `role`: `previous`, `next`, `submit`, `reset` or `signal`.
 * The defaults are _Back_ and _Next_ on multi-page forms, and _Submit_ unless the
 * schema has a submit button of its own.
 *
 * An action is `available` if it applies on the current page and the form permits it:
 * _Back_ applies after the first page, _Next_ before the last one, _Submit_ on the last
 * one or if no page is included. A disabled form permits no action; a read-only form
 * permits navigation and signals, but not submit or reset. A signal needs a `signal.name`.
 *
 * The form renders `footer` actions only with `formActions: { render: true }`; then,
 * <Enter> in a field before the last page invokes the available _Next_.
 * Otherwise the host application renders them from `getAll()`.
 *
 * `formActions.changed` (`{ actions }`) fires after every import and reset,
 * and whenever `getAll()` changes.
 */
export class FormActions {
  constructor(
    config = {},
    form,
    eventBus,
    formFieldRegistry,
    formFieldInstanceRegistry,
    conditionChecker,
    injector,
    templating,
    translate,
  ) {
    this._render = config.render === true;

    this._form = form;
    this._conditionChecker = conditionChecker;
    this._formFieldRegistry = formFieldRegistry;
    this._formFieldInstanceRegistry = formFieldInstanceRegistry;
    this._paging = injector.get('paging', false);
    this._templating = templating;
    this._translate = translate;

    let previous = null;
    let queued = false;
    let destroyed = false;

    const update = () => {
      if (queued) {
        return;
      }

      queued = true;

      // resolve once rendering updated the field instances
      queueMicrotask(() => {
        queued = false;

        if (destroyed || !this._formFieldRegistry.getForm()) {
          return;
        }

        const actions = this.getAll();

        if (!isEqual(previous, actions)) {
          previous = clone(actions);

          eventBus.fire('formActions.changed', { actions });
        }
      });
    };

    eventBus.on('form.destroy', () => {
      destroyed = true;
    });

    // notify after every import, as `paging.changed` does
    eventBus.on(['form.clear', 'reset'], () => {
      previous = null;
    });

    eventBus.on(
      [
        'import.done',
        'changed',
        'paging.changed',
        'formFieldInstance.added',
        'formFieldInstance.changed',
        'formFieldInstance.removed',
      ],
      update,
    );
  }

  /**
   * @returns {boolean} whether the form renders its `footer` actions
   */
  isRendered() {
    return this._render;
  }

  /**
   * @returns {Array<FormAction>} the actions of the form, inline actions in schema order, then footer actions
   */
  getAll() {
    return this._resolve().map(({ action }) => action);
  }

  /**
   * Run an available action.
   *
   * @param {string} id
   *
   * @returns {boolean} whether the action ran and, for navigation and submit, succeeded
   */
  invoke(id) {
    const resolved = this._resolve().find(({ action }) => action.id === id);

    if (!resolved || !resolved.action.available) {
      return false;
    }

    const { action, field, instance } = resolved;

    switch (action.role) {
      case 'previous':
        return this._paging.previous();
      case 'next':
        return this._paging.next();
      case 'submit':
        return !Object.keys(this._form.submit().errors).length;
      case 'reset':
        this._form.reset();

        return true;
      case 'signal':
        this._form._signal({ formField: field, indexes: instance.indexes });

        return true;
    }
  }

  /**
   * @returns {Array<ResolvedAction>}
   */
  _resolve() {
    const form = this._formFieldRegistry.getForm();

    if (!form) {
      return [];
    }

    const { readOnly, disabled } = this._form._getState().properties;

    // read-only takes precedence over disabled, as it does for rendering
    const enabled = readOnly || !disabled;

    const paged = this._paging && this._paging.isPaged();
    const pageState = paged ? this._paging.getState() : { page: null, isFirst: true, isLast: true };

    const instances = groupBy(this._formFieldInstanceRegistry.getAll(), 'id');

    /** @type {Array<ResolvedAction>} */
    const resolved = [];

    // navigation remains available in read-only forms
    const isAllowed = (role, field) =>
      enabled &&
      (role === 'signal' ? !!(field.signal && field.signal.name) : NAVIGATION_ROLES.includes(role) || !readOnly);

    const getSignal = (role, field) => (role === 'signal' && field.signal ? { signal: clone(field.signal) } : {});

    let hasSubmit = false;
    /** @type {Object|null} */
    let actionsField = null;

    const visit = (field, page, repeated) => {
      if (field.type === 'actions') {
        actionsField = field;

        return;
      }

      if (field.type !== 'button') {
        (field.components || []).forEach((child) =>
          visit(child, field.type === 'page' ? field : page, repeated || field.isRepeating),
        );

        return;
      }

      const role = field.action || 'submit';

      hasSubmit = hasSubmit || role === 'submit';

      // rendered buttons have instances; repeated ones one per repetition
      (instances[field.id] || (repeated ? [] : [null])).forEach((instance) => {
        resolved.push({
          field,
          instance,
          action: {
            id: repeated ? instance.instanceId : field.id,
            role,
            label: this._evaluateLabel(field.label || '', instance && instance.expressionContextInfo),
            placement: 'inline',
            available:
              !!instance &&
              (!page || page === pageState.page) &&
              (!NAVIGATION_ROLES.includes(role) || isActionOnPage(role, pageState)) &&
              isAllowed(role, field),
            ...getSignal(role, field),
          },
        });
      });
    };

    visit(form, null, false);

    // the buttons of the actions field replace the defaults
    if (actionsField) {
      const contextInfo = this._getRootContextInfo();

      actionsField.components.forEach((field) => {
        const role = field.action || 'submit';

        resolved.push({
          field,
          instance: { indexes: {} },
          action: {
            id: field.id,
            role,
            label: this._evaluateLabel(field.label || '', contextInfo),
            placement: 'footer',
            available: isActionOnPage(role, pageState) && isAllowed(role, field),
            ...getSignal(role, field),
          },
        });
      });

      return resolved;
    }

    // the default submit applies unless the form has one of its own, rendered or not
    const defaults = [...(paged ? ['previous', 'next'] : []), ...(hasSubmit ? [] : ['submit'])];

    defaults.forEach((role) => {
      resolved.push({
        action: {
          id: this._getDefaultId(role),
          role: /** @type {FormAction['role']} */ (role),
          label: this._translate(DEFAULT_LABELS[role]),
          placement: 'footer',
          available: isActionOnPage(role, pageState) && isAllowed(role),
        },
      });
    });

    return resolved;
  }

  _evaluateLabel(label, contextInfo) {
    if (!contextInfo || !this._templating.isTemplate(label)) {
      return label;
    }

    const evaluated = this._templating.evaluate(label, buildExpressionContext(contextInfo), {
      debug: true,
    });

    return evaluated.split('\n')[0];
  }

  /**
   * @returns {Object} the expression context information of the form root, as it renders
   */
  _getRootContextInfo() {
    const { data, initialData } = this._form._getState();

    const filteredData = merge(clone(initialData || {}), this._conditionChecker.applyConditions(data, data));

    return { this: filteredData, data: filteredData, i: [], parent: null };
  }

  /**
   * @returns {string} the ID of a default action, distinct from form field IDs
   */
  _getDefaultId(role) {
    let id = role;

    while (this._formFieldRegistry.get(id)) {
      id = `_${id}`;
    }

    return id;
  }
}

FormActions.$inject = [
  'config.formActions',
  'form',
  'eventBus',
  'formFieldRegistry',
  'formFieldInstanceRegistry',
  'conditionChecker',
  'injector',
  'templating',
  'translate',
];
