import type ConstructorIOClient from '@constructor-io/constructorio-client-javascript';
import { Factory } from 'fishery';

import type { AgentOverviewSearchProps } from '../../src/app/agent-overview/useAgentOverviewData';
import type {
  IAgenticPromise,
  IAgentOverviewProps,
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

/** The AI Overview's agentic promise for a search, as search puts it in its response. */
export function overviewPromise(
  search: IListingPageContext | string = overviewSearch(),
  podId = 'search_ai_overview'
): IAgenticPromise {
  const pageContext =
    typeof search === 'string' ? overviewSearch(search) : search;
  return { pod: { id: podId }, body: { page_context: pageContext } };
}

/** A search response's `agentic_promises` whose AI Overview promise names this search. */
export function promisesFor(
  search: IListingPageContext | string = overviewSearch()
): IAgenticPromise[] {
  return [overviewPromise(search)];
}

/** CioAgentOverview's props: a client, and agentic promises that promise an overview. */
export const agentOverviewProps = Factory.define<IAgentOverviewProps>(() => ({
  cioJsClient: hostClient(),
  agenticPromises: promisesFor(),
}));

/** The overview's props for one search, as CioAgentOverview passes them on once promised. */
export const overviewSearchProps = Factory.define<AgentOverviewSearchProps>(
  () => ({
    cioJsClient: hostClient(),
    pageContext: overviewSearch(),
  })
);
