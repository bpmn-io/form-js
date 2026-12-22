import { PlacementFeedback } from './PlacementFeedback';
import { PlacementPreview } from './PlacementPreview';

export const PlacementPreviewModule = {
  __init__: ['placementFeedback'],
  placementFeedback: ['type', PlacementFeedback],
  placementPreview: ['type', PlacementPreview],
};

export { PlacementFeedback, PlacementPreview };
