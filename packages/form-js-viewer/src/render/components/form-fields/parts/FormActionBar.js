import { useEffect, useReducer } from 'preact/hooks';

import { useService } from '../../../hooks';
import { isActionOnPage } from '../../../../features/formActions/util';

const PRIMARY_ROLES = ['next', 'submit'];

/**
 * Renders the form's footer actions in one row, laid out like button fields.
 * Actions that do not apply at the current page position are left out; unavailable ones are disabled.
 * The first _Next_ or _Submit_ is the primary action.
 */
export function FormActionBar() {
  const eventBus = useService('eventBus');
  const formActions = useService('formActions');
  const paging = useService('paging', false);
  const translate = useService('translate');

  const [, forceUpdate] = useReducer((count) => count + 1, 0);

  useEffect(() => {
    eventBus.on('formActions.changed', forceUpdate);

    return () => eventBus.off('formActions.changed', forceUpdate);
  }, [eventBus]);

  const pageState = paging ? paging.getState() : { page: null, isFirst: true, isLast: true };

  const actions = formActions
    .getAll()
    .filter(({ role, placement }) => placement === 'footer' && isActionOnPage(role, pageState));

  const primary = actions.find(({ role }) => PRIMARY_ROLES.includes(role));

  return (
    <div class="fjs-layout-row fjs-form-actions" role="group" aria-label={translate('Form actions')}>
      {actions.map((action) => (
        <div key={action.id} class="fjs-layout-column fjs-layout-column-auto">
          <div class="fjs-element">
            <div class="fjs-form-field fjs-form-field-button">
              <button
                type={action.role === 'submit' ? 'submit' : 'button'}
                class={action === primary ? 'fjs-button' : 'fjs-button fjs-button-secondary'}
                data-action={action.role}
                disabled={!action.available}
                onClick={action.role === 'submit' ? undefined : () => formActions.invoke(action.id)}>
                {action.label}
              </button>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
