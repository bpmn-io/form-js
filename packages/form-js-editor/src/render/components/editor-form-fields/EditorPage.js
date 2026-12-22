import { Label, Page } from '@bpmn-io/form-js-viewer';

import { useService } from '../../hooks';

/**
 * Shows the page position next to its label.
 */
export function EditorPage(props) {
  const { field } = props;

  const formFieldRegistry = useService('formFieldRegistry');

  const index = formFieldRegistry.getForm().components.indexOf(field);

  return <Page {...props} field={{ ...field, label: usePageLabel(field, index + 1) }} showLabel />;
}

EditorPage.config = {
  ...Page.config,
  escapeGridRender: false,
};

/**
 * Encloses the content of a form in the page it gets once a page is placed,
 * cf. `PagingPreview`: framed and labeled as that page renders, in its row.
 *
 * Renders the same elements either way, so the content stays mounted;
 * not enclosing, they add no box of their own.
 */
export function EnclosingFrame(props) {
  const { field: form, enclosing, children } = props;

  const label = usePageLabel({}, 1);

  const domId = `fjs-enclosing-page-${form.id}`;

  const cls = (enclosingCls) => (enclosing ? enclosingCls : 'fjs-editor-unenclosed');

  // laid out as the body of the form, and the page in it
  return (
    <div class={cls('fjs-vertical-layout fjs-children')}>
      <div class={cls('fjs-layout-row')}>
        <div class={cls('fjs-layout-column')} data-field-type={enclosing ? 'page' : undefined}>
          <div class={cls('fjs-element fjs-editor-field fjs-dashed-outlined fjs-editor-enclosing-page')}>
            <div
              class={cls('fjs-form-field fjs-form-field-page fjs-form-field-grouplike')}
              role={enclosing ? 'group' : undefined}
              aria-labelledby={enclosing ? domId : undefined}>
              {enclosing ? <Label id={domId} label={label} /> : null}
              {children}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function usePageLabel(field, number) {
  const translate = useService('translate');

  const marker = translate('Page {number}', { number });

  return field.label ? `${marker} · ${field.label}` : marker;
}
