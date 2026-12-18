export function isFormControls(field) {
  return field.type === 'formcontrols';
}

/**
 * Whether the action is meaningful at the current page position.
 */
export function isActionOnPage(role, placement, state) {
  if (role === 'previous') {
    return !!state?.page && !state.isFirst;
  }

  if (role === 'next') {
    return !!state?.page && !state.isLast;
  }

  if (role === 'submit' && placement === 'footer' && state) {
    return state.isLast;
  }

  return true;
}
