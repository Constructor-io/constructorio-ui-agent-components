import * as React from 'react';
import { useEffect, useMemo, useState } from 'react';

import type ConstructorIOClient from '@constructor-io/constructorio-client-javascript';

import type { IAgentClientProps } from '@src/types';
import type { AgentComponent } from '@src/utils/libraryTag';

import { createCioClient } from '../services/cioClient';

const DISPLAY_NAMES: Record<AgentComponent, string> = {
  'agent-overview': 'CioAgentOverview',
  'query-refinement': 'CioQueryRefinement',
  'agent-recommendations': 'CioAgentRecommendations',
};

// Whether the code runs in the browser never changes, so there is nothing to subscribe to.
const noSubscription = () => () => {};
const isBrowser = () => true;
const isServer = () => false;

// Read off the namespace: React 16 and 17 have no useSyncExternalStore, and a named import of it
// fails to resolve in some bundlers.
const { useSyncExternalStore } = React as Partial<typeof React>;

/**
 * Whether this render runs in the browser, false while hydrating a server-rendered page. React 16
 * and 17 have no useSyncExternalStore, so there it is false on the first render and true from the
 * next, after mounting.
 */
const useInBrowser: () => boolean = useSyncExternalStore
  ? () => useSyncExternalStore(noSubscription, isBrowser, isServer)
  : function useMounted() {
      const [mounted, setMounted] = useState(false);
      useEffect(() => setMounted(true), []);
      return mounted;
    };

/**
 * The component's Constructor client: the site's `cioJsClient`, or one created for `apiKey` and
 * tagged as the component's. One client serves the requests and the tracking, so both carry the
 * same shopper identity and test cells. Null without either.
 *
 * A client for `apiKey` is created only in the browser: the client reads the shopper's ids from the
 * browser and can't run on a server. A page rendered on the server first hydrates without one, so
 * the browser's first render matches the server's, then renders again with it. The test cells are
 * compared by value, so an inline object does not rebuild the client.
 */
export default function useCioClient(
  props: Pick<IAgentClientProps, 'apiKey' | 'cioJsClient' | 'abTest'>,
  component: AgentComponent
): ConstructorIOClient | null {
  const { apiKey, cioJsClient } = props;
  const testCells = props.abTest?.testCells;
  const serializedTestCells = JSON.stringify(testCells ?? null);

  const inBrowser = useInBrowser();

  const client = useMemo(() => {
    if (cioJsClient) return cioJsClient;
    if (!apiKey || !inBrowser) return null;
    return createCioClient({ apiKey, testCells, component });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apiKey, cioJsClient, serializedTestCells, inBrowser, component]);

  // A caller's client owns its own options, so say so rather than dropping the cells silently.
  useEffect(() => {
    if (!cioJsClient || !testCells || Object.keys(testCells).length === 0) {
      return;
    }
    console.warn(
      `[${DISPLAY_NAMES[component]}] abTest.testCells is ignored when you supply your own cioJsClient. Set testCells on that client instead.`
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cioJsClient, serializedTestCells, component]);

  return client;
}
