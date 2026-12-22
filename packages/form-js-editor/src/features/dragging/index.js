import { ModelingModule } from '../modeling';
import { PlacementPreviewModule } from '../placement-preview';

import { Dragging } from './Dragging';
import { FormFieldDragging } from './FormFieldDragging';
import { PagingDragging } from './PagingDragging';

export const DraggingModule = {
  __depends__: [ModelingModule, PlacementPreviewModule],
  __init__: ['pagingDragging'],
  dragging: ['type', Dragging],
  formFieldDragging: ['type', FormFieldDragging],
  pagingDragging: ['type', PagingDragging],
};

export { Dragging, FormFieldDragging, PagingDragging };
