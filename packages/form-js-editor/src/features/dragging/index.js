import { ModelingModule } from '../modeling';
import { PlacementPreviewModule } from '../placement-preview';

import { Dragging } from './Dragging';
import { FormFieldDragging } from './FormFieldDragging';

export const DraggingModule = {
  __depends__: [ModelingModule, PlacementPreviewModule],
  dragging: ['type', Dragging],
  formFieldDragging: ['type', FormFieldDragging],
};

export { Dragging, FormFieldDragging };
