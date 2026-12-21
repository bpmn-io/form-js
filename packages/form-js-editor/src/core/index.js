import { FieldFactory, Importer, PathRegistry } from '@bpmn-io/form-js-viewer';

import { EventBus } from './EventBus';
import { DebounceFactory } from './Debounce';
import { FormFieldEntries } from './FormFieldEntries';
import { FormFieldRegistry } from './FormFieldRegistry';
import { FormLayouter } from './FormLayouter';

import { RenderModule } from '../render';

export const CoreModule = {
  __depends__: [RenderModule],
  debounce: ['factory', DebounceFactory],
  eventBus: ['type', EventBus],
  importer: ['type', Importer],
  formFieldEntries: ['type', FormFieldEntries],
  formFieldRegistry: ['type', FormFieldRegistry],
  pathRegistry: ['type', PathRegistry],
  formLayouter: ['type', FormLayouter],
  fieldFactory: ['type', FieldFactory],
};
