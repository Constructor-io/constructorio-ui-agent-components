import { useEffect, useMemo } from 'react';

import type { IAgentRecommendationsProps, IProduct } from '@src/types';

import { createRecommendationsClient } from '../services/agentRecommendationsClient';

import useRecommendationsData, {
  type RecommendationsData,
} from './useRecommendationsData';
import useRecommendationsTracking from './useRecommendationsTracking';
import useViewportTracking from './useViewportTracking';

/**
 * One client for the requests and the tracking, so both carry the same shopper identity and test
 * cells. The cells are compared by value, so an inline object does not rebuild the client.
 */
function useClient(
  apiKey: string | undefined,
  cioJsClient: IAgentRecommendationsProps['cioJsClient'],
  testCells: Record<string, string> | undefined
) {
  const serializedTestCells = JSON.stringify(testCells ?? null);
  const client = useMemo(
    () =>
      apiKey || cioJsClient
        ? createRecommendationsClient({ apiKey, cioJsClient, testCells })
        : null,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [apiKey, cioJsClient, serializedTestCells]
  );

  // A caller's client owns its own options, so say so rather than dropping the cells silently.
  useEffect(() => {
    if (!cioJsClient || !testCells || Object.keys(testCells).length === 0) {
      return;
    }
    console.warn(
      '[CioAgentRecommendations] abTest.testCells is ignored when you supply your own cioJsClient. Set testCells on that client instead.'
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cioJsClient, serializedTestCells]);

  return client;
}

/**
 * Everything CioAgentRecommendations renders and tracks: the pod's state, the refinement options,
 * the ref that sends the view event, and the click tracking for its cards.
 */
export default function useRecommendationsPod(
  props: IAgentRecommendationsProps
): RecommendationsData & {
  /** Attach to the pod's outermost element: it sends the recommendation view event. */
  containerRef: (node: HTMLElement | null) => void;
  /** Sends a product's click. */
  trackClick: (product: IProduct, index: number) => void;
} {
  const { apiKey, cioJsClient, abTest, trackingConfigs } = props;
  const isControl = !!abTest?.isControl;
  const client = useClient(apiKey, cioJsClient, abTest?.testCells);
  const data = useRecommendationsData({
    ...props,
    cioJsClient: client ?? undefined,
  });
  const { products, resultId } = data;

  const tracking = useRecommendationsTracking({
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
