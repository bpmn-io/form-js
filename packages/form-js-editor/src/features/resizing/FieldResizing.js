import { MAX_COLUMNS, getColumns, getRoundedSpans, getSpans, resizeLeft, resizeRight } from '../../util/LayoutUtil';

import { getColumnElement, getFieldElement, getFieldElements } from '../../render/DomUtil';

export const RESIZING_CLS = 'fjs-editor-resizing';
export const RESIZING_ROW_CLS = 'fjs-editor-resizing-row';

/**
 * @typedef { 'left'|'right' } ResizeHandle
 *
 * @typedef { import('../dragging/Dragging').DragContext } DragContext
 */

/**
 * Resizes form fields on the 16 column grid, together with their row neighbors.
 *
 * The layout updates live; the change is applied in a single step once the resize ends.
 *
 * Handles drags of the `resize` prefix.
 */
export class FieldResizing {
  /**
   * @param { { container: Element } } renderConfig
   * @param {import('../../core/EventBus').EventBus} eventBus
   * @param {import('@bpmn-io/form-js-viewer').FormLayouter} formLayouter
   * @param {import('../../core/FormFieldRegistry').FormFieldRegistry} formFieldRegistry
   * @param {import('../modeling/Modeling').Modeling} modeling
   * @param {import('../rules/Rules').Rules} rules
   * @param {import('../dragging/Dragging').Dragging} dragging
   */
  constructor(renderConfig, eventBus, formLayouter, formFieldRegistry, modeling, rules, dragging) {
    this._container = renderConfig.container;
    this._formLayouter = formLayouter;
    this._formFieldRegistry = formFieldRegistry;
    this._modeling = modeling;
    this._rules = rules;
    this._dragging = dragging;

    eventBus.on('resize.start', ({ context }) => this._start(context));
    eventBus.on('resize.move', ({ context }) => this._move(context));
    eventBus.on('resize.end', ({ context }) => this._end(context));
    eventBus.on('resize.cleanup', ({ context }) => this._cleanup(context));
  }

  /**
   * Start resizing a form field via one of its handles.
   *
   * @param {PointerEvent} event
   * @param {Object} formField
   * @param {ResizeHandle} handle
   */
  start(event, formField, handle) {
    const prepared = this._dragging.init(event, 'resize', {
      data: { formField, handle },
      threshold: 0,
    });

    if (prepared) {
      event.preventDefault();
      event.stopPropagation();
    }
  }

  /**
   * Reset a form field to auto width.
   *
   * @param {Object} formField
   */
  resetWidth(formField) {
    if (!getColumns(formField) || !this._rules.allowed('formField.resize', { formField, columns: null })) {
      return;
    }

    this._modeling.resizeFormField(formField, null);
  }

  /**
   * @param {DragContext} context
   */
  _start(context) {
    const { data } = context;

    const { formField } = data;

    const row = this._formLayouter.getRowForField(formField);

    const fields = row.components.map((id) => this._formFieldRegistry.get(id));

    const rowElement = getColumnElement(getFieldElement(this._container, formField.id)).parentElement;
    const rowBounds = rowElement.getBoundingClientRect();

    const columnWidth = rowBounds.width / MAX_COLUMNS;

    const columns = fields.map(getColumns);
    const spans = getSpans(columns);

    const index = row.components.indexOf(formField.id);

    // the dragged edge, in columns, as the resize sees it
    const edge = getRoundedSpans(spans)
      .slice(0, data.handle === 'right' ? index + 1 : index)
      .reduce((total, span) => total + span, 0);

    Object.assign(data, {
      rowElement,
      columnWidth,
      edge,
      columnElements: getFieldElements(rowElement).map(getColumnElement),
      resizeStart: {
        index,
        columns,
        spans,
      },
      columns,
    });

    rowElement.classList.add(RESIZING_ROW_CLS);

    this._container.classList.add(RESIZING_CLS);
  }

  /**
   * @param {DragContext} context
   */
  _move(context) {
    const { data, pointer, start } = context;

    const { resizeStart, columnWidth, edge, handle } = data;

    const position = edge + (pointer.x - start.x) / columnWidth;

    const columns = handle === 'right' ? resizeRight(resizeStart, position) : resizeLeft(resizeStart, position);

    data.columns = columns;

    // preview the new layout
    data.columnElements.forEach((element, index) => {
      const value = columns[index];

      if (value) {
        const width = `${(value / MAX_COLUMNS) * 100}%`;

        element.style.flex = `0 0 ${width}`;
        element.style.maxInlineSize = width;
      } else {
        element.style.flex = '';
        element.style.maxInlineSize = '';
      }
    });
  }

  /**
   * @param {DragContext} context
   */
  _end(context) {
    const { formField, handle, columns, resizeStart } = context.data;

    const { index } = resizeStart;

    if (columns.every((value, i) => value === resizeStart.columns[i])) {
      return;
    }

    const resize = { formField, columns: columns[index], hints: { edge: handle } };

    if (!this._rules.allowed('formField.resize', resize)) {
      return;
    }

    this._modeling.resizeFormField(resize.formField, resize.columns, resize.hints);
  }

  /**
   * @param {DragContext} context
   */
  _cleanup(context) {
    const { columnElements, rowElement } = context.data;

    // the applied change renders anew
    columnElements.forEach((element) => {
      element.style.flex = '';
      element.style.maxInlineSize = '';
    });

    rowElement.classList.remove(RESIZING_ROW_CLS);

    this._container.classList.remove(RESIZING_CLS);
  }
}

FieldResizing.$inject = [
  'config.renderer',
  'eventBus',
  'formLayouter',
  'formFieldRegistry',
  'modeling',
  'rules',
  'dragging',
];
