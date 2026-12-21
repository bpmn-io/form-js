/**
 * DOM lookups shared by the interactions that place form fields,
 * based on the markup of the editor's render context.
 */

export const FIELD_SELECTOR = '.fjs-editor-field';
export const ROW_SELECTOR = '.fjs-layout-row';
export const BODY_SELECTOR = '.fjs-children[data-id]';

/**
 * @param {Element} container
 *
 * @return {HTMLElement|null} the layer above the form that holds drag and drop feedback
 */
export function getOverlay(container) {
  return container.querySelector('.fjs-editor-overlay');
}

/**
 * @param {Element} container
 * @param {string} id
 *
 * @return {HTMLElement|null} the element that renders the children of the given container field
 */
export function getBodyElement(container, id) {
  return container.querySelector(`.fjs-children[data-id="${CSS.escape(id)}"]`);
}

/**
 * @param {Element} container
 * @param {string} id
 *
 * @return {HTMLElement|null} the element that renders the given form field
 */
export function getFieldElement(container, id) {
  return container.querySelector(`.fjs-element[data-id="${CSS.escape(id)}"]`);
}

/**
 * @param {Element} container
 * @param {string} id
 *
 * @return {HTMLElement|null} the element that renders the given row
 */
export function getRowElement(container, id) {
  return container.querySelector(`${ROW_SELECTOR}[data-row-id="${CSS.escape(id)}"]`);
}

/**
 * @param {Element} body
 *
 * @return {Array<HTMLElement>}
 */
export function getRowElements(body) {
  return /** @type {Array<HTMLElement>} */ (
    Array.from(body.children).filter((element) => element.matches(ROW_SELECTOR))
  );
}

/**
 * @param {Element} row
 *
 * @return {Array<HTMLElement>}
 */
export function getFieldElements(row) {
  return /** @type {Array<HTMLElement>} */ (
    Array.from(row.querySelectorAll(`:scope > .fjs-layout-column > ${FIELD_SELECTOR}`))
  );
}

/**
 * Get the column element (the element that is sized according to the grid) of a field element.
 *
 * @param {Element} fieldElement
 *
 * @return {HTMLElement}
 */
export function getColumnElement(fieldElement) {
  return fieldElement.closest('.fjs-layout-column');
}

/**
 * Convert a point from viewport coordinates to coordinates relative to the given element.
 *
 * @param {Element} element
 * @param { { x: number, y: number } } point
 *
 * @return { { x: number, y: number } }
 */
export function toLocal(element, point) {
  const bounds = element.getBoundingClientRect();

  return {
    x: point.x - bounds.left,
    y: point.y - bounds.top,
  };
}
