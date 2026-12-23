import { PREVIEWING_CLS } from './PlacementPreview';

const HIGH_PRIORITY = 1500;

/**
 * Shows a page placed into a form without pages as what it becomes, cf. `PagingBehavior`:
 * the form content, enclosed in that page, in place of an insertion line.
 * Applies to all ways of placing a page.
 *
 * The form renders the enclosing page, cf. `EnclosingFrame`, while `isEnclosing()`;
 * fires `pagingPreview.changed` when that changes.
 */
export class PagingPreview {
  /**
   * @param { { container: Element } } renderConfig
   * @param {import('../../core/EventBus').EventBus} eventBus
   * @param {import('../../core/FormFieldRegistry').FormFieldRegistry} formFieldRegistry
   */
  constructor(renderConfig, eventBus, formFieldRegistry) {
    this._formFieldRegistry = formFieldRegistry;

    this._enclosing = false;

    eventBus.on('placementPreview.update', HIGH_PRIORITY, ({ request }) => {
      const enclosing = !!request && this._isEnclosing(request);

      if (enclosing !== this._enclosing) {
        this._enclosing = enclosing;

        eventBus.fire('pagingPreview.changed', { enclosing });
      }

      // the enclosing page is the only feedback; the selection steps back as for a line
      if (enclosing) {
        renderConfig.container.classList.add(PREVIEWING_CLS);

        return false;
      }
    });
  }

  /**
   * @return {boolean} whether the form content shows enclosed in a page
   */
  isEnclosing() {
    return this._enclosing;
  }

  /**
   * @param { { target: import('./PlacementPreview').PlacementTarget, options: import('./PlacementPreview').PlacementPreviewOptions } } request
   *
   * @return {boolean}
   */
  _isEnclosing({ target, options }) {
    const { error, formFields = [] } = options;

    const form = this._formFieldRegistry.getForm();

    if (error || !form || target.parent !== form || !formFields.some(isPage)) {
      return false;
    }

    // form actions stay at the root, cf. `PagingBehavior`
    return form.components.some((component) => component.type !== 'actions') && !form.components.some(isPage);
  }
}

PagingPreview.$inject = ['config.renderer', 'eventBus', 'formFieldRegistry'];

// helpers //////////

function isPage(formField) {
  return formField.type === 'page';
}
