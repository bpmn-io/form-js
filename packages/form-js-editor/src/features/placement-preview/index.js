import { PlacementFeedback } from './PlacementFeedback';
import { PlacementPreview } from './PlacementPreview';
import { PagingPreview } from './PagingPreview';

export const PlacementPreviewModule = {
  __init__: ['placementFeedback', 'pagingPreview'],
  placementFeedback: ['type', PlacementFeedback],
  placementPreview: ['type', PlacementPreview],
  pagingPreview: ['type', PagingPreview],
};

export { PlacementFeedback, PlacementPreview, PagingPreview };
