import { isPagedForm } from '@bpmn-io/form-js-viewer';

/**
 * Turns a form into a multi-page form, wrapping its content into a single page,
 * or back into a single-page form, unwrapping the content of all pages.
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
      this._wrap(form);
    } else {
      this._unwrap(form);
    }
  }

  execute() {}

  revert() {}

  _wrap(form) {
    const children = [...form.components];

    const page = this._modeling.addFormField({ type: 'page' }, form, 0);

    // move all fields into the page, keeping their rows
    children.forEach((child, index) => {
      const row = this._formLayouter.getRowForField(child);

      this._modeling.moveFormField(child, form, page, 1, index, row, row);
    });
  }

  _unwrap(form) {
    const pages = [...form.components];

    let targetIndex = 0;

    // move the fields of all pages to the root, keeping their rows
    pages.forEach((page) => {
      [...page.components].forEach((child) => {
        const row = this._formLayouter.getRowForField(child);

        this._modeling.moveFormField(child, page, form, 0, targetIndex++, row, row);
      });
    });

    pages.forEach((page) => this._modeling.removeFormField(page, form, targetIndex));
  }
}

UpdatePagingHandler.$inject = ['formFieldRegistry', 'formLayouter', 'modeling'];
