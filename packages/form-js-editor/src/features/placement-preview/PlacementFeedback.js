import { getFieldElement } from '../../render/DomUtil';

export const FLASH_CLS = 'fjs-editor-flash';

/**
 * Highlights form fields once they got placed.
 *
 * @param { { container: Element } } renderConfig
 * @param {import('../../core/EventBus').EventBus} eventBus
 */
export class PlacementFeedback {
  constructor(renderConfig, eventBus) {
    const flash = (formFields) => {
      // once rendered
      requestAnimationFrame(() => {
        formFields.forEach(({ id }) => {
          const element = getFieldElement(renderConfig.container, id);

          if (!element) {
            return;
          }

          element.classList.add(FLASH_CLS);

          element.addEventListener('animationend', () => element.classList.remove(FLASH_CLS), { once: true });
        });
      });
    };

    eventBus.on(
      ['commandStack.formField.add.postExecuted', 'commandStack.formField.move.postExecuted'],
      ({ context }) => flash([context.formField]),
    );
  }
}

PlacementFeedback.$inject = ['config.renderer', 'eventBus'];
