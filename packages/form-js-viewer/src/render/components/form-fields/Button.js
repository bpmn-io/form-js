import { formFieldClasses } from '../Util';
import { useService, useSingleLineTemplateEvaluation } from '../../hooks';

const type = 'button';

export function Button(props) {
  const { disabled, onFocus, onBlur, field, indexes } = props;

  const { action = 'submit' } = field;

  const form = useService('form');
  const paging = useService('paging', false);

  const evaluatedLabel = useSingleLineTemplateEvaluation(field.label || '', { debug: true });

  const isSignal = action === 'signal';
  const isNavigation = action === 'previous' || action === 'next';

  const onClick = isSignal
    ? () => form._signal({ formField: field, indexes })
    : isNavigation
      ? () => paging && paging[action]()
      : undefined;

  return (
    <div class={formFieldClasses(type)}>
      <button
        class="fjs-button"
        type={isSignal || isNavigation ? 'button' : action}
        disabled={disabled}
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
  search: ['submit', 'reset', 'previous', 'next'],
  create: (options = {}) => ({
    label: 'Button',
    action: 'submit',
    ...options,
  }),
};
