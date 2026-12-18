import { useEffect, useState } from 'react';

import type { IAgenticPromise, IListingPageContext } from '@src/types';
import { componentName } from '@src/utils/libraryTag';

/** The pod id of the AI Overview's promise in a search response's `agentic_promises`. */
const OVERVIEW_POD_ID = 'search_ai_overview';

/** The search the AI Overview's promise was made for, or null when there is none. */
export function promisedSearch(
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
 * `passed` says whether the site wrote the prop at all: without it no overview can ever show, so the
 * component says so once.
 */
export default function usePromisedSearch(
  promises: IAgenticPromise[] | null | undefined,
  passed: boolean
): IListingPageContext | null {
  useEffect(() => {
    if (passed) return;
    console.warn(
      `[${componentName('agent-overview')}] agenticPromises isn't passed, so no overview is requested. Pass your search response's response.agentic_promises, or null while it loads.`
    );
  }, [passed]);

  const current = promises ? promisedSearch(promises) : undefined;
  const [last, setLast] = useState(current ?? null);
  if (current === undefined) return last;
  if (current !== last) setLast(current);
  return current;
}
