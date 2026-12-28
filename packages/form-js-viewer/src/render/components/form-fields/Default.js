import { useContext, useEffect, useLayoutEffect, useReducer, useRef } from 'preact/hooks';
import { FormRenderContext } from '../../context';
import { useService } from '../../hooks';
import { FormField } from '../FormField';
import { ChildrenRenderer } from './parts/ChildrenRenderer';
import { FormActionBar } from './parts/FormActionBar';
import { PagingHeader } from './parts/PagingHeader';

export function Default(props) {
  const { Empty } = useContext(FormRenderContext);

  const paging = useService('paging', false);
  const formActions = useService('formActions', false);

  const footer = formActions && formActions.isRendered() ? <FormActionBar /> : null;

  const fullProps = { ...props, Empty, footer };

  if (paging && paging.isPaged()) {
    return <PagedChildrenRenderer {...fullProps} paging={paging} />;
  }

  return <ChildrenRenderer {...fullProps} />;
}

const NON_SUBMITTING_INPUT_TYPES = ['button', 'submit', 'reset', 'file'];

/**
 * Renders all pages, showing only the current one. The host application navigates via `paging`.
 */
function PagedChildrenRenderer(props) {
  const { field, paging, footer, ...restProps } = props;

  const eventBus = useService('eventBus');
  const formActions = useService('formActions', false);
  const pagingConfig = useService('config.paging', false);

  const [, forceUpdate] = useReducer((count) => count + 1, 0);

  const rootRef = useRef(null);
  const previousPageId = useRef(null);

  useEffect(() => {
    eventBus.on('paging.changed', forceUpdate);

    return () => eventBus.off('paging.changed', forceUpdate);
  }, [eventBus]);

  const { page: currentPage, isLast } = paging.getState();

  // move focus to a new page, not on first render
  useLayoutEffect(() => {
    if (currentPage && previousPageId.current && previousPageId.current !== currentPage.id) {
      rootRef.current.querySelector(`[data-page-id="${currentPage.id}"] .fjs-form-field-page`).focus();
    }

    previousPageId.current = currentPage ? currentPage.id : previousPageId.current;
  }, [currentPage]);

  // <Enter> in a field submits on the last page only; the submit button of a
  // later, hidden page would otherwise submit the form implicitly.
  // Before the last page, it moves to the next page if the form renders its actions.
  const onKeyDown = (event) => {
    const { target } = event;

    if (
      event.key !== 'Enter' ||
      event.isComposing ||
      target.tagName !== 'INPUT' ||
      NON_SUBMITTING_INPUT_TYPES.includes(target.type) ||
      isLast
    ) {
      return;
    }

    event.preventDefault();

    const next =
      footer &&
      formActions
        .getAll()
        .find(({ role, placement, available }) => role === 'next' && placement === 'footer' && available);

    if (next) {
      formActions.invoke(next.id);
    }
  };

  return (
    <div ref={rootRef} class="fjs-vertical-layout fjs-children fjs-pages" onKeyDown={onKeyDown}>
      {pagingConfig?.renderHeader && currentPage && (
        <PagingHeader paging={paging} variant={pagingConfig.renderHeader} disabled={restProps.disabled} />
      )}
      {field.components.map((page) => (
        <div key={page.id} data-page-id={page.id} hidden={page !== currentPage}>
          <FormField {...restProps} field={page} />
        </div>
      ))}
      {footer}
    </div>
  );
}

Default.config = {
  type: 'default',
  keyed: false,
  label: null,
  group: null,
  create: (options = {}) => ({
    components: [],
    ...options,
  }),
  getSubheading: (field) => field.id,
};
