import type ConstructorIOClient from '@constructor-io/constructorio-client-javascript';

import {
  AgentInsightsRequestError,
  fetchRecommendationsZeroState,
} from '../shared/services/agentInsightsClient';
import { IDLE_TIMEOUT_MS } from '../shared/services/agentRequest';

import { MODULE_TYPE, type Pod, readPod } from './podModule';

export interface RecommendationsRequest {
  podId: string;
  itemId: string;
  variationId?: string;
}

/** An aborted fetch: a DOMException, which is not an Error in every environment. */
function isAbort(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    (err as { name?: unknown }).name === 'AbortError'
  );
}

/**
 * Fetches one pod from `POST /v1/agent_insights/recommendations/zero_state` through the JS client's
 * agent module, as one JSON body: the pod renders its heading, item sets and products together.
 * Asks for the `item_sets` module, the one type this library renders. `null` when the body holds
 * no pod. Given up after the client's network timeout, or 30 seconds when it sets none.
 *
 * @throws AgentInsightsRequestError for any status but 200, for a client without the method, and
 *   with code `timeout` when the request runs out of time. Aborting `signal` rejects with the
 *   `fetch` AbortError.
 */
export async function fetchRecommendations(
  client: ConstructorIOClient,
  request: RecommendationsRequest,
  signal?: AbortSignal
): Promise<Pod | null> {
  try {
    const body = await fetchRecommendationsZeroState(
      client,
      'agent-recommendations',
      {
        podId: request.podId,
        moduleTypes: [MODULE_TYPE],
        pageContext: {
          pageType: 'pdp',
          // A site may pass a numeric id from plain JavaScript; the API takes strings only.
          itemId: String(request.itemId),
          ...(request.variationId && {
            variationId: String(request.variationId),
          }),
        },
      },
      { signal, defaultTimeoutMs: IDLE_TIMEOUT_MS }
    );
    return readPod(body);
  } catch (err) {
    // The SDK aborts the request when the network timeout runs out; only the caller aborts `signal`.
    if (isAbort(err) && !signal?.aborted) {
      throw new AgentInsightsRequestError(
        0,
        'No response from the agent within the network timeout',
        { code: 'timeout' }
      );
    }
    throw err;
  }
}
