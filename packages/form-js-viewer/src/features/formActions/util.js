/**
 * @param {string} role of a footer action
 * @param { { page: Object|null, isFirst: boolean, isLast: boolean } } pageState
 *
 * @returns {boolean} whether the action applies at the current page position
 */
export function isActionOnPage(role, pageState) {
  const { page, isFirst, isLast } = pageState;

  if (role === 'previous') {
    return !!page && !isFirst;
  }

  if (role === 'next') {
    return !!page && !isLast;
  }

  if (role === 'submit') {
    return isLast;
  }

  return true;
}
