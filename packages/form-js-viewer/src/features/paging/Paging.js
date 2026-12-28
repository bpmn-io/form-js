import { merge } from 'min-dash';
import { buildExpressionContext, clone, getAncestryList } from '../../util';
import { getPages, isPagedForm } from './util';

/**
 * Page-by-page navigation for forms whose root components are pages.
 *
 * Off-screen pages stay mounted, so their data, defaults and validation apply
 * as in a single-page form. Pages hidden via `conditional.hide` are excluded.
 *
 * The form renders the current page; the host application renders navigation
 * from `getState()`, updated on `paging.changed`.
 *
 * `paging.changed` carries `getState()`. It fires after every import (a single-page
 * form gets `page: null, pages: []`), on navigation, when submit reveals a page with
 * errors, on reset, and when conditions include or exclude pages. It does not fire on
 * value changes that leave the current page and the included pages unchanged, on
 * validation errors, or when the form turns read-only or disabled.
 */
export class Paging {
  constructor(form, formFieldRegistry, formFieldInstanceRegistry, conditionChecker, eventBus) {
    this._form = form;
    this._formFieldRegistry = formFieldRegistry;
    this._formFieldInstanceRegistry = formFieldInstanceRegistry;
    this._conditionChecker = conditionChecker;
    this._eventBus = eventBus;

    this._currentPageId = null;
    this._changedKey = null;

    // start over on the first page included, notifying in any case
    eventBus.on(['form.clear', 'reset'], () => this._restart());

    eventBus.on('changed', () => this._update());

    eventBus.on('submit', ({ errors }) => this.revealErrors(errors));
  }

  /**
   * @returns {boolean} whether the form is a multi-page form
   */
  isPaged() {
    return isPagedForm(this._formFieldRegistry.getForm());
  }

  /**
   * @returns {Array<Object>} pages currently included, in order
   */
  getPages() {
    if (!this.isPaged()) {
      return [];
    }

    const { data, initialData } = this._form._getState();
    const filteredData = merge(clone(initialData || {}), this._conditionChecker.applyConditions(data, data));

    const context = buildExpressionContext({ this: filteredData, data: filteredData, i: [], parent: null });

    return getPages(this._formFieldRegistry.getForm()).filter((page) => {
      const hide = page.conditional && page.conditional.hide;

      return !hide || this._conditionChecker.check(hide, context) !== true;
    });
  }

  /**
   * @returns {Object|null} the page currently displayed, if any page is included
   */
  getCurrentPage() {
    const pages = this.getPages();

    const current = pages.find((page) => page.id === this._currentPageId);

    if (current || !this._currentPageId) {
      return current || pages[0] || null;
    }

    // current page got excluded: continue with the next included one, else the nearest preceding
    const allPages = getPages(this._formFieldRegistry.getForm());
    const currentIndex = allPages.findIndex((page) => page.id === this._currentPageId);

    return pages.find((page) => allPages.indexOf(page) > currentIndex) || pages[pages.length - 1] || null;
  }

  /**
   * `isFirst` and `isLast` tell whether no included page comes before or after
   * the current one; both hold if there is no current page.
   *
   * @returns {{ page: Object|null, pages: Array<Object>, index: number, isFirst: boolean, isLast: boolean }}
   */
  getState() {
    const pages = this.getPages();
    const page = this.getCurrentPage();
    const index = pages.indexOf(page);

    return {
      page,
      pages,
      index,
      isFirst: !pages[index - 1],
      isLast: !pages[index + 1],
    };
  }

  /**
   * Validate the current page and, if valid, navigate to the next one.
   *
   * @returns {boolean} whether navigation happened
   */
  next() {
    const { pages, index } = this.getState();

    return !!pages[index + 1] && this.goTo(pages[index + 1].id);
  }

  /**
   * Navigate to the previous page, without validation.
   *
   * @returns {boolean} whether navigation happened
   */
  previous() {
    const { pages, index } = this.getState();

    return index > 0 && this.goTo(pages[index - 1].id);
  }

  /**
   * Navigate to an included page. Going back does not validate; going forward
   * validates the current page only, unless the form is read-only.
   *
   * @param {string} id
   *
   * @returns {boolean} whether navigation happened
   */
  goTo(id) {
    const { pages, page: current, index } = this.getState();
    const targetIndex = pages.findIndex((page) => page.id === id);

    if (targetIndex === -1 || targetIndex === index) {
      return false;
    }

    if (targetIndex > index && !this._form._getState().properties.readOnly && !this._validatePage(current)) {
      return false;
    }

    this._setCurrentPage(id);

    return true;
  }

  /**
   * Reveal the first included page with any of the given errors.
   *
   * @param {Object} errors
   */
  revealErrors(errors) {
    const page = this.getPages().find((page) => Object.keys(errors).some((id) => this._isOnPage(id, page)));

    if (page) {
      this._setCurrentPage(page.id);
    }
  }

  /**
   * Commit the page to display, e.g. once conditions exclude the current page.
   */
  _update() {
    const page = this.getCurrentPage();

    this._setCurrentPage(page ? page.id : this._currentPageId);
  }

  _restart() {
    this._currentPageId = null;
    this._changedKey = null;
  }

  /**
   * Fire `paging.changed` if the current page or the included pages changed.
   */
  _setCurrentPage(id) {
    this._currentPageId = id;

    const state = this.getState();

    const key = [state.page && state.page.id, ...state.pages.map((page) => page.id)].join();

    if (key !== this._changedKey) {
      this._changedKey = key;

      this._eventBus.fire('paging.changed', state);
    }
  }

  /**
   * Validate the fields of the given page, keeping errors of other pages untouched.
   *
   * @returns {boolean} whether the page is valid
   */
  _validatePage(page) {
    const fieldInstances = this._formFieldInstanceRegistry.getAllKeyed().filter(({ id }) => this._isOnPage(id, page));

    const pageErrors = this._form._validateFieldInstances(fieldInstances);

    const errors = { ...pageErrors };

    Object.entries(this._form._getState().errors).forEach(([id, fieldErrors]) => {
      if (!this._isOnPage(id, page)) {
        errors[id] = fieldErrors;
      }
    });

    this._form._setState({ errors });

    return !Object.keys(pageErrors).length;
  }

  _isOnPage(id, page) {
    return getAncestryList(id, this._formFieldRegistry).includes(page.id);
  }
}

Paging.$inject = ['form', 'formFieldRegistry', 'formFieldInstanceRegistry', 'conditionChecker', 'eventBus'];
