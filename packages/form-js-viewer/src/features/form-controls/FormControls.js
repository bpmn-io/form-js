import isEqual from 'lodash/isEqual';
import { groupBy } from 'min-dash';

import { buildExpressionContext, clone } from '../../util';
import { isFormControls, isActionOnPage } from './util';

/** @typedef {import('../../types').ResolvedControl} ResolvedControl */
/** @typedef {{ control: ResolvedControl, field?: Object, instance?: Object }} ControlInstance */

export class FormControls {
  constructor(form, eventBus, formFieldRegistry, formFieldInstanceRegistry, injector, templating, translate) {
    this._form = form;
    this._registry = formFieldRegistry;
    this._instances = formFieldInstanceRegistry;
    this._paging = injector.get('paging', false);
    this._templating = templating;
    this._translate = translate;

    let queued = false;
    let destroyed = false;
    let previous = [];

    eventBus.on(
      [
        'changed',
        'import.done',
        'paging.changed',
        'formFieldInstance.added',
        'formFieldInstance.changed',
        'formFieldInstance.removed',
      ],
      () => {
        if (queued) {
          return;
        }

        queued = true;

        // Resolve after the render has updated the field instances.
        queueMicrotask(() => {
          queued = false;
          if (destroyed) {
            return;
          }

          const controls = this.getAll();

          if (!isEqual(previous, controls)) {
            previous = clone(controls);
            eventBus.fire('formControls.changed', { controls });
          }
        });
      },
    );

    eventBus.on('form.destroy', () => {
      destroyed = true;
    });
  }

  /**
   * Resolve the actions in schema order. Repeated buttons use live instance IDs.
   *
   * @returns {ResolvedControl[]}
   */
  getAll() {
    return this._resolve().map(({ control }) => control);
  }

  /**
   * Run an available action. Returns false if it cannot run or validation fails.
   *
   * @param {string} id
   * @returns {boolean}
   */
  invoke(id) {
    const resolved = this._resolve().find(({ control }) => control.id === id);

    if (!resolved?.control.available) {
      return false;
    }

    const { control, field, instance } = resolved;

    switch (control.role) {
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
        return this._form._signal({ formField: field, indexes: instance.indexes });
      default:
        return false;
    }
  }

  _resolve() {
    const root = this._registry.getForm();

    if (!root) {
      return [];
    }

    const instances = groupBy(this._instances.getAll(), ({ id }) => id);
    const properties = this._form._getState().properties;
    const isPaged = this._paging?.isPaged();
    const pageState = isPaged && this._paging.getState();
    /** @type {ControlInstance[]} */
    const resolved = [];

    const visit = (field, placement, page, repeated) => {
      if (field.type !== 'button') {
        for (const child of field.components || []) {
          visit(
            child,
            field.type === 'formcontrols' ? 'footer' : placement,
            field.type === 'page' ? field : page,
            repeated || field.isRepeating,
          );
        }

        return;
      }

      const role = field.action || 'submit';
      const label = field.label || '';

      for (const instance of instances[field.id] || (repeated ? [] : [null])) {
        const evaluated =
          instance && this._templating.isTemplate(label)
            ? this._templating.evaluate(label, buildExpressionContext(instance.expressionContextInfo), { debug: true })
            : label;

        resolved.push({
          field,
          instance,
          control: {
            id: repeated ? instance.instanceId : field.id,
            role,
            label: evaluated.split('\n')[0],
            placement,
            ...(role === 'signal' && field.signal ? { signal: clone(field.signal) } : {}),
            available:
              !!instance &&
              (!page || page === pageState?.page) &&
              (properties.readOnly || !(properties.disabled || field.disabled)) &&
              (role !== 'submit' || !properties.readOnly) &&
              (role !== 'signal' || !!field.signal?.name) &&
              isActionOnPage(role, placement, pageState),
          },
        });
      }
    };

    visit(root, 'inline', null, false);

    if (isPaged && !root.components.some(isFormControls)) {
      /** @type {Array<[ResolvedControl['role'], string]>} */
      const defaults = [
        ['previous', 'Back'],
        ['next', 'Next'],
        ['submit', 'Submit'],
      ];

      for (const [role, label] of defaults) {
        let id = `__formControls.${role}`;

        while (this._registry.get(id)) {
          id = `_${id}`;
        }

        resolved.push({
          control: {
            id,
            role,
            label: this._translate(label),
            placement: 'footer',
            available:
              isActionOnPage(role, 'footer', pageState) &&
              (properties.readOnly ? role !== 'submit' : !properties.disabled),
          },
        });
      }
    }

    return resolved;
  }
}

FormControls.$inject = [
  'form',
  'eventBus',
  'formFieldRegistry',
  'formFieldInstanceRegistry',
  'injector',
  'templating',
  'translate',
];
