import { ColumnsEntry } from '../entries';

export function LayoutGroup(field, editField, getService) {
  const { type } = field;

  const translate = getService('translate');

  const parent = field._parent && getService('formFieldRegistry').get(field._parent);

  // laid out by the form, cf. `FieldResizer`
  if (['default', 'page', 'actions'].includes(type) || (parent && parent.type === 'actions')) {
    return null;
  }

  const entries = [...ColumnsEntry({ field, editField })];

  if (entries.length === 0) {
    return null;
  }

  return {
    id: 'layout',
    label: translate('Layout'),
    entries,
  };
}
