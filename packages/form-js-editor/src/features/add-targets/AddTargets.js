import { isContainer } from '@bpmn-io/form-js-viewer';

/**
 * @typedef { import('../modeling/Modeling').FormFieldPosition } FormFieldPosition
 * @typedef { import('../rules/Rules').RuleCheckResult } RuleCheckResult
 *
 * @typedef { {
 *   parent: Object,
 *   position?: FormFieldPosition
 * } } AddTargetLocation
 *
 * @typedef { AddTargetLocation & {
 *   id: 'below'|'right'|'inside',
 *   allowed: boolean,
 *   reason?: string
 * } } AddTarget
 */

/**
 * Answers where a new form field could be added relative to an existing one:
 * below it, right of it or, for containers, inside of it.
 */
export class AddTargets {
  /**
   * @param {import('@bpmn-io/form-js-viewer').FormLayouter} formLayouter
   * @param {import('../../core/FormFieldRegistry').FormFieldRegistry} formFieldRegistry
   * @param {import('../rules/Rules').Rules} rules
   * @param {import('../../core/FormFieldEntries').FormFieldEntries} formFieldEntries
   */
  constructor(formLayouter, formFieldRegistry, rules, formFieldEntries) {
    this._formLayouter = formLayouter;
    this._formFieldRegistry = formFieldRegistry;
    this._rules = rules;
    this._formFieldEntries = formFieldEntries;
  }

  /**
   * Get the places a new form field can be added to, relative to the given one.
   *
   * A target is allowed if any form field type may be added there.
   *
   * @param {Object} formField
   *
   * @return {Array<AddTarget>}
   */
  getTargets(formField) {
    const entries = this._formFieldEntries.getAll();

    return this._getTargets(formField).map((target) => {
      return {
        ...target,
        ...this._checkAny(target, entries),
      };
    });
  }

  /**
   * @param {Object} formField
   *
   * @return {Array<AddTargetLocation & { id: AddTarget['id'] }>}
   */
  _getTargets(formField) {
    /** @type {Array<AddTargetLocation & { id: AddTarget['id'] }>} */
    const targets = [];

    if (formField._parent) {
      const parent = this._formFieldRegistry.get(formField._parent);

      const position = this._formLayouter.getPosition(formField);

      if (position) {
        const { rowIndex, index } = position;

        targets.push(
          { id: 'below', parent, position: { kind: 'row', index: rowIndex + 1 } },
          { id: 'right', parent, position: { kind: 'column', rowIndex, index: index + 1 } },
        );
      }
    }

    // without a position, a form field is added after the last row
    if (isContainer(formField)) {
      targets.push({ id: 'inside', parent: formField });
    }

    return targets;
  }

  /**
   * @param {AddTargetLocation} target
   * @param {Array<{ type: string }>} entries
   *
   * @return {RuleCheckResult} allowed, if any entry may be added; the first rejection otherwise
   */
  _checkAny({ parent, position }, entries) {
    let rejection = null;

    for (const { type } of entries) {
      const { allowed, reason } = this._rules.check('formField.add', {
        formField: { type },
        target: parent,
        position,
      });

      if (allowed) {
        return { allowed: true };
      }

      rejection = rejection || { allowed: false, reason };
    }

    return rejection || { allowed: false };
  }
}

AddTargets.$inject = ['formLayouter', 'formFieldRegistry', 'rules', 'formFieldEntries'];
