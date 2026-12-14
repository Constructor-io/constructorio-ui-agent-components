import type ConstructorIOClient from '@constructor-io/constructorio-client-javascript';

import {
  identityParams,
  modeUrl,
  resolveIdentity,
} from '../shared/services/agentIdentity';
import { toRequestError } from '../shared/services/agentInsightsClient';

import { MODULE_TYPE, type Pod, readPod } from './podModule';

export interface RecommendationsRequest {
  podId: string;
  itemId: string;
  variationId?: string;
}

/**
 * Fetches one pod from `POST /v1/agent_insights/recommendations/zero_state`, as one JSON body: the
 * pod renders its heading, item sets and products together. Asks for the `item_sets` module, the
 * one type this library renders. `null` when the body holds no pod.
 *
 * TODO: call the JS client's agent module once it has a method for this path. Until then the
 * request is built from the client's options, as every mode was before the SDK had them.
 *
 * @throws AgentInsightsRequestError for any status but 200.
 */
export async function fetchRecommendations(
  client: ConstructorIOClient,
  request: RecommendationsRequest,
  signal?: AbortSignal
): Promise<Pod | null> {
  const identity = resolveIdentity(client);
  if (!identity) throw new Error('The Constructor client has no API key');
  const params = identityParams(identity, 'agent-recommendations');

  const response = await fetch(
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
          item_id: request.itemId,
          ...(request.variationId && { variation_id: request.variationId }),
        },
      }),
      signal,
    }
  );

  if (response.status !== 200) throw await toRequestError(response);
  return readPod(await response.json());
}
