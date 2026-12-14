import type ConstructorIOClient from '@constructor-io/constructorio-client-javascript';

import {
  identityParams,
  modeUrl,
  resolveIdentity,
} from '../shared/services/agentIdentity';
import {
  AgentInsightsRequestError,
  toRequestError,
} from '../shared/services/agentInsightsClient';
import { IDLE_TIMEOUT_MS } from '../shared/services/agentRequest';

import { MODULE_TYPE, type Pod, readPod } from './podModule';

export interface RecommendationsRequest {
  podId: string;
  itemId: string;
  variationId?: string;
}

/** What the site's client sends with: its own `fetch` and network timeout, when it sets them. */
function transportOf(client: ConstructorIOClient) {
  const raw = client as unknown as {
    agent?: { options?: Record<string, unknown> };
    options?: Record<string, unknown>;
  };
  const options = raw.agent?.options ?? raw.options ?? {};
  const network = options.networkParameters as
    { timeout?: unknown } | undefined;
  return {
    fetch:
      typeof options.fetch === 'function'
        ? (options.fetch as typeof fetch)
        : (...args: Parameters<typeof fetch>) => fetch(...args),
    timeoutMs:
      typeof network?.timeout === 'number' && network.timeout > 0
        ? network.timeout
        : IDLE_TIMEOUT_MS,
  };
}

/**
 * Fetches one pod from `POST /v1/agent_insights/recommendations/zero_state`, as one JSON body: the
 * pod renders its heading, item sets and products together. Asks for the `item_sets` module, the
 * one type this library renders. `null` when the body holds no pod.
 *
 * TODO: call the JS client's agent module once it has a method for this path. Until then the
 * request is built from the client's options, as every mode was before the SDK had them.
 *
 * Sent through the site client's `fetch`, and given up after its network timeout (30 seconds when
 * it sets none), as the SDK does.
 *
 * @throws AgentInsightsRequestError for any status but 200, and with code `timeout` when the
 *   request runs out of time. Aborting `signal` rejects with the `fetch` AbortError.
 */
export async function fetchRecommendations(
  client: ConstructorIOClient,
  request: RecommendationsRequest,
  signal?: AbortSignal
): Promise<Pod | null> {
  const identity = resolveIdentity(client);
  if (!identity) throw new Error('The Constructor client has no API key');
  const params = identityParams(identity, 'agent-recommendations');
  // Called unbound: the browser's fetch rejects any `this` but the window.
  const { fetch: send, timeoutMs } = transportOf(client);

  const controller = new AbortController();
  const abort = () => controller.abort();
  if (signal?.aborted) abort();
  signal?.addEventListener('abort', abort, { once: true });
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    abort();
  }, timeoutMs);

  try {
    const response = await send(
      modeUrl(identity, 'recommendations/zero_state', params),
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          parameters: { pod_id: request.podId, module_types: [MODULE_TYPE] },
          page_context: {
            page_type: 'pdp',
            // A site may pass a numeric id from plain JavaScript; the API takes strings only.
            item_id: String(request.itemId),
            ...(request.variationId && {
              variation_id: String(request.variationId),
            }),
          },
        }),
        signal: controller.signal,
      }
    );

    if (response.status !== 200) throw await toRequestError(response);
    return readPod(await response.json());
  } catch (err) {
    if (timedOut) {
      throw new AgentInsightsRequestError(
        0,
        `No response from the agent in ${timeoutMs / 1000} seconds`,
        { code: 'timeout' }
      );
    }
    throw err;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', abort);
  }
}
