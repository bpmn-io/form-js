import { useService } from '../../hooks';
import { FormField } from '../FormField';
import { isActionOnPage } from '../../../features/form-controls/util';

/**
 * The form's action bar. Groups its buttons without a box of its own, so they sit
 * in the surrounding layout row like any other field, sized to their content.
 */
export function FormControls(props) {
  const { field, pageState } = props;

  const config = useService('config.formControls', false);
  const translate = useService('translate');

  const hidden = config?.render === false;

  const buttons = field.components.filter((button) => isActionOnPage(button.action || 'submit', 'footer', pageState));

  // one primary action: the first applicable next or submit
  const primary = buttons.find((button) => ['next', 'submit'].includes(button.action || 'submit'));

  return (
    <div class="fjs-form-actions" role="group" aria-label={translate('Form controls')} hidden={hidden}>
      {buttons.map((button) => (
        <FormField {...props} key={button.id} field={button} actionBar={{ hidden, primary: button === primary }} />
      ))}
    </div>
  );
}

FormControls.config = {
  type: 'formcontrols',
  keyed: false,
  name: 'Form controls',
  group: 'container',
  escapeGridRender: true,
  create: (options = {}) => ({ components: [], ...options }),
};
