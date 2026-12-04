import type ConstructorIOClient from '@constructor-io/constructorio-client-javascript';

import type { IProduct } from '@src/types';
import toProduct from '@src/utils/toProduct';

import {
  identityParams,
  modeUrl,
  resolveIdentity,
} from '../shared/services/agentIdentity';
import type { AgentStreamResultItem } from '../shared/services/agentStreamTypes';

// TODO: remove with the move to `/recommendations/zero_state`, which takes `pod_id` and rejects
// `strategy`. The current endpoint picks its products by a strategy configured per key, not by pod,
// so every request asks for this one; `podId` is used only for tracking until then.
export const LEGACY_STRATEGY = 'complementary_pod';

export interface RecommendationsRequest {
  podId: string;
  itemId: string;
  variationId?: string;
  /** A refinement option the shopper picked. Absent on the first load. */
  shopperInput?: string;
  /** The thread of the previous response, so a refinement keeps its context. */
  threadId?: string;
}

export interface RecommendationsResult {
  title: string;
  products: IProduct[];
  refinementOptions: string[];
  threadId?: string;
  resultId?: string;
  /** `'partial'` means the agent degraded, but any products it returned are still usable. */
  status?: string;
}

/** A non-2xx response from the recommendations endpoint. */
export class RecommendationsRequestError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'RecommendationsRequestError';
    this.status = status;
  }
}

interface RecommendationsResponse {
  result_id?: string;
  thread_id?: string;
  status?: string;
  message?: string;
  item_results?: Array<{ response?: { results?: AgentStreamResultItem[] } }>;
  follow_up_refinement?: { options?: unknown[] };
}

function toResult(body: RecommendationsResponse): RecommendationsResult {
  const products = (body.item_results ?? [])
    .flatMap((event) => event.response?.results ?? [])
    .map(toProduct)
    .filter((product): product is IProduct => product !== null);
  const refinementOptions = (body.follow_up_refinement?.options ?? []).filter(
    (option): option is string =>
      typeof option === 'string' && option.trim() !== ''
  );

  return {
    title: typeof body.message === 'string' ? body.message.trim() : '',
    products,
    refinementOptions,
    threadId: body.thread_id,
    resultId: body.result_id,
    status: body.status,
  };
}

/**
 * Fetches one recommendations pod from `POST /v1/agent_insights/recommendations`, as a single
 * aggregated JSON document rather than a stream: the pod renders its title, products and options
 * together.
 */
export async function fetchRecommendations(
  client: ConstructorIOClient,
  request: RecommendationsRequest,
  signal?: AbortSignal
): Promise<RecommendationsResult> {
  // The JS client has no method for this endpoint yet, so the request is built from its options.
  const identity = resolveIdentity(client);
  if (!identity) throw new Error('The Constructor client has no API key');
  const params = identityParams(identity, 'agent-recommendations');
  if (request.threadId) params.set('thread_id', request.threadId);

  const response = await fetch(modeUrl(identity, 'recommendations', params), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      shopper_input: request.shopperInput,
      parameters: { strategy: LEGACY_STRATEGY },
      page_context: {
        page_type: 'pdp',
        item_id: request.itemId,
        variation_id: request.variationId,
      },
    }),
    signal,
  });

  if (!response.ok) {
    throw new RecommendationsRequestError(
      response.status,
      `Recommendations request failed with status ${response.status}`
    );
  }

  return toResult((await response.json()) as RecommendationsResponse);
}
