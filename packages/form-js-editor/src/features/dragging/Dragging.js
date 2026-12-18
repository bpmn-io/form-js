import dragula from '@bpmn-io/draggle';

import { isKey } from 'diagram-js/lib/features/keyboard/KeyboardUtil';

import { set as setCursor } from '../../render/util/Cursor';
import { getAncestryList } from '@bpmn-io/form-js-viewer';
import { validatePaging } from '../modeling/validatePaging';

export const DRAG_CONTAINER_CLS = 'fjs-drag-container';
export const DROP_CONTAINER_VERTICAL_CLS = 'fjs-drop-container-vertical';
export const DROP_CONTAINER_HORIZONTAL_CLS = 'fjs-drop-container-horizontal';
export const DRAG_MOVE_CLS = 'fjs-drag-move';
export const DRAG_ROW_MOVE_CLS = 'fjs-drag-row-move';
export const DRAG_COPY_CLS = 'fjs-drag-copy';
export const DRAG_NO_DROP_CLS = 'fjs-no-drop';
export const DRAG_NO_MOVE_CLS = 'fjs-no-move';
export const ERROR_DROP_CLS = 'fjs-error-drop';

/**
 * @typedef { { id: String, components: Array<any> } } FormRow
 */

export class Dragging {
  /**
   * @constructor
   *
   * @param { import('../../core/FormFieldRegistry').FormFieldRegistry } formFieldRegistry
   * @param { import('../../core/FormLayouter').FormLayouter } formLayouter
   * @param { import('../../core/FormLayoutValidator').FormLayoutValidator } formLayoutValidator
   * @param { import('../../core/EventBus').EventBus } eventBus
   * @param { import('../modeling/Modeling').Modeling } modeling
   * @param { import('@bpmn-io/form-js-viewer').PathRegistry } pathRegistry
   */
  constructor(formFieldRegistry, formLayouter, formLayoutValidator, eventBus, modeling, pathRegistry) {
    this._formFieldRegistry = formFieldRegistry;
    this._formLayouter = formLayouter;
    this._formLayoutValidator = formLayoutValidator;
    this._eventBus = eventBus;
    this._modeling = modeling;
    this._pathRegistry = pathRegistry;
  }

  /**
   * Calculates position in form schema given the dropped place.
   *
   * @param { FormRow } targetRow
   * @param { any } targetFormField
   * @param { HTMLElement } sibling
   * @returns { number }
   */
  getTargetIndex(targetRow, targetFormField, sibling) {
    /** @type HTMLElement */
    const siblingFormFieldNode = sibling && sibling.querySelector('.fjs-element');
    const siblingFormField = siblingFormFieldNode && this._formFieldRegistry.get(siblingFormFieldNode.dataset.id);

    // (1) dropped before existing field => place before
    if (siblingFormField) {
      return getFormFieldIndex(targetFormField, siblingFormField);
    }

    // (2) dropped in row => place at the end of row (after last field in row)
    if (targetRow) {
      return (
        getFormFieldIndex(
          targetFormField,
          this._formFieldRegistry.get(targetRow.components[targetRow.components.length - 1]),
        ) + 1
      );
    }

    // (3) dropped as last item
    return targetFormField.components.length;
  }

  validateDrop(element, target, sibling) {
    const formFieldNode = element.querySelector('.fjs-element');
    const intoRow = isRow(target);
    const targetRow = this._formLayouter.getRow(target.dataset.rowId);
    const formField = formFieldNode && this._formFieldRegistry.get(formFieldNode.dataset.id);
    const sourceRow =
      isDragRow(element) && this._formLayouter.getRow(element.querySelector('.fjs-layout-row').dataset.rowId);
    const types = sourceRow
      ? sourceRow.components.map((id) => this._formFieldRegistry.get(id)?.type)
      : [formField?.type || element.dataset.fieldType];
    const targetParentId = (intoRow ? getFormParent(target) : target)?.dataset.id;
    const targetParent = targetParentId && this._formFieldRegistry.get(targetParentId);

    if (sourceRow && intoRow) {
      return 'Rows can only be placed between rows';
    }

    const pagingError = validatePaging(this._formFieldRegistry.getForm(), types, targetParent, intoRow, false, {
      row: targetRow,
      before: !!sibling,
      moving: !!(sourceRow || formField),
    });

    if (pagingError || !formFieldNode || sourceRow) {
      return pagingError;
    }

    if (!formField || !targetParent) {
      return 'Drop has no registered source field or target parent';
    }

    const rowError =
      intoRow && this._formLayoutValidator.validateField(formField, formField.layout?.columns, targetRow);
    if (rowError) {
      return rowError;
    }

    const currentParent = this._formFieldRegistry.get(formField._parent);
    const targetPath = this._pathRegistry.getValuePath(targetParent);
    if (
      targetParent === currentParent ||
      targetPath.join('.') === this._pathRegistry.getValuePath(currentParent).join('.')
    ) {
      return;
    }

    const isDropAllowed = this._pathRegistry.executeRecursivelyOnFields(
      formField,
      ({ field, isClosed, isRepeatable }) => {
        const fieldPath = this._pathRegistry.getValuePath(field, { cutoffNode: currentParent.id });
        return this._pathRegistry.canClaimPath([...targetPath, ...fieldPath], {
          isClosed,
          isRepeatable,
          knownAncestorIds: getAncestryList(targetParentId, this._formFieldRegistry),
        });
      },
    );

    if (!isDropAllowed) {
      return 'Drop not allowed by path registry';
    }
  }

  moveField(element, source, targetRow, targetFormField, targetIndex) {
    const formFieldNode = element.querySelector('.fjs-element');
    const formField = this._formFieldRegistry.get(formFieldNode.dataset.id);

    const sourceParent = getFormParent(source);
    const sourceFormField = this._formFieldRegistry.get(sourceParent.dataset.id);
    const sourceIndex = getFormFieldIndex(sourceFormField, formField);
    const sourceRow = this._formLayouter.getRowForField(formField);

    this._modeling.moveFormField(
      formField,
      sourceFormField,
      targetFormField,
      sourceIndex,
      targetIndex,
      sourceRow,
      targetRow,
    );
  }

  createNewField(element, targetRow, targetFormField, targetIndex) {
    const type = element.dataset.fieldType;

    let attrs = {
      type,
    };

    attrs = {
      ...attrs,
      _parent: targetFormField.id,
      layout: {
        row: targetRow ? targetRow.id : this._formLayouter.nextRowId(),

        // enable auto columns
        columns: null,
      },
    };

    this._modeling.addFormField(attrs, targetFormField, targetIndex);
  }

  handleRowDrop(el, target, source, sibling) {
    const targetFormField = this._formFieldRegistry.get(target.dataset.id);
    const sourceFormField = this._formFieldRegistry.get(getFormParent(source).dataset.id);
    const rowNode = el.querySelector('.fjs-layout-row');
    const row = this._formLayouter.getRow(rowNode.dataset.rowId);

    // move each field in the row before first field of sibling row
    row.components.forEach((id, index) => {
      const formField = this._formFieldRegistry.get(id);

      const sourceIndex = getFormFieldIndex(sourceFormField, formField);
      const targetIndex = this.getTargetIndex(null, targetFormField, sibling) + index;

      this._modeling.moveFormField(formField, sourceFormField, targetFormField, sourceIndex, targetIndex, row, row);
    });
  }

  handleElementDrop(el, target, source, sibling, drake) {
    // (1) detect drop target
    const targetFormField = this._formFieldRegistry.get(getFormParent(target).dataset.id);

    let targetRow;

    // (2.1) dropped in existing row
    if (isRow(target)) {
      targetRow = this._formLayouter.getRow(target.dataset.rowId);
    }

    // (2.2) revert dragula's DOM change; Preact re-renders from the schema instead
    drake.cancel(true);

    // (2.3) reject invalid drops — no schema change
    const validationError = this.validateDrop(el, target, sibling);

    if (validationError) {
      return;
    }

    // (3) detect position to drop field in schema order
    const targetIndex = this.getTargetIndex(targetRow, targetFormField, sibling);

    // (4) create new field or move existing
    if (isPalette(source)) {
      this.createNewField(el, targetRow, targetFormField, targetIndex);
    } else {
      this.moveField(el, source, targetRow, targetFormField, targetIndex);
    }
  }

  /**
   * @param { { container: Array<string>, direction: string, mirrorContainer: string } } options
   */
  createDragulaInstance(options) {
    const { container, mirrorContainer } = options || {};

    let dragulaOptions = {
      direction: function (el, target) {
        if (isRow(target)) {
          return 'horizontal';
        }

        return 'vertical';
      },
      mirrorContainer,
      isContainer(el) {
        return container.some((cls) => el.classList.contains(cls));
      },
      moves(el, source, handle) {
        return (
          !handle.classList.contains(DRAG_NO_MOVE_CLS) &&
          (el.classList.contains(DRAG_MOVE_CLS) ||
            el.classList.contains(DRAG_COPY_CLS) ||
            el.classList.contains(DRAG_ROW_MOVE_CLS))
        );
      },
      copy(el) {
        return el.classList.contains(DRAG_COPY_CLS);
      },

      accepts: (el, target, source, sibling) => {
        unsetDropNotAllowed(target);

        const validationError = this.validateDrop(el, target, sibling);

        if (validationError) {
          // set error feedback to row
          setDropNotAllowed(target);
        }

        return !(isDragRow(el) && isRow(target)) && !target.classList.contains(DRAG_NO_DROP_CLS);
      },

      transformOffset: (offset, event, element) => {
        if (element.classList.contains(DRAG_ROW_MOVE_CLS)) {
          const rowOffset = {
            x: -5,
            y: -60,
          };

          return {
            left: event.clientX + rowOffset.x,
            top: event.clientY + rowOffset.y,
          };
        }

        if (element.classList.contains(DRAG_MOVE_CLS)) {
          const iconOffset = {
            x: -5,
            y: -15,
          };

          return {
            left: event.clientX + iconOffset.x,
            top: event.clientY + iconOffset.y,
          };
        }

        return offset;
      },

      slideFactorX: 10,
      slideFactorY: 5,
    };

    const dragulaInstance = dragula(dragulaOptions);

    // bind life cycle events
    dragulaInstance.on('drag', (element, source) => {
      this.emit('drag.start', { element, source });
    });

    dragulaInstance.on('dragend', (element) => {
      this.emit('drag.end', { element });
    });

    dragulaInstance.on('drop', (element, target, source, sibling) => {
      this.emit('drag.drop', { element, target, source, sibling });
    });

    dragulaInstance.on('over', (element, container, source) => {
      this.emit('drag.hover', { element, container, source });
    });

    dragulaInstance.on('out', (element, container, source) => {
      this.emit('drag.out', { element, container, source });
    });

    dragulaInstance.on('cancel', (element, container, source) => {
      this.emit('drag.cancel', { element, container, source });
    });

    dragulaInstance.on('drop', (el, target, source, sibling) => {
      if (!target) {
        dragulaInstance.remove();
        return;
      }

      // (1) handle row drop
      if (isDragRow(el)) {
        if (this.validateDrop(el, target, sibling)) {
          dragulaInstance.cancel(true);
          return;
        }
        this.handleRowDrop(el, target, source, sibling);
      } else {
        // (2) handle form field drop
        this.handleElementDrop(el, target, source, sibling, dragulaInstance);
      }
    });

    // cancel active drag operation if the user presses ESC
    const cancelOnEscape = (event) => {
      if (isKey('Escape', event)) {
        dragulaInstance.cancel(true);
      }
    };

    dragulaInstance.on('drag', () => {
      document.addEventListener('keyup', cancelOnEscape);
    });

    dragulaInstance.on('dragend', () => {
      document.removeEventListener('keyup', cancelOnEscape);
    });

    this.emit('dragula.created', dragulaInstance);

    return dragulaInstance;
  }

  emit(event, context) {
    this._eventBus.fire(event, context);
  }
}

Dragging.$inject = ['formFieldRegistry', 'formLayouter', 'formLayoutValidator', 'eventBus', 'modeling', 'pathRegistry'];

// helper //////////

function getFormFieldIndex(parent, formField) {
  let fieldFormIndex = parent.components.length;

  parent.components.forEach(({ id }, index) => {
    if (id === formField.id) {
      fieldFormIndex = index;
    }
  });

  return fieldFormIndex;
}

function isRow(node) {
  return node.classList.contains('fjs-layout-row');
}

function isDragRow(node) {
  return node.classList.contains(DRAG_ROW_MOVE_CLS);
}

function isPalette(node) {
  return node.classList.contains('fjs-palette-fields');
}

function getFormParent(node) {
  return node.closest('.fjs-element');
}

function setDropNotAllowed(node) {
  node.classList.add(ERROR_DROP_CLS);
  setCursor('not-allowed');
}

function unsetDropNotAllowed(node) {
  node.classList.remove(ERROR_DROP_CLS);
  setCursor('grabbing');
}
