import { useState } from 'react';

import type {
  IAgentOverviewSearchResponse,
  IListingPageContext,
} from '@src/types';

/** The pod id of the AI Overview's promise in a search response's `agentic_promises`. */
const OVERVIEW_POD_ID = 'search_ai_overview';

/** The search the response's AI Overview promise was made for, or null when it holds none. */
export function promisedSearch(
  searchResponse: IAgentOverviewSearchResponse
): IListingPageContext | null {
  const promises = searchResponse.response?.agentic_promises;
  if (!Array.isArray(promises)) return null;
  const promise = promises.find((entry) => entry?.pod?.id === OVERVIEW_POD_ID);
  const pageContext = promise?.body?.page_context;
  return pageContext && typeof pageContext === 'object' ? pageContext : null;
}

/**
 * The search to give an overview for: the one the response's promise names. Without a response, as
 * while the next one loads, the last one's search stays, and so does the overview on screen.
 */
export default function usePromisedSearch(
  searchResponse: IAgentOverviewSearchResponse | null | undefined
): IListingPageContext | null {
  const current = searchResponse ? promisedSearch(searchResponse) : undefined;
  const [last, setLast] = useState(current ?? null);
  if (current === undefined) return last;
  if (current !== last) setLast(current);
  return current;
}
