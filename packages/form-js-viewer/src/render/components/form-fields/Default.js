import { useContext, useEffect, useLayoutEffect, useReducer, useRef, useState } from 'preact/hooks';
import { FormRenderContext } from '../../context';
import { useService } from '../../hooks';
import { FormField } from '../FormField';
import { ChildrenRenderer } from './parts/ChildrenRenderer';
import { PagingHeader } from './parts/PagingHeader';
import { isFormControls } from '../../../features/form-controls/util';

export function Default(props) {
  const { Empty } = useContext(FormRenderContext);

  const paging = useService('paging', false);

  const last = props.field.components.at(-1);
  const footer = last && isFormControls(last) ? last : null;

  const fullProps = { ...props, Empty };

  if (paging && paging.isPaged()) {
    return <PagedChildrenRenderer {...fullProps} paging={paging} footer={footer} />;
  }

  return <ChildrenRenderer {...fullProps} />;
}

const NON_SUBMITTING_INPUT_TYPES = ['button', 'submit', 'reset', 'file'];

/**
 * Renders all pages, showing only the current one, plus page navigation.
 */
function PagedChildrenRenderer(props) {
  const { field, paging, footer, disabled, readonly, ...restProps } = props;

  const eventBus = useService('eventBus');
  const translate = useService('translate');
  const pagingConfig = useService('config.paging', false);
  const config = useService('config.formControls', false);
  const form = useService('form');

  const [, forceUpdate] = useReducer((count) => count + 1, 0);
  const [announcement, setAnnouncement] = useState('');

  const rootRef = useRef(null);
  const previousPageId = useRef(null);

  // re-render on navigation and on changes that may include or exclude pages
  useEffect(() => {
    eventBus.on(['paging.changed', 'changed'], forceUpdate);

    return () => eventBus.off(['paging.changed', 'changed'], forceUpdate);
  }, [eventBus]);

  const pageState = paging.getState();
  const { page: currentPage, pages, index, isFirst, isLast } = pageState;
  const header = pagingConfig?.header;
  const { properties } = form._getState();

  // move focus to and announce a new page, not on first render
  useLayoutEffect(() => {
    if (currentPage && previousPageId.current && previousPageId.current !== currentPage.id) {
      rootRef.current.querySelector(`[data-page-id="${currentPage.id}"] .fjs-form-field-page`).focus();

      const position = { number: index + 1, total: pages.length, label: currentPage.label };

      setAnnouncement(
        currentPage.label
          ? translate('Page {number} of {total}: {label}', position)
          : translate('Page {number} of {total}', position),
      );
    }

    previousPageId.current = currentPage ? currentPage.id : previousPageId.current;

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPage]);

  // <Enter> in a field moves to the next page; on the last page the form submits as usual
  const onKeyDown = (event) => {
    const { target } = event;

    if (
      event.key !== 'Enter' ||
      event.defaultPrevented ||
      event.isComposing ||
      target.tagName !== 'INPUT' ||
      NON_SUBMITTING_INPUT_TYPES.includes(target.type) ||
      !currentPage ||
      isLast
    ) {
      return;
    }

    // prevent implicit submission of the whole form
    event.preventDefault();

    if (config?.render === false) {
      return;
    }

    if (!footer) {
      paging.next();
      return;
    }

    const controls = form.get('formControls');
    const next = controls
      .getAll()
      .find((action) => action.placement === 'footer' && action.role === 'next' && action.available);

    if (next) {
      controls.invoke(next.id);
    }
  };

  return (
    <div ref={rootRef} class="fjs-vertical-layout fjs-children fjs-pages" onKeyDown={onKeyDown}>
      <div class="fjs-sr-only" role="status" aria-live="polite">
        {announcement}
      </div>
      {header && currentPage && (
        <PagingHeader paging={paging} variant={header} disabled={properties.disabled && !properties.readOnly} />
      )}
      {(footer ? field.components.slice(0, -1) : field.components).map((page) => (
        <div key={page.id} data-page-id={page.id} hidden={page !== currentPage}>
          <FormField {...restProps} disabled={disabled} readonly={readonly} field={page} pageState={pageState} />
        </div>
      ))}
      {footer && (
        <div class="fjs-layout-row">
          <FormField {...restProps} field={footer} pageState={pageState} />
        </div>
      )}
      {currentPage && !footer && config?.render !== false && (
        <div class="fjs-layout-row fjs-page-navigation">
          {!isFirst && (
            <NavigationButton
              class="fjs-page-previous fjs-button-secondary"
              disabled={disabled}
              onClick={() => paging.previous()}>
              {translate('Back')}
            </NavigationButton>
          )}
          {/* distinct keys keep a clicked Next from turning into Submit before its default action */}
          {isLast ? (
            <NavigationButton key="submit" class="fjs-page-submit" type="submit" disabled={disabled || readonly}>
              {translate('Submit')}
            </NavigationButton>
          ) : (
            <NavigationButton key="next" class="fjs-page-next" disabled={disabled} onClick={() => paging.next()}>
              {translate('Next')}
            </NavigationButton>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * A navigation button, laid out like a button field in a column sized to its content.
 */
function NavigationButton(props) {
  const { class: className, type = 'button', ...buttonProps } = props;

  return (
    <div class="fjs-layout-column fjs-layout-column-auto">
      <div class="fjs-element">
        <div class="fjs-form-field fjs-form-field-button">
          <button {...buttonProps} type={type} class={`fjs-button ${className}`} />
        </div>
      </div>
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
