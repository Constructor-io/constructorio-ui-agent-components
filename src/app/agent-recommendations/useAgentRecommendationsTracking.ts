import { useCallback, useMemo } from 'react';

import type ConstructorIOClient from '@constructor-io/constructorio-client-javascript';

import type { IProduct } from '@src/types';
import { withLibraryTag } from '@src/utils/libraryTag';

// TODO: placeholder for a tile whose response carries no `strategy.id`. The current endpoint does
// not always send one; its replacement sends it on every tile, `module_generated` for module tiles.
export const PLACEHOLDER_STRATEGY_ID = 'cio-agent-recommendations-placeholder';

// The index section the pod's items come from. The events RFC asks for it explicitly on every event,
// matching the request's section, rather than relying on the tracker's default.
const SECTION = 'Products';

interface UseAgentRecommendationsTrackingProps {
  /** `null` sends nothing: tracking is off, or there is no client yet. */
  client: ConstructorIOClient | null;
  podId: string;
  /** The product on the page, sent as the recommendations' seed. */
  itemId: string;
  /** The products on screen. */
  products: IProduct[];
  /** The `result_id` of the response on screen. */
  resultId: string | null;
}

export interface UseAgentRecommendationsTrackingReturn {
  /**
   * Sends the pod view, listing the products at `viewed` (positions in `products`), or every
   * product when `null`: the pod cannot tell which of an override's own tiles are in view.
   */
  trackView: (viewed: number[] | null) => void;
  trackClick: (product: IProduct, index: number) => void;
}

function toItem(product: IProduct) {
  return {
    itemId: product.itemId ?? product.url,
    itemName: product.itemName,
    ...(product.variationId && { variationId: product.variationId }),
  };
}

/**
 * The pod's behavioral tracking events, sent with the JS client's recommendation tracker methods.
 * Events carry this library's client tag even on a host-supplied client.
 */
export default function useAgentRecommendationsTracking({
  client,
  podId,
  itemId,
  products,
  resultId,
}: UseAgentRecommendationsTrackingProps): UseAgentRecommendationsTrackingReturn {
  const hostTracker = client?.tracker;
  const tracker = useMemo(
    () => hostTracker && withLibraryTag(hostTracker),
    [hostTracker]
  );

  const trackView = useCallback(
    (viewed: number[] | null) => {
      const items = (viewed ?? products.map((_, index) => index))
        .map((index) => products[index])
        .filter((product): product is IProduct => !!product)
        .map(toItem);
      // Built apart from the call: the client sends `seedItemIds` on a view, though its type omits it.
      const parameters = {
        url: window.location.href,
        podId,
        numResultsViewed: items.length,
        resultCount: products.length,
        ...(items.length > 0 && { items }),
        ...(resultId && { resultId }),
        seedItemIds: itemId,
        section: SECTION,
      };
      tracker?.trackRecommendationView(parameters);
    },
    [tracker, podId, products, resultId, itemId]
  );

  const trackClick = useCallback(
    (product: IProduct, index: number) => {
      tracker?.trackRecommendationClick({
        ...toItem(product),
        podId,
        strategyId: product.strategyId ?? PLACEHOLDER_STRATEGY_ID,
        ...(resultId && { resultId }),
        resultCount: products.length,
        resultPositionOnPage: index + 1,
        numResultsPerPage: products.length,
        seedItemIds: itemId,
        section: SECTION,
      });
    },
    [tracker, podId, products, resultId, itemId]
  );

  return useMemo(() => ({ trackView, trackClick }), [trackView, trackClick]);
}
