import { DraggingModule } from '../dragging';
import { ModelingModule } from '../modeling';

import { FieldResizing } from './FieldResizing';

export const ResizingModule = {
  __depends__: [DraggingModule, ModelingModule],
  fieldResizing: ['type', FieldResizing],
};
