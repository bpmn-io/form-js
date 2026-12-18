import { get } from 'min-dash';
import { useService } from '../hooks';

import { SelectEntry, isSelectEntryEdited } from '@bpmn-io/properties-panel';

export function ActionEntry(props) {
  const { editField, field } = props;

  const entries = [];

  entries.push({
    id: 'action',
    component: Action,
    editField: editField,
    field: field,
    isEdited: isSelectEntryEdited,
    isDefaultVisible: (field) => field.type === 'button',
  });

  return entries;
}

function Action(props) {
  const { editField, field, id } = props;

  const path = ['action'];

  const translate = useService('translate');

  const getValue = () => {
    return get(field, path, '');
  };

  const setValue = (value) => {
    if (value !== 'signal' && field.signal) {
      return editField(field, {
        action: value,
        signal: undefined,
      });
    }

    return editField(field, path, value);
  };

  const getOptions = () => [
    {
      label: translate('Submit'),
      value: 'submit',
    },
    {
      label: translate('Reset'),
      value: 'reset',
    },
    {
      label: translate('Previous'),
      value: 'previous',
    },
    {
      label: translate('Next'),
      value: 'next',
    },
    {
      label: translate('Signal'),
      value: 'signal',
    },
  ];

  return SelectEntry({
    element: field,
    getOptions,
    getValue,
    id,
    label: translate('Action'),
    setValue,
  });
}
