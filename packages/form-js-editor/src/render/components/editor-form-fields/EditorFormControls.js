import { FormControls, Group } from '@bpmn-io/form-js-viewer';

import { useService } from '../../hooks';

/**
 * Shows form controls as a labeled container that buttons can be dropped into.
 */
export function EditorFormControls(props) {
  const translate = useService('translate');

  return <Group {...props} field={{ ...props.field, label: translate('Form controls') }} />;
}

EditorFormControls.config = {
  ...FormControls.config,
  escapeGridRender: false,
};
