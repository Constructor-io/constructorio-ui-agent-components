import type ConstructorIOClient from '@constructor-io/constructorio-client-javascript';
import { Factory } from 'fishery';

import type {
  IAgenticPromise,
  IAgentOverviewProps,
  IAgentOverviewSearchResponse,
  IListingPageContext,
} from '../../src/types';

/**
 * The site's own Constructor client, as the components read it: only its options. A new object
 * each call, as a site that builds its client on render would pass.
 */
export function hostClient(
  options: Record<string, unknown> = {
    apiKey: 'k',
    clientId: 'c1',
    sessionId: 3,
  }
): ConstructorIOClient {
  return { options } as unknown as ConstructorIOClient;
}

/** The search on screen, as a site passes it to the AI Overview. */
export function overviewSearch(
  searchTerm = 'I want to buy casual style'
): IListingPageContext {
  return { page_type: 'plp', search_term: searchTerm };
}

/** The AI Overview's promise, as Constructor search returns it for an intent-rich search. */
export function overviewPromise(
  searchTerm = 'I want to buy casual style',
  podId = 'search_ai_overview'
): IAgenticPromise {
  return {
    pod: { id: podId, display_name: 'AI Overview' },
    mode: 'search',
    method: 'POST',
    callback_url: 'https://agent.cnstrc.com/v1/agent_insights/search?key=k',
    body: {
      shopper_input: searchTerm,
      page_context: { page_type: 'plp', search_term: searchTerm },
    },
  };
}

/** A Constructor search response carrying these promises. */
export function searchResponseWith(
  ...agenticPromises: IAgenticPromise[]
): IAgentOverviewSearchResponse {
  return {
    result_id: 'search-result-1',
    response: { results: [], agentic_promises: agenticPromises },
  };
}

/**
 * Props for the search on screen. Its search response carries the AI Overview's promise for the
 * same search term, unless the test passes its own `searchResponse`.
 */
export const agentOverviewProps = Factory.define<IAgentOverviewProps>(
  ({ params }) => {
    const pageContext =
      params.pageContext === undefined
        ? overviewSearch()
        : (params.pageContext as IListingPageContext | null);
    return {
      cioJsClient: hostClient(),
      pageContext,
      searchResponse: searchResponseWith(
        overviewPromise(pageContext?.search_term)
      ),
    };
  }
);
