import { useEffect, useState } from 'react';

import type {
  IAgenticPromise,
  IAgentOverviewProps,
  IListingPageContext,
} from '@src/types';
import { componentName } from '@src/utils/libraryTag';

/** The pod id of the AI Overview's promise in a search response's `agentic_promises`. */
const OVERVIEW_POD_ID = 'search_ai_overview';

/** The search the AI Overview's promise was made for, or null when there is none. */
function promisedSearch(
  promises: IAgenticPromise[]
): IListingPageContext | null {
  if (!Array.isArray(promises)) return null;
  const promise = promises.find((entry) => entry?.pod?.id === OVERVIEW_POD_ID);
  const pageContext = promise?.body?.page_context;
  return pageContext && typeof pageContext === 'object' ? pageContext : null;
}

/**
 * The search to give an overview for: the one the AI Overview's promise names. Without promises,
 * as while the next response loads, the last search stays, and so does the overview on screen.
 * Without the prop at all no overview can ever show, so the component says so once.
 */
export default function usePromisedSearch(
  props: IAgentOverviewProps
): IListingPageContext | null {
  const passed = 'agenticPromises' in props;
  useEffect(() => {
    if (passed) return;
    console.warn(
      `[${componentName('agent-overview')}] agenticPromises isn't passed, so no overview is requested. Pass your search response's response.agentic_promises, or null while it loads.`
    );
  }, [passed]);

  const { agenticPromises } = props;
  const current = agenticPromises ? promisedSearch(agenticPromises) : undefined;
  const [last, setLast] = useState(current ?? null);
  if (current === undefined) return last;
  // By value: a page may build new but equal promises on every render.
  if (JSON.stringify(current) !== JSON.stringify(last)) setLast(current);
  return current;
}
