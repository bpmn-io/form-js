import { getAncestryList } from '@bpmn-io/form-js-viewer';

import { getFieldElement } from '../../render/DomUtil';

const TARGET_PRIORITY = 900;

const EVENTS = ['create.move', 'move.move'];

/**
 * Places dragged pages: a page dropped onto a form without pages encloses its content,
 * cf. `PagingBehavior` and `PagingPreview`; a page dropped onto a page goes
 * before or after it.
 *
 * Adjusts `context.data.target` after it is resolved and before the rules check it,
 * cf. `FormFieldDragging`.
 */
export class PagingDragging {
  /**
   * @param { { container: Element } } renderConfig
   * @param {import('../../core/EventBus').EventBus} eventBus
   * @param {import('../../core/FormFieldRegistry').FormFieldRegistry} formFieldRegistry
   * @param {import('@bpmn-io/form-js-viewer').FormLayouter} formLayouter
   */
  constructor(renderConfig, eventBus, formFieldRegistry, formLayouter) {
    this._container = renderConfig.container;
    this._formFieldRegistry = formFieldRegistry;
    this._formLayouter = formLayouter;

    eventBus.on(EVENTS, TARGET_PRIORITY, ({ context }) => this._updateTarget(context));
  }

  /**
   * @param {import('./Dragging').DragContext} context
   */
  _updateTarget(context) {
    const data = /** @type {import('./FormFieldDragging').FormFieldDragData} */ (context.data);

    const { target } = data;

    if (!target || !isDraggingPage(data)) {
      return;
    }

    const form = this._formFieldRegistry.getForm();

    const pages = form.components.filter(isPage);

    // the first page encloses the form content, at no position
    if (!pages.length) {
      data.target = { parent: form };

      return;
    }

    const page = this._getPage(target);

    if (!page) {
      return;
    }

    // before or after the page hovered
    const rowIndex = this._formLayouter.getRows(form.id).findIndex((row) => row.components.includes(page.id));

    const bounds = getFieldElement(this._container, page.id).getBoundingClientRect();

    data.target = {
      parent: form,
      position: { kind: 'row', index: context.pointer.y < bounds.top + bounds.height / 2 ? rowIndex : rowIndex + 1 },
    };
  }

  /**
   * @param {import('../placement-preview/PlacementPreview').PlacementTarget} target
   *
   * @return {Object|undefined} the page the target is in or next to
   */
  _getPage({ parent, position }) {
    const form = this._formFieldRegistry.getForm();

    let formField;

    if (parent.id !== form.id) {
      const ids = getAncestryList(parent.id, this._formFieldRegistry);

      formField = this._formFieldRegistry.get(ids[ids.length - 2]);
    } else if (position && position.kind === 'column') {
      const row = this._formLayouter.getRows(form.id)[position.rowIndex];

      formField = row && this._formFieldRegistry.get(row.components[0]);
    }

    return formField && isPage(formField) ? formField : undefined;
  }
}

PagingDragging.$inject = ['config.renderer', 'eventBus', 'formFieldRegistry', 'formLayouter'];

// helpers //////////

function isPage(formField) {
  return formField.type === 'page';
}

/**
 * @param {import('./FormFieldDragging').FormFieldDragData} data
 */
function isDraggingPage({ formField, formFields, attrs }) {
  return (formFields || [formField || attrs]).some(isPage);
}
