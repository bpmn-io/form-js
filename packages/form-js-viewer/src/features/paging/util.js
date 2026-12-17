/**
 * @param {Object} form
 *
 * @returns {boolean} whether the root contains pages and no ordinary fields
 */
export function isPagedForm(form) {
  const { components = [] } = form || {};

  return (
    components.some((component) => component.type === 'page') &&
    components.every((component) => ['page', 'formcontrols'].includes(component.type))
  );
}
