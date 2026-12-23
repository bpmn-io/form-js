/**
 * The actions the author chose for the form. They render with the form's footer actions,
 * cf. `FormActionBar`, rather than in place.
 */
export function Actions() {
  return null;
}

Actions.config = {
  type: 'actions',
  keyed: false,
  name: 'Form actions',
  group: 'action',
  escapeGridRender: true,
  create: (options = {}) => ({
    components: [],
    ...options,
  }),
};
