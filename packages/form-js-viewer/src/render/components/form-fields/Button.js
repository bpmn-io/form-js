import { formFieldClasses } from '../Util';
import { useService, useSingleLineTemplateEvaluation } from '../../hooks';
import { isActionOnPage } from '../../../features/form-controls/util';

const type = 'button';

export function Button(props) {
  const { disabled, onFocus, onBlur, field, indexes, actionBar, pageState, readonly } = props;

  const { action = 'submit' } = field;

  const form = useService('form');
  const paging = useService('paging', false);

  const evaluatedLabel = useSingleLineTemplateEvaluation(field.label || '', { debug: true });

  const isSignal = action === 'signal';
  const navigates = action === 'previous' || action === 'next';

  if (!actionBar && navigates && paging && !isActionOnPage(action, 'inline', pageState)) {
    return null;
  }

  const onClick = isSignal
    ? () => form._signal({ formField: field, indexes })
    : navigates && paging
      ? () => paging[action]()
      : undefined;
  const secondary = actionBar && !actionBar.primary;

  return (
    <div class={formFieldClasses(type)}>
      <button
        class={secondary ? 'fjs-button fjs-button-secondary' : 'fjs-button'}
        type={isSignal || navigates ? 'button' : action}
        data-action={actionBar ? action : undefined}
        disabled={
          disabled ||
          (actionBar && (actionBar.hidden || (action === 'submit' && readonly) || (isSignal && !field.signal?.name)))
        }
        onClick={onClick}
        onFocus={() => onFocus && onFocus()}
        onBlur={() => onBlur && onBlur()}>
        {evaluatedLabel}
      </button>
    </div>
  );
}

Button.config = {
  type,
  keyed: false,
  name: 'Button',
  group: 'action',
  create: (options = {}) => ({
    label: 'Button',
    action: 'submit',
    ...options,
  }),
};
