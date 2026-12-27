import { getBodyElement, getFieldElements, getOverlay, getRowElements, toLocal } from '../../render/DomUtil';

export const PREVIEWING_CLS = 'fjs-editor-previewing';
export const DROP_TARGET_CLS = 'fjs-editor-drop-target';

/**
 * @typedef { import('../modeling/Modeling').FormFieldPosition } FormFieldPosition
 *
 * @typedef { {
 *   parent: Object,
 *   position?: FormFieldPosition
 * } } PlacementTarget
 *
 * Without a position, a form field goes after the last row of the parent.
 *
 * @typedef { {
 *   error?: boolean,
 *   formFields?: Array<Object>
 * } } PlacementPreviewOptions
 *
 * `formFields` are placed, new (as attrs) or existing ones, if known.
 */

/**
 * Shows where a form field gets placed: a line in the gutter between
 * form fields, the only indicator for all ways of placing form fields.
 *
 * Callers request the line under their own key. The most recent request
 * that is still active shows.
 *
 * Fires `placementPreview.update` with the request shown, if any, before
 * drawing it; a listener may show the outcome differently and return `false`.
 */
export class PlacementPreview {
  /**
   * @param { { container: Element } } renderConfig
   * @param {import('../../core/EventBus').EventBus} eventBus
   */
  constructor(renderConfig, eventBus) {
    this._container = renderConfig.container;

    /** @type { Array<{ key: string, target: PlacementTarget, options: PlacementPreviewOptions }> } */
    this._requests = [];

    eventBus.on('placementPreview.update', ({ request }) => {
      if (request) {
        this._draw(request.target, request.options);
      }
    });

    this._eventBus = eventBus;
  }

  /**
   * Show a line where a form field gets placed, on top of other requests.
   *
   * @param {string} key
   * @param {PlacementTarget} target
   * @param {PlacementPreviewOptions} [options]
   */
  show(key, target, options = {}) {
    this._requests = this._requests.filter((request) => request.key !== key);
    this._requests.push({ key, target, options });

    this._update();
  }

  /**
   * Withdraw the request under the given key.
   *
   * @param {string} key
   */
  clear(key) {
    this._requests = this._requests.filter((request) => request.key !== key);

    this._update();
  }

  _update() {
    this._remove();

    const request = this._requests[this._requests.length - 1] || null;

    this._eventBus.fire('placementPreview.update', { request });
  }

  /**
   * @param {PlacementTarget} target
   * @param {PlacementPreviewOptions} options
   */
  _draw(target, options) {
    const container = this._container;

    const { parent, position = { kind: 'row' } } = target;

    const body = getBodyElement(container, parent.id);
    const overlay = getOverlay(container);

    if (!body || !overlay) {
      return;
    }

    container.classList.add(PREVIEWING_CLS);

    // a receiving container field is marked; the form, filling the canvas, is not
    const element = body.closest('.fjs-editor-field');

    if (element) {
      element.classList.add(DROP_TARGET_CLS);
    }

    const rows = getRowElements(body).map((row) => row.getBoundingClientRect());

    const line = document.createElement('div');

    line.className = 'fjs-editor-drop-line';

    if (options.error) {
      line.classList.add('fjs-editor-drop-line-error');
    }

    /** @type { { x: number, y: number, width: number, height: number } } */
    let bounds;

    if (position.kind === 'row') {
      const { index = Infinity } = position;

      const { left, width } = rows.length ? spanX(rows) : getContentBounds(body);

      let y;

      if (!rows.length) {
        // just above the placeholder text, clear of the container's label
        const text = body.querySelector('.fjs-empty-component-text');

        y = text ? text.getBoundingClientRect().top - 6 : body.getBoundingClientRect().top;
      } else if (index === 0) {
        y = rows[0].top;
      } else if (index >= rows.length) {
        y = rows[rows.length - 1].bottom;
      } else {
        y = (rows[index - 1].bottom + rows[index].top) / 2;
      }

      line.classList.add('fjs-editor-drop-line-horizontal');

      bounds = { x: left, y: y - 1, width, height: 2 };
    } else {
      const row = getRowElements(body)[position.rowIndex];

      const rowBounds = rows[position.rowIndex];

      // form fields meet in the middle of the gutter, clear of their outlines
      const fields = getFieldElements(row).map((field) => field.getBoundingClientRect());

      let x;

      if (position.index === 0) {
        x = fields[0].left;
      } else if (position.index >= fields.length) {
        x = fields[fields.length - 1].right;
      } else {
        x = (fields[position.index - 1].right + fields[position.index].left) / 2;
      }

      line.classList.add('fjs-editor-drop-line-vertical');

      bounds = { x: x - 1, y: rowBounds.top, width: 2, height: rowBounds.height };
    }

    const { x, y } = toLocal(overlay, bounds);

    Object.assign(line.style, {
      left: `${x}px`,
      top: `${y}px`,
      width: `${bounds.width}px`,
      height: `${bounds.height}px`,
    });

    // the line goes on top of everything else, e.g. the drag ghost
    overlay.appendChild(line);

    this._line = line;
  }

  _remove() {
    const container = this._container;

    if (this._line) {
      this._line.remove();
      this._line = null;
    }

    container.classList.remove(PREVIEWING_CLS);

    container.querySelectorAll(`.${DROP_TARGET_CLS}`).forEach((element) => element.classList.remove(DROP_TARGET_CLS));
  }
}

PlacementPreview.$inject = ['config.renderer', 'eventBus'];

// helpers //////////

function spanX(bounds) {
  const left = Math.min(...bounds.map((b) => b.left));
  const right = Math.max(...bounds.map((b) => b.right));

  return { left, width: right - left };
}

function getContentBounds(element) {
  const bounds = element.getBoundingClientRect();
  const style = getComputedStyle(element);

  const paddingLeft = parseFloat(style.paddingLeft) || 0;
  const paddingRight = parseFloat(style.paddingRight) || 0;

  return {
    left: bounds.left + paddingLeft,
    width: bounds.width - paddingLeft - paddingRight,
  };
}
