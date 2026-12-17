import { useService } from '../../../hooks';

/**
 * Renders the page header like a regular root field, aligned with the page content.
 */
export function PagingHeader(props) {
  return (
    <div class="fjs-layout-row">
      <div class="fjs-layout-column">
        <div class="fjs-element">
          <PagingHeaderContent {...props} />
        </div>
      </div>
    </div>
  );
}

function PagingHeaderContent(props) {
  const { paging, variant, disabled } = props;

  const translate = useService('translate');
  const { page: current, pages, index } = paging.getState();

  if (variant === 'progress') {
    return (
      <div class="fjs-form-field fjs-paging-header fjs-paging-progress">
        {current.label
          ? translate('Page {number} of {total} · {label}', {
              number: index + 1,
              total: pages.length,
              label: current.label,
            })
          : translate('Page {number} of {total}', { number: index + 1, total: pages.length })}
      </div>
    );
  }

  return (
    <nav class="fjs-form-field fjs-paging-header fjs-paging-steps" aria-label={translate('Pages')}>
      <ol>
        {pages.map((page, pageIndex) => (
          <li key={page.id}>
            <button
              type="button"
              class="fjs-paging-step"
              aria-current={page === current ? 'step' : undefined}
              disabled={disabled}
              onClick={() => paging.goTo(page.id)}>
              <span class="fjs-paging-step-number">{pageIndex + 1}</span>
              {page.label || translate('Page {number}', { number: pageIndex + 1 })}
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}
