/**
 * @param {Object} form
 *
 * @returns {boolean} whether the form is a multi-page form, i.e. its root components are pages, and its form actions
 */
export function isPagedForm(form) {
  const { components = [] } = form || {};

  return components.some(isPage) && components.every((component) => isPage(component) || component.type === 'actions');
}

/**
 * @param {Object} form
 *
 * @returns {Array<Object>} the pages of a form
 */
export function getPages(form) {
  return (form.components || []).filter(isPage);
}

function isPage(component) {
  return component.type === 'page';
}
