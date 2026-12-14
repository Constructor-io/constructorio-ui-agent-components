import type ConstructorIOClient from '@constructor-io/constructorio-client-javascript';

import type { IListingPageContext } from '@src/types';

import { streamInsights } from '../shared/services/agentInsightsClient';
import type { AgentInsightsEvent } from '../shared/services/agentInsightsTypes';

/**
 * Streams the AI Overview for a search: the search term as the shopper's input, and the listing on
 * screen as the page context.
 */
export function streamAgentOverview(
  client: ConstructorIOClient,
  pageContext: IListingPageContext,
  signal?: AbortSignal,
  onActivity?: () => void
): AsyncGenerator<AgentInsightsEvent> {
  return streamInsights(
    client,
    'agent-overview',
    {
      mode: 'search',
      pageContext,
      shopperInput: pageContext.search_term,
    },
    { signal, onActivity }
  );
}
