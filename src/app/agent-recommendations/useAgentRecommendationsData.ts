import { useCallback, useEffect, useRef, useState } from 'react';

import type ConstructorIOClient from '@constructor-io/constructorio-client-javascript';

import type { IAgentRecommendationsProps, IProduct } from '@src/types';
import translate from '@src/utils/translate';

import {
  fetchRecommendations,
  type RecommendationsResult,
} from './agentRecommendationsClient';

/** The last request that settled, tagged with the pod it belongs to. */
interface Settled {
  podKey: string;
  result: RecommendationsResult | null;
  refinement: string | null;
  error: string | null;
}

/**
 * The refinement options of the current endpoint. Internal: its replacement offers item sets that
 * switch tiles without a request, so these are not public API.
 */
export interface RecommendationsRefinement {
  options: string[];
  /** The option behind the products on screen, or `null` before any refinement. */
  active: string | null;
  /** Reloads the pod for one of `options`, on the same thread. */
  refine: (option: string) => void;
}

/** The pod's state on screen. */
export interface RecommendationsState {
  /** The pod title for the response on screen. Empty until the first response settles. */
  title: string;
  products: IProduct[];
  /** While a request for the pod is in flight. */
  isLoading: boolean;
  /** Why the last request failed. Products from an earlier response stay. */
  error: string | null;
  /** The `result_id` of the response on screen, or `null` before one settles. */
  resultId: string | null;
  /** The `thread_id` of the response on screen, or `null` before one settles. */
  threadId: string | null;
}

export interface RecommendationsData extends RecommendationsState {
  refinement: RecommendationsRefinement;
}

/**
 * The title for a settled response. A degraded response's title cannot be trusted, but its
 * products are still worth showing, so it falls back like a response with no title.
 */
function resolveTitle(
  result: RecommendationsResult | null,
  translations: IAgentRecommendationsProps['translations']
): string {
  if (!result) return '';
  if (result.title && result.status !== 'partial') return result.title;
  return translate('CioAgentRecommendations.fallbackTitle', translations);
}

/** A failed refinement leaves the products already on screen in place. */
function withError(
  previous: Settled | null,
  podKey: string,
  error: string,
  isRefinement: boolean
): Settled {
  return previous?.podKey === podKey && isRefinement
    ? { ...previous, error }
    : { podKey, result: null, refinement: null, error };
}

/**
 * The pod's data: one request for the product, one per refinement, and the state on screen.
 *
 * The previous products stay on screen while a refinement loads, so the row swaps its contents
 * instead of collapsing. A request superseded by a newer one is aborted and its result dropped.
 * Internal: useAgentRecommendations creates the client and adds the tracking on top of it.
 */
export default function useAgentRecommendationsData(
  props: IAgentRecommendationsProps,
  client: ConstructorIOClient | null
): RecommendationsData {
  const { podId, itemId, variationId, translations } = props;
  // Identifies one pod. A change starts a new pod: nothing from the previous one's thread carries over.
  const podKey = JSON.stringify([podId, itemId, variationId]);
  // A control-group shopper never sees the pod, so it never asks for one.
  const canLoad = !!client && !!podId && !!itemId && !props.abTest?.isControl;

  const [settled, setSettled] = useState<Settled | null>(null);
  const [pendingRefinement, setPendingRefinement] = useState<{
    podKey: string;
    option: string;
  } | null>(null);
  const controllerRef = useRef<AbortController | null>(null);

  const request = useCallback(
    (shopperInput?: string, threadId?: string) => {
      controllerRef.current?.abort();
      const controller = new AbortController();
      controllerRef.current = controller;

      if (!client) return;
      fetchRecommendations(
        client,
        { podId, itemId, variationId, shopperInput, threadId },
        controller.signal
      )
        .then((result) => {
          if (controller.signal.aborted) return;
          setSettled({
            podKey,
            result,
            refinement: shopperInput ?? null,
            error: null,
          });
        })
        .catch((err: unknown) => {
          if (controller.signal.aborted) return;
          const error =
            err instanceof Error
              ? err.message
              : 'Failed to load recommendations';
          setSettled((previous) =>
            withError(previous, podKey, error, !!shopperInput)
          );
        })
        .finally(() => {
          if (controller.signal.aborted) return;
          setPendingRefinement(null);
        });
    },
    [client, podId, itemId, variationId, podKey]
  );

  useEffect(() => {
    if (!canLoad) return undefined;
    request();
    return () => controllerRef.current?.abort();
  }, [canLoad, request]);

  const current = settled?.podKey === podKey ? settled : null;
  const result = current?.result ?? null;
  const threadId = result?.threadId;

  const refine = useCallback(
    (option: string) => {
      const text = option.trim();
      if (!text) return;
      setPendingRefinement({ podKey, option: text });
      request(text, threadId);
    },
    [podKey, request, threadId]
  );

  return {
    ...settledState(current, translations),
    isLoading: canLoad && (!current || pendingRefinement?.podKey === podKey),
    refinement: {
      options: result?.refinementOptions ?? [],
      active: current?.refinement ?? null,
      refine,
    },
  };
}

/** What the settled response puts on screen, or empty values before one settles. */
function settledState(
  current: Settled | null,
  translations: IAgentRecommendationsProps['translations']
) {
  const result = current?.result ?? null;
  return {
    title: resolveTitle(result, translations),
    products: result?.products ?? [],
    error: current?.error ?? null,
    resultId: result?.resultId ?? null,
    threadId: result?.threadId ?? null,
  };
}
