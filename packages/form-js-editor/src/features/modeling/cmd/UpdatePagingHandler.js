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
    const children = form.components.filter((field) => field.type !== 'formcontrols');

    const page = this._modeling.addFormField({ type: 'page' }, form, 0, true);

    // move all fields into the page, keeping their rows
    children.forEach((child, index) => {
      const row = this._formLayouter.getRowForField(child);

      this._modeling.moveFormField(child, form, page, form.components.indexOf(child), index, row, row);
    });
  }

  _unwrap(form) {
    const pages = form.components.filter((field) => field.type === 'page');

    // move the fields of all pages to the root, keeping their rows
    pages.forEach((page) => {
      [...page.components].forEach((child) => {
        const row = this._formLayouter.getRowForField(child);

        this._modeling.moveFormField(child, page, form, 0, form.components.indexOf(page), row, row, true);
      });

      this._modeling.removeFormField(page, form, form.components.indexOf(page));
    });
  }
}

UpdatePagingHandler.$inject = ['formFieldRegistry', 'formLayouter', 'modeling'];
