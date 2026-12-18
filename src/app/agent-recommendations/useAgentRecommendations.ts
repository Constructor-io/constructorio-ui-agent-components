import { useEffect } from 'react';

import type { IAgentRecommendationsProps, IProduct } from '@src/types';
import { componentName } from '@src/utils/libraryTag';

import useCioClient from '../shared/hooks/useCioClient';
import useViewportTracking from '../shared/hooks/useViewportTracking';

import { tileKey } from './podModule';
import useAgentRecommendationsData, {
  type RecommendationsData,
} from './useAgentRecommendationsData';
import useAgentRecommendationsTracking from './useAgentRecommendationsTracking';

/** Everything CioAgentRecommendations renders and tracks. */
export interface UseAgentRecommendationsReturn extends RecommendationsData {
  /** Attach to the pod's outermost element: it sends the recommendation view event. */
  containerRef: (node: HTMLElement | null) => void;
  /** Sends a product's click. */
  trackClick: (product: IProduct, index: number) => void;
}

/**
 * Everything CioAgentRecommendations renders and tracks: the pod's state, its item sets, the ref
 * that sends the view event, and the click tracking for its cards.
 */
export default function useAgentRecommendations(
  props: IAgentRecommendationsProps
): UseAgentRecommendationsReturn {
  const { abTest, trackingConfigs } = props;
  const isControl = !!abTest?.isControl;
  const client = useCioClient(props, 'agent-recommendations');
  const trackingOff = trackingConfigs?.enabled === false;

  // The JS client drops every event unless it was created with `sendTrackingEvents: true`, which a
  // site's own client often isn't: say so instead of losing the pod's views and clicks silently.
  const { cioJsClient } = props;
  useEffect(() => {
    if (!cioJsClient || trackingOff) return;
    // `options` is private in the client's types but a plain property at runtime.
    const { options } = cioJsClient as unknown as {
      options?: { sendTrackingEvents?: boolean };
    };
    if (options?.sendTrackingEvents === true) return;
    console.warn(
      `[${componentName('agent-recommendations')}] Your cioJsClient has sendTrackingEvents off, so the pod sends no tracking events. Create it with sendTrackingEvents: true, or set trackingConfigs.enabled to false.`
    );
  }, [cioJsClient, trackingOff]);

  const data = useAgentRecommendationsData(props, client);
  const { products, resultId } = data;

  const tracking = useAgentRecommendationsTracking({
    client: trackingOff ? null : client,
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
    // An item set swaps the tiles without a new response: the new ones are watched for the view.
    tilesKey: products
      .map((product) => tileKey(product.itemId, product.variationId))
      .join(),
  });

  return { ...data, containerRef, trackClick: tracking.trackClick };
}
