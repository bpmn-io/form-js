import { Actions, Group } from '@bpmn-io/form-js-viewer';

import { useService } from '../../hooks';

/**
 * Shows form actions as a labeled container of buttons.
 */
export function EditorActions(props) {
  const translate = useService('translate');

  return <Group {...props} field={{ ...props.field, label: translate('Form actions') }} />;
}

EditorActions.config = {
  ...Actions.config,
  escapeGridRender: false,
};
