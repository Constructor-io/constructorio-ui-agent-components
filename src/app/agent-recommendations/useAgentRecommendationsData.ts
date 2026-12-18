import { useCallback, useEffect, useMemo, useState } from 'react';

import type ConstructorIOClient from '@constructor-io/constructorio-client-javascript';

import type { IAgentRecommendationsProps, IProduct } from '@src/types';
import { componentName } from '@src/utils/libraryTag';
import translate from '@src/utils/translate';

import { AgentInsightsRequestError } from '../shared/services/agentInsightsClient';

import { fetchRecommendations } from './agentRecommendationsClient';
import {
  chipsFor,
  initialSelection,
  type ItemSet,
  type Pod,
  shownFor,
  tileKey,
  toggleSelection,
} from './podModule';

/** The last request that settled, tagged with the pod it belongs to. */
interface Settled {
  podKey: string;
  pod: Pod | null;
  error: string | null;
}

/** The pod's item sets: chips that switch its tiles without a request. */
export interface RecommendationsItemSets {
  /** The sets to show as chips. Empty when the control is hidden. */
  options: ItemSet[];
  /** The ids of the selected sets. */
  selected: string[];
  /** Selects or clears one set, by the pod's selection rule. */
  toggle: (id: string) => void;
}

/** The pod's state on screen. */
export interface RecommendationsData {
  /** The pod's heading. Empty until the request settles. */
  title: string;
  /** One line under the heading: the selected set's, else the heading's. */
  description: string;
  /** The tiles on screen, for the current selection. */
  products: IProduct[];
  /** The note on a tile, or `undefined`. */
  noteFor: (product: IProduct) => string | undefined;
  itemSets: RecommendationsItemSets;
  /** While the pod's request is in flight. */
  isLoading: boolean;
  /** Why the request failed. */
  error: string | null;
  /** The pod's `result_id`, or `null` before one settles. */
  resultId: string | null;
  /** The `module_type` rendered, or `null` for a classic pod. */
  moduleType: string | null;
}

/**
 * The pod's data: one request per product, and the item set selection, which changes the tiles on
 * screen without another request. A request superseded by a newer one is aborted and its result
 * dropped. Internal: useAgentRecommendations creates the client and adds the tracking on top of it.
 */
export default function useAgentRecommendationsData(
  props: IAgentRecommendationsProps,
  client: ConstructorIOClient | null
): RecommendationsData {
  const { podId, itemId, variationId, translations } = props;
  // Identifies one pod. A change starts a new pod and a new selection.
  const podKey = JSON.stringify([podId, itemId, variationId]);
  // A control-group shopper never sees the pod, so it never asks for one.
  const canLoad = !!client && !!podId && !!itemId && !props.abTest?.isControl;

  const [settled, setSettled] = useState<Settled | null>(null);
  // Tagged with the pod it was made on, so a new response for the same product starts afresh.
  const [selection, setSelection] = useState<{
    podKey: string;
    pod: Pod;
    ids: string[];
  } | null>(null);

  useEffect(() => {
    if (!canLoad || !client) return undefined;
    const controller = new AbortController();
    fetchRecommendations(
      client,
      { podId, itemId, variationId },
      controller.signal
    )
      .then((pod) => {
        if (controller.signal.aborted) return;
        setSettled({ podKey, pod, error: null });
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        const error =
          err instanceof Error ? err.message : 'Failed to load recommendations';
        // The pod stays off the page, so this is the only sign of why: a wrong pod id, a key
        // without the path, or a request the API rejected. A warning, not an error: a key without
        // the path yet gets a 403 on every product page, which error monitors shouldn't report.
        console.warn(
          `[${componentName('agent-recommendations')}] The pod could not be loaded`,
          err instanceof AgentInsightsRequestError
            ? {
                status: err.status,
                code: err.code,
                message: err.message,
                traceId: err.traceId,
              }
            : err
        );
        setSettled({ podKey, pod: null, error });
      });
    return () => controller.abort();
  }, [canLoad, client, podId, itemId, variationId, podKey]);

  const current = settled?.podKey === podKey ? settled : null;
  const pod = current?.pod ?? null;
  const selected = useMemo(
    () =>
      pod && selection?.podKey === podKey && selection.pod === pod
        ? selection.ids
        : pod
          ? initialSelection(pod)
          : [],
    [selection, podKey, pod]
  );

  const toggle = useCallback(
    (id: string) => {
      if (!pod) return;
      const ids = toggleSelection(pod, selected, id);
      // A selection that would leave nothing on screen, such as clearing the only set of a pod
      // without results of its own, is ignored, so the pod and its chips stay.
      if (shownFor(pod, ids).products.length === 0) return;
      setSelection({ podKey, pod, ids });
    },
    [pod, podKey, selected]
  );

  const noteFor = useCallback(
    (product: IProduct) =>
      pod?.notes.get(tileKey(product.itemId, product.variationId)),
    [pod]
  );

  return {
    ...podState(pod, selected, translations),
    noteFor,
    itemSets: { options: pod ? chipsFor(pod) : [], selected, toggle },
    isLoading: canLoad && !current,
    error: current?.error ?? null,
  };
}

/** What a settled pod shows for the selection, or empty values before one settles. */
function podState(
  pod: Pod | null,
  selected: string[],
  translations: IAgentRecommendationsProps['translations']
) {
  if (!pod) {
    return {
      title: '',
      description: '',
      products: [],
      resultId: null,
      moduleType: null,
    };
  }
  const shown = shownFor(pod, selected);
  return {
    title:
      pod.title ||
      translate('CioAgentRecommendations.fallbackTitle', translations),
    description: shown.description,
    products: shown.products,
    resultId: pod.resultId,
    moduleType: pod.moduleType,
  };
}
