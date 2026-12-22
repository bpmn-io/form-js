import { useService } from '../../../render/hooks';

export function PaletteEntry(props) {
  const { type, label, icon, iconUrl, getPaletteIcon } = props;

  const modeling = useService('modeling');
  const formEditor = useService('formEditor');
  const selection = useService('selection');
  const formFieldDragging = useService('formFieldDragging');
  const translate = useService('translate');

  const Icon = getPaletteIcon({ icon, iconUrl, label, type });

  const onKeyDown = (event) => {
    if (event.code === 'Enter') {
      const { fieldType: type } = event.target.dataset;

      const { schema } = formEditor._getState();

      // add new form field as last row
      const formField = modeling.addFormField({ type }, schema);

      selection.set(formField);
    }
  };

  return (
    <button
      type="button"
      class="fjs-palette-field"
      data-field-type={type}
      title={translate('Create {label} element', { label: translate(label) })}
      onPointerDown={(event) => formFieldDragging.startCreate(event, type)}
      onDragStart={(event) => event.preventDefault()}
      onKeyDown={onKeyDown}>
      {Icon ? <Icon class="fjs-palette-field-icon" width="36" height="36" viewBox="0 0 54 54" /> : null}
      <span class="fjs-palette-field-text">{translate(label)}</span>
    </button>
  );
}
