import { useService } from '../../../render/hooks';

export function PaletteEntry(props) {
  const { type, label, icon, iconUrl, getPaletteIcon } = props;

  const modeling = useService('modeling');
  const formFieldRegistry = useService('formFieldRegistry');
  const selection = useService('selection');
  const formFieldDragging = useService('formFieldDragging');
  const rules = useService('rules');
  const translate = useService('translate');

  const Icon = getPaletteIcon({ icon, iconUrl, label, type });

  const onClick = (event) => {
    // activated via keyboard (Enter, Space)
    if (event.detail === 0) {
      const form = formFieldRegistry.getForm();

      if (!rules.allowed('formField.add', { formField: { type }, target: form })) {
        return;
      }

      // add new form field as last row
      selection.set(modeling.addFormField({ type }, form));

      return;
    }

    formFieldDragging.startPlace(event, type);
  };

  return (
    <button
      type="button"
      class="fjs-palette-field"
      data-field-type={type}
      title={translate('Create {label} element', { label: translate(label) })}
      onPointerDown={(event) => formFieldDragging.startCreate(event, type)}
      onDragStart={(event) => event.preventDefault()}
      onClick={onClick}>
      {Icon ? <Icon class="fjs-palette-field-icon" width="36" height="36" viewBox="0 0 54 54" /> : null}
      <span class="fjs-palette-field-text">{translate(label)}</span>
    </button>
  );
}
