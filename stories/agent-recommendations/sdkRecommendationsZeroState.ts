import ConstructorIOClient from '@constructor-io/constructorio-client-javascript';

import type { RecommendationsZeroStateParameters } from '@src/app/shared/services/agentInsightsClient';

type AgentOptions = Record<string, unknown> & {
  fetch: typeof fetch;
  networkParameters?: { timeout?: number };
};

/**
 * Stands in for the JS client's `agent.getRecommendationsZeroStateInsights` until a client-js
 * release has it, as its other get*Insights methods behave: a POST to the path on the client's
 * agent service with its `key` and `c`, through the client's `fetch` called unbound, aborted after
 * the network timeout, rejecting a response that is not ok. Remove once the client has the method,
 * with the story fixtures.
 */
export function getRecommendationsZeroStateInsights(
  this: { options: AgentOptions },
  parameters: RecommendationsZeroStateParameters & { stream?: boolean },
  networkParameters: { timeout?: number } = {}
): Promise<unknown> {
  const { options } = this;
  const url = new URL(
    '/v1/agent_insights/recommendations/zero_state',
    typeof options.agentServiceUrl === 'string'
      ? options.agentServiceUrl
      : 'https://agent.cnstrc.com'
  );
  url.searchParams.set('key', String(options.apiKey));
  url.searchParams.set('c', String(options.version));
  const controller = new AbortController();
  const timeout =
    networkParameters.timeout || options.networkParameters?.timeout;
  const timer =
    typeof timeout === 'number'
      ? setTimeout(() => controller.abort(), timeout)
      : undefined;
  const send = options.fetch;
  return send(url.href, {
    method: 'POST',
    headers: {
      Accept:
        parameters.stream === false ? 'application/json' : 'text/event-stream',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      parameters: {
        pod_id: parameters.podId,
        module_types: parameters.moduleTypes,
      },
      page_context: {
        page_type: parameters.pageContext.pageType,
        item_id: parameters.pageContext.itemId,
        variation_id: parameters.pageContext.variationId,
      },
    }),
    signal: controller.signal,
  })
    .then((response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.json() as Promise<unknown>;
    })
    .finally(() => clearTimeout(timer));
}

/** The JS client's agent module prototype, shared by every client. */
export function agentPrototype(): Record<string, unknown> {
  const client = new ConstructorIOClient({
    apiKey: 'key_prototype',
    sendTrackingEvents: false,
  });
  return Object.getPrototypeOf(client.agent) as Record<string, unknown>;
}

/**
 * Gives every JS client the stand-in method, unless the installed client already has its own;
 * the returned function takes the stand-in away again.
 */
export function installRecommendationsZeroState(
  method: (...args: never[]) => unknown = getRecommendationsZeroStateInsights
): () => void {
  const prototype = agentPrototype();
  if (typeof prototype.getRecommendationsZeroStateInsights === 'function') {
    return () => {};
  }
  prototype.getRecommendationsZeroStateInsights = method;
  return () => {
    delete prototype.getRecommendationsZeroStateInsights;
  };
}
