import dragula from '@bpmn-io/draggle';

import { isKey } from 'diagram-js/lib/features/keyboard/KeyboardUtil';

import { set as setCursor } from '../../render/util/Cursor';
import { getAncestryList } from '@bpmn-io/form-js-viewer';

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
 * @typedef { import('../modeling/Modeling').FormFieldPosition } FormFieldPosition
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
   * Calculates the position of a drop within the target form field, given the dropped place.
   *
   * @param { FormRow } targetRow
   * @param { any } targetFormField
   * @param { HTMLElement } sibling
   * @returns { FormFieldPosition }
   */
  getPosition(targetRow, targetFormField, sibling) {
    /** @type HTMLElement */
    const siblingFormFieldNode = sibling && sibling.querySelector('.fjs-element');
    const siblingId = siblingFormFieldNode && siblingFormFieldNode.dataset.id;

    const rows = this._formLayouter.getRows(targetFormField.id);

    // (1) dropped in row => place before sibling or at the end of row
    if (targetRow) {
      const rowIndex = rows.findIndex((row) => row.id === targetRow.id);

      const index = siblingId ? targetRow.components.indexOf(siblingId) : -1;

      return { kind: 'column', rowIndex, index: index === -1 ? targetRow.components.length : index };
    }

    // (2) dropped before existing row => place before
    const siblingPosition = siblingId && this._formLayouter.getPosition(this._formFieldRegistry.get(siblingId));

    // (3) dropped as last row
    return siblingPosition ? { kind: 'row', index: siblingPosition.rowIndex } : { kind: 'row' };
  }

  validateDrop(element, target) {
    const formFieldNode = element.querySelector('.fjs-element');
    const targetRow = this._formLayouter.getRow(target.dataset.rowId);

    let columns;
    let formField;
    let targetParentId;

    if (formFieldNode) {
      formField = this._formFieldRegistry.get(formFieldNode.dataset.id);

      if (!formField) {
        return 'No associated form field in the registry';
      }

      columns = (formField.layout || {}).columns;

      // (1) check for row constraints
      if (isRow(target)) {
        targetParentId = getFormParent(target).dataset.id;
        const rowError = this._formLayoutValidator.validateField(formField, columns, targetRow);
        if (rowError) {
          return rowError;
        }
      } else {
        targetParentId = target.dataset.id;
      }

      // (2) check target is a valid parent
      if (!targetParentId) {
        return 'Drop is not a valid target';
      }

      // (3) check  for path collisions
      const targetParentFormField = this._formFieldRegistry.get(targetParentId);
      const currentParentFormField = this._formFieldRegistry.get(formField._parent);

      if (targetParentFormField !== currentParentFormField) {
        const targetParentPath = this._pathRegistry.getValuePath(targetParentFormField);
        const currentParentPath = this._pathRegistry.getValuePath(currentParentFormField);

        if (targetParentPath.join('.') !== currentParentPath.join('.')) {
          const isDropAllowedByPathRegistry = this._pathRegistry.executeRecursivelyOnFields(
            formField,
            ({ field, isClosed, isRepeatable }) => {
              const options = {
                cutoffNode: currentParentFormField.id,
              };

              const fieldPath = this._pathRegistry.getValuePath(field, options);
              return this._pathRegistry.canClaimPath([...targetParentPath, ...fieldPath], {
                isClosed,
                isRepeatable,
                knownAncestorIds: getAncestryList(targetParentId, this._formFieldRegistry),
              });
            },
          );

          if (!isDropAllowedByPathRegistry) {
            return 'Drop not allowed by path registry';
          }
        }
      }
    }
  }

  moveField(element, targetFormField, position) {
    const formFieldNode = element.querySelector('.fjs-element');
    const formField = this._formFieldRegistry.get(formFieldNode.dataset.id);

    this._modeling.moveFormField(formField, targetFormField, position);
  }

  createNewField(element, targetFormField, position) {
    const type = element.dataset.fieldType;

    this._modeling.addFormField({ type }, targetFormField, position);
  }

  handleRowDrop(el, target, source, sibling) {
    const targetFormField = this._formFieldRegistry.get(target.dataset.id);
    const rowNode = el.querySelector('.fjs-layout-row');
    const row = this._formLayouter.getRow(rowNode.dataset.rowId);

    const [first, ...others] = row.components.map((id) => this._formFieldRegistry.get(id));

    // move the first field of the row before the sibling row, the others next to it
    this._modeling.moveFormField(first, targetFormField, this.getPosition(null, targetFormField, sibling));

    others.forEach((formField, index) => {
      const { rowIndex } = this._formLayouter.getPosition(first);

      this._modeling.moveFormField(formField, targetFormField, { kind: 'column', rowIndex, index: index + 1 });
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
    const validationError = this.validateDrop(el, target);

    if (validationError) {
      return;
    }

    // (3) detect where to drop field
    const position = this.getPosition(targetRow, targetFormField, sibling);

    // (4) create new field or move existing
    if (isPalette(source)) {
      this.createNewField(el, targetFormField, position);
    } else {
      this.moveField(el, targetFormField, position);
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

      accepts: (el, target) => {
        unsetDropNotAllowed(target);

        // allow dropping rows only between rows
        if (el.classList.contains(DRAG_ROW_MOVE_CLS)) {
          return !target.classList.contains(DROP_CONTAINER_HORIZONTAL_CLS);
        }

        // validate field drop
        const validationError = this.validateDrop(el, target);

        if (validationError) {
          // set error feedback to row
          setDropNotAllowed(target);
        }

        return !target.classList.contains(DRAG_NO_DROP_CLS);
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
