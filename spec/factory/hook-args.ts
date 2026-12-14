import type ConstructorIOClient from '@constructor-io/constructorio-client-javascript';
import { Factory } from 'fishery';

import type { IAgentOverviewProps, IListingPageContext } from '../../src/types';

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

export const agentOverviewProps = Factory.define<IAgentOverviewProps>(() => ({
  cioJsClient: hostClient(),
  pageContext: overviewSearch(),
}));
