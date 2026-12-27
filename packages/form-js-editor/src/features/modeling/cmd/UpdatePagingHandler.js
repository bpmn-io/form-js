import { isPagedForm } from '@bpmn-io/form-js-viewer';

/**
 * Turns a form into a multi-page form, adding a page that takes its content
 * (cf. `PagingBehavior`), or back into a single-page form, moving the content
 * of all pages to the root.
 *
 * Composed of nested commands, so it undoes atomically.
 */
export class UpdatePagingHandler {
  /**
   * @constructor
   * @param { import('../../../core/FormFieldRegistry').FormFieldRegistry } formFieldRegistry
   * @param { import('@bpmn-io/form-js-viewer').FormLayouter } formLayouter
   * @param { import('../Modeling').Modeling } modeling
   */
  constructor(formFieldRegistry, formLayouter, modeling) {
    this._formFieldRegistry = formFieldRegistry;
    this._formLayouter = formLayouter;
    this._modeling = modeling;
  }

  preExecute(context) {
    const { paged } = context;

    const form = this._formFieldRegistry.getForm();

    if (paged === isPagedForm(form)) {
      return;
    }

    if (paged) {
      this._modeling.addFormField({ type: 'page' }, form);
    } else {
      this._unwrap(form);
    }
  }

  execute() {}

  revert() {}

  _unwrap(form) {
    const pages = form.components.filter((component) => component.type === 'page');

    // the rows of all pages, in order, as laid out before anything moves
    const rows = pages.flatMap((page) =>
      this._formLayouter.getRows(page.id).map((row) => row.components.map((id) => this._formFieldRegistry.get(id))),
    );

    rows.forEach((formFields) => this._modeling.moveFormFields(formFields, form, { kind: 'row' }));

    pages.forEach((page) => this._modeling.removeFormField(page));
  }
}

UpdatePagingHandler.$inject = ['formFieldRegistry', 'formLayouter', 'modeling'];
