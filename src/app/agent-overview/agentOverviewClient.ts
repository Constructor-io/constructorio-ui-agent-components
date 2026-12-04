import type { IAgenticPromise, IListingPageContext } from '@src/types';

import {
  type AgentIdentity,
  identityParams,
  modeUrl,
} from '../shared/services/agentIdentity';
import { streamAgentInsights } from '../shared/services/agentInsightsClient';
import type {
  AgentInsightsEvent,
  AgentInsightsRequest,
} from '../shared/services/agentInsightsTypes';

/** The pod id of the AI Overview's promise in a search response. */
export const AI_OVERVIEW_POD_ID = 'search_ai_overview';

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/**
 * The AI Overview's promise in a search response's `agentic_promises`, found by its pod id rather
 * than its position, or null when search didn't send one.
 */
export function findAiOverviewPromise(
  promises: unknown
): IAgenticPromise | null {
  if (!Array.isArray(promises)) return null;
  const found: unknown = promises.find(
    (promise: unknown) =>
      isObject(promise) &&
      isObject(promise.pod) &&
      promise.pod.id === AI_OVERVIEW_POD_ID &&
      typeof promise.callback_url === 'string'
  );
  return (found as IAgenticPromise | undefined) ?? null;
}

/**
 * The overview request for a search, as search writes it into its promise: the search term as
 * `shopper_input`, and the listing as `page_context`. Null without a search term, which a browse
 * page has.
 */
export function buildOverviewRequest(args: {
  identity: AgentIdentity;
  pageContext: IListingPageContext;
  parentResultId?: string;
}): AgentInsightsRequest | null {
  const { identity, pageContext, parentResultId } = args;
  const searchTerm = pageContext.search_term?.trim();
  if (!searchTerm) return null;
  const params = identityParams(identity, 'agent-overview');
  if (parentResultId) params.set('parent_result_id', parentResultId);
  return {
    callback_url: modeUrl(identity, 'search', params),
    method: 'POST',
    body: { shopper_input: searchTerm, page_context: pageContext },
  };
}

/** Streams an AI Overview: a promise search sent, as it is, or a request the component built. */
export function streamAgentOverview(
  request: AgentInsightsRequest,
  signal?: AbortSignal,
  onActivity?: () => void
): AsyncGenerator<AgentInsightsEvent> {
  return streamAgentInsights(request, { signal, onActivity });
}
