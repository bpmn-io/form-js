import { useEffect } from 'preact/hooks';

import { useService } from '../hooks/useService';

import { MoveIcon, MoveRowIcon } from './icons';

/**
 * The actions of the selected form field, grouped by kind: grips to move
 * its row and the form field, add actions and other actions, such as delete.
 *
 * The grips move on touch, too, where dragging a form field scrolls.
 */
export function ContextPad(props) {
  const { field } = props;

  const formFieldContextActions = useService('formFieldContextActions');
  const formFieldDragging = useService('formFieldDragging');
  const formLayouter = useService('formLayouter');
  const placementPreview = useService('placementPreview');
  const translate = useService('translate');

  // no line stays behind if the pad goes away while an entry is hovered
  useEffect(() => () => placementPreview.clear('contextPad'), [placementPreview]);

  const entries = Object.entries(formFieldContextActions.getEntries(field)).filter(
    ([, entry]) => entry.group !== 'morph',
  );

  const row = formLayouter.getRowForField(field);

  const addEntries = entries.filter(([, entry]) => entry.group === 'add');
  const otherEntries = entries.filter(([, entry]) => entry.group !== 'add');

  const renderEntry = ([id, entry]) => {
    const Icon = entry.icon;

    const { target } = entry;

    return (
      <button
        key={id}
        type="button"
        class="fjs-context-pad-item"
        data-action={id}
        title={entry.title}
        aria-label={entry.title}
        disabled={entry.disabled}
        onClick={entry.action}
        onMouseEnter={target ? () => placementPreview.show('contextPad', target) : undefined}
        onMouseLeave={target ? () => placementPreview.clear('contextPad') : undefined}>
        {typeof Icon === 'function' ? <Icon aria-hidden="true" /> : null}
      </button>
    );
  };

  const moveEntries = [
    row && row.components.length > 1 ? (
      <span
        key="move-row"
        class="fjs-context-pad-item fjs-context-pad-grip fjs-context-pad-row-grip"
        data-action="move-row"
        title={translate('Drag to move row')}
        onPointerDown={(event) => formFieldDragging.startMoveRow(event, row)}>
        <MoveRowIcon aria-hidden="true" />
      </span>
    ) : null,
    <span
      key="move"
      class="fjs-context-pad-item fjs-context-pad-grip"
      data-action="move"
      title={translate('Drag to move')}
      onPointerDown={(event) => formFieldDragging.startMove(event, field)}>
      <MoveIcon aria-hidden="true" />
    </span>,
  ].filter(Boolean);

  const groups = [moveEntries, addEntries.map(renderEntry), otherEntries.map(renderEntry)].filter(
    (group) => group.length,
  );

  return (
    <div
      class="fjs-context-pad"
      role="toolbar"
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => event.stopPropagation()}>
      {groups.map((group, index) => [
        index ? <span key={`separator-${index}`} class="fjs-context-pad-separator" /> : null,
        group,
      ])}
    </div>
  );
}
