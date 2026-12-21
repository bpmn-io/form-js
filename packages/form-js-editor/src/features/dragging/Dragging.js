import { isKey } from 'diagram-js/lib/features/keyboard/KeyboardUtil';

const DEFAULT_THRESHOLD = 4;

const SCROLL_ZONE = 48;

/**
 * @typedef { { x: number, y: number } } Point
 *
 * @typedef { {
 *   data?: Object,
 *   threshold?: number,
 *   autoScroll?: boolean,
 *   cursor?: string,
 *   autoActivate?: boolean
 * } } DragOptions
 *
 * `data` is available to all listeners via `context.data`.
 *
 * With `autoActivate`, the drag starts right away, follows the pointer
 * without a button held and completes on the next click, e.g. to place
 * what got clicked in a palette. A click outside of the editor cancels it.
 *
 * @typedef { {
 *   prefix: string,
 *   data: Object,
 *   options: DragOptions,
 *   start: Point,
 *   pointer: Point,
 *   active: boolean,
 *   pointerId?: number,
 *   raf?: number
 * } } DragContext
 */

/**
 * The pointer lifecycle of drag interactions, e.g. moving or resizing form fields:
 * a drag starts beyond a small threshold, does not click once completed,
 * scrolls the form near its edges and is cancelled via escape.
 *
 * Supports a click-to-place mode, cf. `DragOptions#autoActivate`.
 *
 * Fires, with `{ context }`, for a drag of the given prefix:
 *
 *   * `<prefix>.start` once the pointer moved beyond the threshold
 *   * `<prefix>.move` on every pointer move and scroll
 *   * `<prefix>.end` once the drag completes
 *   * `<prefix>.cancel` once the drag is cancelled
 *   * `<prefix>.cleanup` after any drag that started, completed or not
 *
 * Fires each of these as a generic `drag.<type>` event, too, for drags of any prefix.
 */
export class Dragging {
  /**
   * @param {import('../../core/EventBus').EventBus} eventBus
   * @param { { container: Element } } renderConfig
   */
  constructor(eventBus, renderConfig) {
    this._eventBus = eventBus;
    this._container = renderConfig.container;

    /** @type {DragContext|null} */
    this._context = null;

    this._onPointerMove = this._onPointerMove.bind(this);
    this._onPointerUp = this._onPointerUp.bind(this);
    this._onPlacePointerDown = this._onPlacePointerDown.bind(this);
    this._onClick = this._onClick.bind(this);
    this._onKeyDown = this._onKeyDown.bind(this);
    this._onScroll = this._onScroll.bind(this);
    this._autoScroll = this._autoScroll.bind(this);

    // a drag works on what it started with
    eventBus.on(['commandStack.changed', 'detach', 'form.clear', 'form.destroy'], () => this.cancel());
  }

  /**
   * Prepare a drag; it starts once the pointer moves beyond the threshold.
   *
   * @param {PointerEvent|MouseEvent} event
   * @param {string} prefix of the events fired, e.g. `move`
   * @param {DragOptions} [options]
   *
   * @return {boolean} whether the drag got prepared
   */
  init(event, prefix, options = {}) {
    if (event.button !== 0 || this._context) {
      return false;
    }

    const point = { x: event.clientX, y: event.clientY };

    this._context = {
      prefix,
      data: options.data || {},
      options,
      start: point,
      pointer: point,
      active: false,

      // a held drag follows the pointer that started it
      pointerId: !options.autoActivate && 'pointerId' in event ? event.pointerId : undefined,
    };

    document.addEventListener('pointermove', this._onPointerMove);
    document.addEventListener('keydown', this._onKeyDown, true);

    if (options.autoActivate) {
      // other interactions in the editor do not start while placing
      document.addEventListener('pointerdown', this._onPlacePointerDown, true);
      document.addEventListener('click', this._onClick, true);
    } else {
      document.addEventListener('pointerup', this._onPointerUp);
      document.addEventListener('pointercancel', this._onPointerUp);
    }

    if (options.autoActivate || getThreshold(options) === 0) {
      this._start();
    }

    return true;
  }

  /**
   * @return {boolean} whether a drag is in progress
   */
  isActive() {
    return !!(this._context && this._context.active);
  }

  /**
   * @return {DragContext|null}
   */
  getContext() {
    return this._context;
  }

  /**
   * Cancel the current drag, if any.
   */
  cancel() {
    if (this._context) {
      this._end();
    }
  }

  _onPointerMove(event) {
    const context = this._context;

    if (isOtherPointer(context, event)) {
      return;
    }

    context.pointer = { x: event.clientX, y: event.clientY };

    if (!context.active) {
      const { start, pointer } = context;

      if (Math.hypot(pointer.x - start.x, pointer.y - start.y) < getThreshold(context.options)) {
        return;
      }

      this._start();
    }

    event.preventDefault();

    this._move();
  }

  _onPointerUp(event) {
    const context = this._context;

    if (isOtherPointer(context, event)) {
      return;
    }

    if (!context.active || event.type === 'pointercancel') {
      return this._end();
    }

    // a drag does not click
    document.addEventListener('click', preventClick, true);
    setTimeout(() => document.removeEventListener('click', preventClick, true));

    context.pointer = { x: event.clientX, y: event.clientY };

    this._move();

    this._end(true);
  }

  _onPlacePointerDown(event) {
    if (this._isOutside(event)) {
      return this._end();
    }

    preventClick(event);
  }

  _onClick(event) {
    if (this._isOutside(event)) {
      return this._end();
    }

    preventClick(event);

    this._context.pointer = { x: event.clientX, y: event.clientY };

    this._move();

    this._end(true);
  }

  /**
   * Placing ends on interactions outside of the editor, without consuming them.
   *
   * @param {Event} event
   *
   * @return {boolean}
   */
  _isOutside(event) {
    return !this._container.contains(/** @type {Node} */ (event.target));
  }

  _onKeyDown(event) {
    if (!isKey(['Escape', 'Esc'], event)) {
      return;
    }

    if (this.isActive()) {
      event.preventDefault();
      event.stopPropagation();
    }

    this._end();
  }

  _onScroll() {
    if (this.isActive()) {
      this._move();
    }
  }

  _start() {
    const context = this._context;
    const { options } = context;

    context.active = true;

    const selection = window.getSelection();

    if (selection) {
      selection.removeAllRanges();
    }

    if (options.cursor) {
      document.body.classList.add(options.cursor);
    }

    window.addEventListener('scroll', this._onScroll, true);

    this._fire('start');

    if (options.autoScroll) {
      context.raf = requestAnimationFrame(this._autoScroll);
    }

    this._move();
  }

  _move() {
    this._fire('move');
  }

  /**
   * @param {string} type
   * @param {DragContext} [context]
   */
  _fire(type, context = this._context) {
    this._eventBus.fire(`drag.${type}`, { context });

    this._eventBus.fire(`${context.prefix}.${type}`, { context });
  }

  _autoScroll() {
    const context = this._context;

    if (!context || !context.active) {
      return;
    }

    const scrollContainer = this._container.querySelector('.fjs-form-container');

    if (scrollContainer) {
      const bounds = scrollContainer.getBoundingClientRect();

      const { x, y } = context.pointer;

      let dy = 0;

      if (x > bounds.left && x < bounds.right) {
        if (y < bounds.top + SCROLL_ZONE) {
          dy = -(bounds.top + SCROLL_ZONE - y) / 3;
        } else if (y > bounds.bottom - SCROLL_ZONE) {
          dy = (y - bounds.bottom + SCROLL_ZONE) / 3;
        }
      }

      if (dy) {
        scrollContainer.scrollTop += dy;
      }
    }

    context.raf = requestAnimationFrame(this._autoScroll);
  }

  /**
   * @param {boolean} [complete=false]
   */
  _end(complete = false) {
    const context = this._context;

    this._context = null;

    document.removeEventListener('pointermove', this._onPointerMove);
    document.removeEventListener('pointerup', this._onPointerUp);
    document.removeEventListener('pointercancel', this._onPointerUp);
    document.removeEventListener('pointerdown', this._onPlacePointerDown, true);
    document.removeEventListener('click', this._onClick, true);
    document.removeEventListener('keydown', this._onKeyDown, true);

    if (!context || !context.active) {
      return;
    }

    const { options } = context;

    cancelAnimationFrame(context.raf);

    window.removeEventListener('scroll', this._onScroll, true);

    if (options.cursor) {
      document.body.classList.remove(options.cursor);
    }

    this._fire(complete ? 'end' : 'cancel', context);

    this._fire('cleanup', context);
  }
}

Dragging.$inject = ['eventBus', 'config.renderer'];

// helpers //////////

function getThreshold(options) {
  return 'threshold' in options ? options.threshold : DEFAULT_THRESHOLD;
}

function preventClick(event) {
  event.preventDefault();
  event.stopPropagation();
}

/**
 * @param {DragContext} context
 * @param {PointerEvent} event
 *
 * @return {boolean}
 */
function isOtherPointer(context, event) {
  return context.pointerId !== undefined && event.pointerId !== context.pointerId;
}
