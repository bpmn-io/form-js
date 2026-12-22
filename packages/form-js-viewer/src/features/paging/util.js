/**
 * @param {Object} form
 *
 * @returns {boolean} whether the form is a multi-page form, i.e. all its root components are pages
 */
export function isPagedForm(form) {
  const { components = [] } = form || {};

  return components.length > 0 && components.every((component) => component.type === 'page');
}
