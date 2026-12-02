import { useCallback, useEffect, useMemo } from 'react';

import type {
  IAgentRecommendationsHookReturn,
  IAgentRecommendationsProps,
  IProduct,
} from '@src/types';

import { createRecommendationsClient } from '../services/agentRecommendationsClient';

import useRecommendationsData, {
  type RecommendationsRefinement,
} from './useRecommendationsData';
import useRecommendationsTracking from './useRecommendationsTracking';
import useViewportTracking, { OWN_TILE_ATTRIBUTE } from './useViewportTracking';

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
 * The pod's state and tracking, plus the refinement options the component renders. Internal: the
 * refinements belong to the current endpoint and are not public API.
 */
export function useRecommendationsPod(props: IAgentRecommendationsProps): {
  pod: IAgentRecommendationsHookReturn;
  refinement: RecommendationsRefinement;
  /** Sends a product's click: for the pod's own cards and `productCard` overrides. */
  trackClick: (product: IProduct, index: number) => void;
} {
  const { apiKey, cioJsClient, abTest, trackingConfigs } = props;
  const isControl = !!abTest?.isControl;
  const client = useClient(apiKey, cioJsClient, abTest?.testCells);
  const { refinement, ...state } = useRecommendationsData({
    ...props,
    cioJsClient: client ?? undefined,
  });
  const { products, resultId } = state;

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

  const { trackClick } = tracking;
  const getProductProps = useCallback<
    IAgentRecommendationsHookReturn['getProductProps']
  >(
    (product, index, own) => ({
      onClick: (event) => {
        own?.onClick?.(event);
        trackClick(product, index);
      },
      [OWN_TILE_ATTRIBUTE]: index,
    }),
    [trackClick]
  );

  return {
    pod: { ...state, getProductProps, containerRef },
    refinement,
    trackClick,
  };
}

/**
 * Hook behind CioAgentRecommendations: it loads the pod for a product and sends the pod's
 * behavioral tracking events, so a pod you render yourself behaves like the component.
 *
 * Attach `containerRef` to your pod's outermost element, and spread `getProductProps(product, index)`
 * onto each product's element: together they send the view and click events.
 *
 * @example
 * ```tsx
 * const { title, products, containerRef, getProductProps } = useAgentRecommendations({
 *   apiKey: 'YOUR_API_KEY',
 *   podId: 'complementary_items',
 *   itemId: '119801',
 * });
 * ```
 */
export default function useAgentRecommendations(
  props: IAgentRecommendationsProps
): IAgentRecommendationsHookReturn {
  return useRecommendationsPod(props).pod;
}
