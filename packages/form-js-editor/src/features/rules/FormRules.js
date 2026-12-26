import RuleProvider from 'diagram-js/lib/features/rules/RuleProvider';

import { getAncestryList, isContainer } from '@bpmn-io/form-js-viewer';

import {
  MAX_COLUMNS,
  MAX_FIELDS_PER_ROW,
  MIN_COLUMNS,
  fitsRow,
  getColumns,
  getOtherColumns,
  getRowFit,
  getSpans,
  resizeColumns,
} from '../../core/LayoutUtil';

/**
 * @typedef { import('@bpmn-io/form-js-viewer').FormLayouter } FormLayouter
 * @typedef { import('@bpmn-io/form-js-viewer').PathRegistry } PathRegistry
 * @typedef { import('../../core/FormFieldRegistry').FormFieldRegistry } FormFieldRegistry
 * @typedef { import('diagram-js/lib/i18n/translate/translate').default } Translate
 * @typedef { import('../modeling/Modeling').FormFieldPosition } FormFieldPosition
 */

/**
 * Rules for creating, moving and resizing form fields.
 *
 * Rejections explain themselves via `context.reason`,
 * cf. {@link import('./Rules').Rules#check}.
 */
export class FormRules extends RuleProvider {
  /**
   * @param {import('../../core/EventBus').EventBus} eventBus
   * @param {FormFieldRegistry} formFieldRegistry
   * @param {FormLayouter} formLayouter
   * @param {PathRegistry} pathRegistry
   * @param {Translate} translate
   */
  constructor(eventBus, formFieldRegistry, formLayouter, pathRegistry, translate) {
    super(eventBus);

    this._formFieldRegistry = formFieldRegistry;
    this._formLayouter = formLayouter;
    this._pathRegistry = pathRegistry;
    this._translate = translate;
  }

  init() {
    this.addRule('formField.add', (context) => this.canCreate(context));

    this.addRule('formFields.move', (context) => this.canMove(context));

    this.addRule('formField.resize', (context) => this.canResize(context));
  }

  /**
   * Reject an action, explaining why.
   *
   * @param {Object} context
   * @param {string} reason
   *
   * @return {false}
   */
  reject(context, reason) {
    context.reason = reason;

    return false;
  }

  /**
   * @param { { formField: Object, target: Object, position?: FormFieldPosition } } context
   */
  canCreate(context) {
    const { formField } = context;

    const resolved = this._resolve(context);

    if (!resolved) {
      return this.reject(context, this._translate('Target is not a container'));
    }

    return this._checkRow(context, formField, resolved.targetRow);
  }

  /**
   * Form fields moved together must share a parent.
   *
   * @param { { formFields: Array<Object>, target: Object, position?: FormFieldPosition } } context
   */
  canMove(context) {
    const { formFields } = context;

    const [{ _parent }] = formFields;

    if (formFields.some((formField) => formField._parent !== _parent)) {
      return this.reject(context, this._translate('Form fields moved together must share a parent'));
    }

    const resolved = this._resolve(context);

    if (!resolved) {
      return this.reject(context, this._translate('Target is not a container'));
    }

    const { targetFormField, targetRow } = resolved;

    for (const formField of formFields) {
      const error = this._getMoveError(formField, targetFormField);

      if (error) {
        return this.reject(context, error);
      }
    }

    if (formFields.length === 1) {
      return this._checkRow(context, formFields[0], targetRow);
    }

    // form fields moved together keep their widths
    const ids = formFields.map(({ id }) => id);

    const columns = [
      ...(targetRow ? targetRow.components.filter((id) => !ids.includes(id)) : []).map((id) =>
        getColumns(this._formFieldRegistry.get(id)),
      ),
      ...formFields.map(getColumns),
    ];

    if (columns.length > MAX_FIELDS_PER_ROW) {
      return this.reject(context, this._getMaxFieldsError());
    }

    if (!fitsRow(columns)) {
      return this.reject(context, this._getOverflowError());
    }

    return true;
  }

  /**
   * Check that a form field may move into a container.
   *
   * @return {string|null} the reason it may not
   */
  _getMoveError(formField, targetFormField) {
    if (getAncestryList(targetFormField.id, this._formFieldRegistry).includes(formField.id)) {
      return this._translate('Cannot move a component into itself');
    }

    return this._getPathError(formField, targetFormField);
  }

  /**
   * Resolve the target container and, if the position is within
   * an existing row, that row.
   *
   * @return { { targetFormField: Object, targetRow: Object|null } | null } nothing, if the target is not a container
   */
  _resolve(context) {
    const { target: targetFormField, position } = context;

    if (!targetFormField || !isContainer(targetFormField)) {
      return null;
    }

    if (!position || position.kind === 'row') {
      return { targetFormField, targetRow: null };
    }

    const targetRow = this._formLayouter.getRows(targetFormField.id)[position.rowIndex];

    return targetRow ? { targetFormField, targetRow } : null;
  }

  /**
   * @param { { formField: Object, columns: number|null, hints?: { edge?: 'left'|'right' } } } context
   */
  canResize(context) {
    const { formField, columns, hints = {} } = context;

    const error = this._getColumnsError(columns);

    if (error) {
      return this.reject(context, error);
    }

    const row = this._formLayouter.getRowForField(formField);

    if (!row) {
      return true;
    }

    const fields = row.components.map((id) => this._formFieldRegistry.get(id));

    const index = fields.indexOf(formField);

    const rowColumns = resizeColumns(fields.map(getColumns), index, columns, hints.edge);

    // neighbors cannot make room for the requested columns
    const resized = columns && hints.edge && Math.round(getSpans(rowColumns)[index]) !== columns;

    if (resized || !fitsRow(rowColumns)) {
      return this.reject(context, this._getOverflowError());
    }

    return true;
  }

  /**
   * Check whether a form field fits into a row,
   * possibly after becoming auto sized (cf. `AutoWidthBehavior`).
   */
  _checkRow(context, formField, targetRow) {
    if (!targetRow) {
      return true;
    }

    const otherColumns = getOtherColumns(targetRow, formField, this._formFieldRegistry);

    if (otherColumns.length + 1 > MAX_FIELDS_PER_ROW) {
      return this.reject(context, this._getMaxFieldsError());
    }

    if (getRowFit(otherColumns, getColumns(formField)) !== 'overflow') {
      return true;
    }

    return this.reject(context, this._getOverflowError());
  }

  _getColumnsError(columns) {
    if (!Number.isInteger(columns)) {
      return null;
    }

    if (columns < MIN_COLUMNS) {
      return this._translate('Minimum {value} columns are allowed', { value: MIN_COLUMNS.toString() });
    }

    if (columns > MAX_COLUMNS) {
      return this._translate('Maximum {value} columns are allowed', { value: MAX_COLUMNS.toString() });
    }

    return null;
  }

  _getMaxFieldsError() {
    return this._translate('Maximum {value} fields per row are allowed', { value: MAX_FIELDS_PER_ROW.toString() });
  }

  _getOverflowError() {
    return this._translate('New value exceeds the maximum of {value} columns per row', {
      value: MAX_COLUMNS.toString(),
    });
  }

  /**
   * Check that the data bindings of a form field (and its children)
   * remain valid in a new parent.
   */
  _getPathError(formField, targetFormField) {
    const pathRegistry = this._pathRegistry;

    const currentParent = this._formFieldRegistry.get(formField._parent);

    if (!currentParent || currentParent === targetFormField) {
      return null;
    }

    const targetParentPath = pathRegistry.getValuePath(targetFormField);
    const currentParentPath = pathRegistry.getValuePath(currentParent);

    if (targetParentPath.join('.') === currentParentPath.join('.')) {
      return null;
    }

    const knownAncestorIds = getAncestryList(targetFormField.id, this._formFieldRegistry);

    /** @type { { type: string, path: Array<string> } | null } */
    let conflict = null;

    pathRegistry.executeRecursivelyOnFields(formField, ({ field, isClosed, isRepeatable }) => {
      const fieldPath = pathRegistry.getValuePath(field, { cutoffNode: currentParent.id });

      conflict = pathRegistry.getClaimConflict([...targetParentPath, ...fieldPath], {
        isClosed,
        isRepeatable,
        knownAncestorIds,
      });

      return !conflict;
    });

    if (!conflict) {
      return null;
    }

    const path = conflict.path.join('.');

    if (conflict.type === 'repeater') {
      return this._translate('Binding "{path}" belongs to a dynamic list', { path });
    }

    return this._translate('Binding "{path}" is already in use', { path });
  }
}

FormRules.$inject = ['eventBus', 'formFieldRegistry', 'formLayouter', 'pathRegistry', 'translate'];
