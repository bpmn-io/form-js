import { isPagedForm } from '@bpmn-io/form-js-viewer';

import { useService } from '../../../render/hooks';
import { validatePaging } from '../../dragging/Dragging';

export function PaletteEntry(props) {
  const { type, label, icon, iconUrl, getPaletteIcon } = props;

  const modeling = useService('modeling');
  const formEditor = useService('formEditor');
  const translate = useService('translate');

  const Icon = getPaletteIcon({ icon, iconUrl, label, type });

  const onKeyDown = (event) => {
    if (event.code === 'Enter') {
      const { fieldType: type } = event.target.dataset;

      const { schema } = formEditor._getState();

      // add new form field to last position, in multi-page forms to the last page
      const target = isPagedForm(schema) && type !== 'page' ? schema.components[schema.components.length - 1] : schema;

      if (validatePaging(schema, [type], target, false)) {
        return;
      }

      modeling.addFormField({ type }, target, target.components.length);
    }
  };

  return (
    <button
      type="button"
      class="fjs-palette-field fjs-drag-copy fjs-no-drop"
      data-field-type={type}
      title={translate('Create {label} element', { label: translate(label) })}
      onKeyDown={onKeyDown}>
      {Icon ? <Icon class="fjs-palette-field-icon" width="36" height="36" viewBox="0 0 54 54" /> : null}
      <span class="fjs-palette-field-text">{translate(label)}</span>
    </button>
  );
}
