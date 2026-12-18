import { useCallback, useMemo } from 'react';

import type ConstructorIOClient from '@constructor-io/constructorio-client-javascript';

import type { IProduct } from '@src/types';
import { withLibraryTag } from '@src/utils/libraryTag';

// The index section the pod's items come from. The events RFC asks for it explicitly on every event,
// matching the request's section, rather than relying on the tracker's default.
const SECTION = 'Products';

interface UseAgentRecommendationsTrackingProps {
  /** `null` sends nothing: tracking is off, or there is no client yet. */
  client: ConstructorIOClient | null;
  podId: string;
  /** The product on the page, sent as the recommendations' seed. */
  itemId: string;
  /** The tiles on screen, for the current item set selection. */
  products: IProduct[];
  /** The pod's own `result_id` (`response.result_id`), not the response's. */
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
      // A pod's tiles always carry `strategy.id` (`module_generated` on a module-only tile); one
      // without it is sent without, rather than with a made-up value.
      tracker?.trackRecommendationClick({
        ...toItem(product),
        podId,
        strategyId: product.strategyId as string,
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
