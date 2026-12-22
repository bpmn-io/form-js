import {
  BODY_SELECTOR,
  FIELD_SELECTOR,
  ROW_SELECTOR,
  getFieldElement,
  getFieldElements,
  getOverlay,
  getRowElements,
  toLocal,
} from '../../render/DomUtil';

export const DRAGGING_CLS = 'fjs-editor-dragging';
export const DRAG_SOURCE_CLS = 'fjs-editor-drag-source';

const CURSOR_GRABBING_CLS = 'fjs-cursor-grabbing';
const CURSOR_NOT_ALLOWED_CLS = 'fjs-cursor-not-allowed';

const CHECK_PRIORITY = 750;
const PREVIEW_PRIORITY = 500;

/**
 * Prefixes of the drags handled: `create` for new form fields, `move` for existing ones.
 */
const PREFIXES = ['create', 'move'];

/**
 * @typedef { import('../placement-preview/PlacementPreview').PlacementTarget } PlacementTarget
 * @typedef { import('../rules/Rules').RuleCheckResult } RuleCheckResult
 * @typedef { import('./Dragging').DragContext } DragContext
 *
 * @typedef { {
 *   formField?: Object,
 *   formFields?: Array<Object>,
 *   attrs?: Object,
 *   source: HTMLElement,
 *   grab?: { x: number, y: number },
 *   ghost?: HTMLElement,
 *   hint?: HTMLElement,
 *   target?: PlacementTarget|null,
 *   result?: RuleCheckResult|null,
 *   key?: string,
 *   created?: Object
 * } } FormFieldDragData
 *
 * A move drags `formField`, a row move the `formFields` of a row,
 * a create the new form field `attrs`; a create that drops keeps it as `created`.
 * `source` is the element the drag started from, copied into the ghost.
 */

/**
 * Moves form fields and creates new ones via drag and drop.
 *
 * A ghost follows the pointer while the layout stays as is;
 * a line shows where the form field gets placed.
 *
 * On `create.move` and `move.move`, resolves `context.data.target` at default priority,
 * checks the target against the rules into `context.data.result` at 750
 * and shows the outcome at 500.
 */
export class FormFieldDragging {
  /**
   * @param { { container: Element } } renderConfig
   * @param {import('../../core/EventBus').EventBus} eventBus
   * @param {import('./Dragging').Dragging} dragging
   * @param {import('../../core/FormFieldRegistry').FormFieldRegistry} formFieldRegistry
   * @param {import('@bpmn-io/form-js-viewer').FormLayouter} formLayouter
   * @param {import('../modeling/Modeling').Modeling} modeling
   * @param {import('../placement-preview/PlacementPreview').PlacementPreview} placementPreview
   * @param {import('../rules/Rules').Rules} rules
   * @param {import('../selection/Selection').Selection} selection
   * @param {Function} translate
   */
  constructor(
    renderConfig,
    eventBus,
    dragging,
    formFieldRegistry,
    formLayouter,
    modeling,
    placementPreview,
    rules,
    selection,
    translate,
  ) {
    this._container = renderConfig.container;
    this._dragging = dragging;
    this._formFieldRegistry = formFieldRegistry;
    this._formLayouter = formLayouter;
    this._modeling = modeling;
    this._placementPreview = placementPreview;
    this._rules = rules;
    this._translate = translate;

    const events = (type) => PREFIXES.map((prefix) => `${prefix}.${type}`);

    eventBus.on(events('start'), ({ context }) => this._start(context));

    eventBus.on(events('move'), ({ context }) => {
      const { data, pointer } = context;

      data.target = this._getTarget(data, pointer.x, pointer.y);
    });

    eventBus.on(events('move'), CHECK_PRIORITY, ({ context }) => this._updateResult(context.data));

    eventBus.on(events('move'), PREVIEW_PRIORITY, ({ context }) => this._preview(context));

    eventBus.on(events('end'), ({ context }) => this._drop(context));

    eventBus.on('create.end', ({ context }) => {
      const { created } = /** @type {FormFieldDragData} */ (context.data);

      if (created) {
        selection.set(created);
      }
    });

    eventBus.on(events('cleanup'), ({ context }) => this._cleanup(context));
  }

  /**
   * Prepare moving a form field; the drag starts once the pointer moves.
   *
   * @param {PointerEvent} event
   * @param {Object} formField
   */
  startMove(event, formField) {
    this._init(event, 'move', { formField, source: getFieldElement(this._container, formField.id) });
  }

  /**
   * Prepare moving the form fields of a row, as a row;
   * the drag starts once the pointer moves.
   *
   * @param {PointerEvent} event
   * @param { { id: string, components: Array<string> } } row
   */
  startMoveRow(event, row) {
    this._init(event, 'move', {
      formFields: row.components.map((id) => this._formFieldRegistry.get(id)),
      source: getFieldElement(this._container, row.components[0]).closest(ROW_SELECTOR),
    });
  }

  /**
   * Prepare creating a form field, dragged from the given element,
   * e.g. a palette entry; the drag starts once the pointer moves.
   *
   * @param {PointerEvent} event
   * @param {string} type
   * @param {HTMLElement} [source=event.currentTarget]
   */
  startCreate(event, type, source = /** @type {HTMLElement} */ (event.currentTarget)) {
    this._init(event, 'create', { attrs: { type }, source });
  }

  /**
   * Create a form field by clicking where it goes, e.g. after clicking
   * a palette entry: the form field follows the pointer until the next
   * click places it.
   *
   * @param {MouseEvent} event
   * @param {string} type
   */
  startPlace(event, type) {
    this._init(event, 'create', { attrs: { type }, source: /** @type {HTMLElement} */ (event.currentTarget) }, true);
  }

  /**
   * @param {MouseEvent} event
   * @param {string} prefix
   * @param {FormFieldDragData} data
   * @param {boolean} [autoActivate=false]
   */
  _init(event, prefix, data, autoActivate = false) {
    this._dragging.init(event, prefix, {
      data,
      autoActivate,
      autoScroll: true,
      cursor: CURSOR_GRABBING_CLS,
    });
  }

  /**
   * @param {DragContext} context
   */
  _start(context) {
    const data = /** @type {FormFieldDragData} */ (context.data);

    const { source, formField, formFields } = data;

    const bounds = source.getBoundingClientRect();

    data.grab = { x: context.start.x - bounds.left, y: context.start.y - bounds.top };

    const ghost = (data.ghost = document.createElement('div'));

    ghost.className = 'fjs-editor-ghost';
    ghost.inert = true;
    ghost.style.width = `${bounds.width}px`;

    ghost.appendChild(createGhost(source));

    if (formField || formFields) {
      source.classList.add(DRAG_SOURCE_CLS);
    }

    const hint = (data.hint = document.createElement('div'));

    hint.className = 'fjs-editor-drag-hint';

    const overlay = getOverlay(this._container);

    overlay.appendChild(ghost);
    overlay.appendChild(hint);

    this._container.classList.add(DRAGGING_CLS);
  }

  /**
   * Check the target against the rules, unless it did not change.
   *
   * @param {FormFieldDragData} data
   */
  _updateResult(data) {
    const { target } = data;

    const key = target && JSON.stringify({ parent: target.parent.id, position: target.position });

    if (key !== data.key) {
      data.key = key;
      data.result = target ? this._check(data, target) : null;
    }
  }

  /**
   * @param {DragContext} context
   */
  _preview(context) {
    const data = /** @type {FormFieldDragData} */ (context.data);

    const { ghost, hint, grab, target, result } = data;
    const { pointer } = context;

    const overlay = getOverlay(this._container);

    const position = toLocal(overlay, { x: pointer.x - grab.x, y: pointer.y - grab.y });

    ghost.style.transform = `translate(${position.x}px, ${position.y}px)`;

    // positions change, e.g. on scroll: always draw anew
    if (result) {
      this._placementPreview.show('dragging', target, {
        error: !result.allowed,
        formFields: data.formFields || [data.formField || data.attrs],
      });
    } else {
      this._placementPreview.clear('dragging');
    }

    const invalid = !!result && !result.allowed;

    hint.textContent = invalid ? result.reason || this._translate('Cannot drop here') : '';

    const ghostBounds = ghost.getBoundingClientRect();

    const hintPosition = toLocal(overlay, {
      x: ghostBounds.left,

      // flip above the ghost if there is no room below
      y: ghostBounds.bottom + 34 > window.innerHeight ? ghostBounds.top - 26 : ghostBounds.bottom + 8,
    });

    hint.style.left = `${hintPosition.x}px`;
    hint.style.top = `${hintPosition.y}px`;

    ghost.classList.toggle('fjs-editor-ghost-error', invalid);
    document.body.classList.toggle(CURSOR_NOT_ALLOWED_CLS, invalid);
  }

  /**
   * @param {FormFieldDragData} data
   * @param {PlacementTarget} target
   *
   * @return {RuleCheckResult|null} result, or `null` if nothing changes
   */
  _check(data, target) {
    const { formField, formFields, attrs } = data;
    const { parent, position } = target;

    if (formFields) {
      if (this._isRowNoop(formFields, target)) {
        return null;
      }

      return this._rules.check('formFields.move', { formFields, target: parent, position });
    }

    if (formField) {
      if (this._isNoop(formField, target)) {
        return null;
      }

      return this._rules.check('formFields.move', { formFields: [formField], target: parent, position });
    }

    return this._rules.check('formField.add', { formField: attrs, target: parent, position });
  }

  /**
   * Check whether moving the form field to the target leaves it where it is.
   *
   * @param {Object} formField
   * @param {PlacementTarget} target
   *
   * @return {boolean}
   */
  _isNoop(formField, { parent, position }) {
    if (!position || parent.id !== formField._parent) {
      return false;
    }

    const current = this._formLayouter.getPosition(formField);

    if (!current) {
      return false;
    }

    const { rowIndex, index } = current;

    if (position.kind === 'row') {
      const row = this._formLayouter.getRows(parent.id)[rowIndex];

      return row.components.length === 1 && (position.index === rowIndex || position.index === rowIndex + 1);
    }

    return position.rowIndex === rowIndex && (position.index === index || position.index === index + 1);
  }

  /**
   * Check whether moving the form fields of a row to the target leaves them where they are.
   *
   * @param {Array<Object>} formFields
   * @param {PlacementTarget} target
   *
   * @return {boolean}
   */
  _isRowNoop(formFields, { parent, position }) {
    if (!position) {
      return false;
    }

    const current = this._formLayouter.getPosition(formFields[0]);

    if (parent.id !== formFields[0]._parent || !current) {
      return false;
    }

    const { rowIndex } = current;

    return position.kind === 'row' && (position.index === rowIndex || position.index === rowIndex + 1);
  }

  /**
   * Resolve where a form field dropped at the given point goes,
   * based on the layout as it is rendered.
   *
   * @param {FormFieldDragData} data
   * @param {number} x
   * @param {number} y
   *
   * @return {PlacementTarget|null}
   */
  _getTarget(data, x, y) {
    const formContainer = this._container.querySelector('.fjs-form-container');

    if (!formContainer) {
      return null;
    }

    const stack = document.elementsFromPoint(x, y);

    let hit = /** @type {HTMLElement|undefined} */ (
      stack.find((element) => element.matches(`${FIELD_SELECTOR}, ${ROW_SELECTOR}, ${BODY_SELECTOR}`))
    );

    // anywhere else on the canvas: the form
    if (!hit && stack.length && formContainer.contains(stack[0])) {
      hit = formContainer.querySelector(BODY_SELECTOR);
    }

    if (!hit || !formContainer.contains(hit)) {
      return null;
    }

    // not into itself
    if ((data.formField || data.formFields) && data.source.contains(hit)) {
      return null;
    }

    // a row goes between rows only
    if (data.formFields && !hit.matches(BODY_SELECTOR)) {
      const row = /** @type {HTMLElement} */ (hit.closest(ROW_SELECTOR));
      const body = row.parentElement;

      const rowIndex = getRowElements(body).indexOf(row);

      const bounds = row.getBoundingClientRect();

      return {
        parent: this._getFormField(body),
        position: { kind: 'row', index: y < bounds.top + bounds.height / 2 ? rowIndex : rowIndex + 1 },
      };
    }

    if (hit.matches(FIELD_SELECTOR)) {
      const row = /** @type {HTMLElement} */ (hit.closest(ROW_SELECTOR));
      const body = row.parentElement;
      const parent = this._getFormField(body);

      const rowIndex = getRowElements(body).indexOf(row);
      const index = getFieldElements(row).indexOf(hit);

      const bounds = hit.getBoundingClientRect();
      // stacking wins near the top and bottom borders,
      // the outer quarters place beside, anything else above or below
      const band = bounds.height * 0.25;
      const edge = bounds.width * 0.25;

      const stack = y < bounds.top + band || y > bounds.bottom - band;

      if (!stack && x < bounds.left + edge) {
        return { parent, position: { kind: 'column', rowIndex, index } };
      }

      if (!stack && x > bounds.right - edge) {
        return { parent, position: { kind: 'column', rowIndex, index: index + 1 } };
      }

      return {
        parent,
        position: { kind: 'row', index: y < bounds.top + bounds.height / 2 ? rowIndex : rowIndex + 1 },
      };
    }

    // free space next to the form fields of a row
    if (hit.matches(ROW_SELECTOR)) {
      const body = hit.parentElement;

      return {
        parent: this._getFormField(body),
        position: {
          kind: 'column',
          rowIndex: getRowElements(body).indexOf(hit),
          index: getFieldElements(hit).length,
        },
      };
    }

    const rows = getRowElements(hit);

    let index = rows.findIndex((row) => {
      const bounds = row.getBoundingClientRect();

      return y < bounds.top + bounds.height / 2;
    });

    if (index === -1) {
      index = rows.length;
    }

    return { parent: this._getFormField(hit), position: { kind: 'row', index } };
  }

  /**
   * @param {HTMLElement} element
   *
   * @return {Object} the form field rendered by the element
   */
  _getFormField(element) {
    return this._formFieldRegistry.get(element.dataset.id);
  }

  /**
   * @param {DragContext} context
   */
  _drop(context) {
    const { formField, formFields, attrs, target, result } = /** @type {FormFieldDragData} */ (context.data);

    if (!target || !result || !result.allowed) {
      return;
    }

    const { parent, position } = target;

    if (formFields) {
      this._modeling.moveFormFields(formFields, parent, position);
    } else if (formField) {
      this._modeling.moveFormField(formField, parent, position);
    } else {
      context.data.created = this._modeling.addFormField(attrs, parent, position);
    }
  }

  /**
   * @param {DragContext} context
   */
  _cleanup(context) {
    const { ghost, hint, source } = /** @type {FormFieldDragData} */ (context.data);

    ghost.remove();
    hint.remove();

    source.classList.remove(DRAG_SOURCE_CLS);

    this._placementPreview.clear('dragging');

    this._container.classList.remove(DRAGGING_CLS);

    document.body.classList.remove(CURSOR_NOT_ALLOWED_CLS);
  }
}

FormFieldDragging.$inject = [
  'config.renderer',
  'eventBus',
  'dragging',
  'formFieldRegistry',
  'formLayouter',
  'modeling',
  'placementPreview',
  'rules',
  'selection',
  'translate',
];

// helpers //////////

/**
 * @param {HTMLElement} element
 *
 * @return {HTMLElement} a copy of the element, without editor decorations
 */
function createGhost(element) {
  const ghost = /** @type {HTMLElement} */ (element.cloneNode(true));

  ghost
    .querySelectorAll('.fjs-context-pad, .fjs-editor-tag, .fjs-field-resize-handle, .fjs-debug-columns')
    .forEach((child) => child.remove());

  ghost.classList.remove('fjs-editor-selected', 'fjs-editor-field');

  ghost.querySelectorAll('.fjs-editor-selected').forEach((child) => child.classList.remove('fjs-editor-selected'));

  [ghost, ...Array.from(ghost.querySelectorAll('[data-id], [id]'))].forEach((child) => {
    child.removeAttribute('data-id');
    child.removeAttribute('id');
  });

  ghost.querySelectorAll('.fjs-editor-field').forEach((child) => child.classList.remove('fjs-editor-field'));

  return ghost;
}
