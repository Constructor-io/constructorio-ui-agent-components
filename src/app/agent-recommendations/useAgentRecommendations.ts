import type { IAgentRecommendationsProps, IProduct } from '@src/types';

import useCioClient from '../shared/hooks/useCioClient';
import useViewportTracking from '../shared/hooks/useViewportTracking';

import useAgentRecommendationsData, {
  type RecommendationsData,
} from './useAgentRecommendationsData';
import useAgentRecommendationsTracking from './useAgentRecommendationsTracking';

/**
 * Everything CioAgentRecommendations renders and tracks: the pod's state, the refinement options,
 * the ref that sends the view event, and the click tracking for its cards.
 */
export default function useAgentRecommendations(
  props: IAgentRecommendationsProps
): RecommendationsData & {
  /** Attach to the pod's outermost element: it sends the recommendation view event. */
  containerRef: (node: HTMLElement | null) => void;
  /** Sends a product's click. */
  trackClick: (product: IProduct, index: number) => void;
} {
  const { abTest, trackingConfigs } = props;
  const isControl = !!abTest?.isControl;
  const client = useCioClient(props, 'agent-recommendations');
  const data = useAgentRecommendationsData(props, client);
  const { products, resultId } = data;

  const tracking = useAgentRecommendationsTracking({
    client: trackingConfigs?.enabled === false ? null : client,
    podId: props.podId,
    itemId: props.itemId,
    products,
    resultId,
  });
  const containerRef = useViewportTracking({
    onView: tracking.trackView,
    // The control arm's placeholder has nothing to load, so its view counts as soon as it is seen.
    contentKey: isControl
      ? 'control'
      : (products.length > 0 && resultId) || null,
  });

  return { ...data, containerRef, trackClick: tracking.trackClick };
}
