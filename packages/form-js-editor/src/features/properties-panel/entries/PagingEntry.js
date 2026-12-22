import { isPagedForm } from '@bpmn-io/form-js-viewer';

import { ToggleSwitchEntry, isToggleSwitchEntryEdited } from '@bpmn-io/properties-panel';

import { useService } from '../hooks';

export function PagingEntry(props) {
  const { field } = props;

  if (field.type !== 'default') {
    return [];
  }

  return [
    {
      id: 'paging',
      component: Paging,
      field,
      isEdited: isToggleSwitchEntryEdited,
    },
  ];
}

function Paging(props) {
  const { field, id } = props;

  const modeling = useService('modeling');
  const translate = useService('translate');

  return ToggleSwitchEntry({
    element: field,
    getValue: () => isPagedForm(field),
    id,
    label: translate('Multi-page'),
    tooltip: translate(
      'Split the form into pages, shown one after another. Use conditions on pages to skip them based on prior input.',
    ),
    inline: true,
    setValue: (value) => modeling.updatePaging(value),
  });
}
