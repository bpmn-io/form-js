import { isContainer } from '@bpmn-io/form-js-viewer';
import { simpleBoolEntryFactory } from './factories';

export function GroupAppearanceEntry(props) {
  const { field, translate } = props;

  const { type } = field;

  if (!isContainer(field) || type === 'default') {
    return [];
  }

  const entries = [
    simpleBoolEntryFactory({
      id: 'showOutline',
      path: ['showOutline'],
      label: translate('Show outline'),
      isTrueDefault: true,
      props,
    }),
  ];

  return entries;
}
