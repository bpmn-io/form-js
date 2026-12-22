import { useService } from '../hooks';

/**
 * Handles to resize a form field on the grid, left and right,
 * where a row neighbor or the grid permits it.
 */
export function FieldResizer(props) {
  const { field } = props;

  const fieldResizing = useService('fieldResizing');
  const formLayouter = useService('formLayouter');
  const translate = useService('translate');

  // pages take a row of their own, at full width
  if (field.type === 'page') {
    return null;
  }

  const row = formLayouter.getRowForField(field);

  const index = row ? row.components.indexOf(field.id) : 0;

  const handle = (position, title) => (
    <div
      class={`fjs-field-resize-handle fjs-field-resize-handle-${position}`}
      title={title}
      onPointerDown={(event) => fieldResizing.start(event, field, position)}
      // eslint-disable-next-line react/no-unknown-property
      onDblClick={() => fieldResizing.resetWidth(field)}
    />
  );

  return (
    <>
      {index > 0 ? handle('left', translate('Drag to resize, together with the field to the left')) : null}
      {handle('right', translate('Drag to resize, double click to reset to auto width'))}
    </>
  );
}
