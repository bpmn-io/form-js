import { Page } from '@bpmn-io/form-js-viewer';

import { useService } from '../../hooks';

/**
 * Shows the page position next to its label.
 */
export function EditorPage(props) {
  const { field } = props;

  const formFieldRegistry = useService('formFieldRegistry');
  const translate = useService('translate');

  const index = formFieldRegistry.getForm().components.indexOf(field);

  const marker = translate('Page {number}', { number: index + 1 });
  const label = field.label ? `${marker} · ${field.label}` : marker;

  return <Page {...props} field={{ ...field, label }} showLabel />;
}

EditorPage.config = {
  ...Page.config,
  escapeGridRender: false,
};
