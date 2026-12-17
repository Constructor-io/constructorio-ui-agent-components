import { useEffect, useLayoutEffect, useRef, useState } from 'react';

import type ConstructorIOClient from '@constructor-io/constructorio-client-javascript';

import type {
  AgentOverviewStatus,
  IAgentError,
  IAgentOverviewProps,
  IAgentOverviewSection,
  IListingPageContext,
  IProduct,
} from '@src/types';
import { componentName } from '@src/utils/libraryTag';
import toProduct from '@src/utils/toProduct';

import { AgentInsightsRequestError } from '../shared/services/agentInsightsClient';
import type { AgentInsightsEvent } from '../shared/services/agentInsightsTypes';
import {
  idleTimer,
  isAbort,
  notify,
  TIMEOUT_ERROR,
  toAgentError,
} from '../shared/services/agentRequest';

import { streamAgentOverview } from './agentOverviewClient';

/** What the overview hook returns. */
export interface UseAgentOverviewReturn {
  status: AgentOverviewStatus;
  /** The overview's text. Several messages are joined with a blank line. */
  message: string;
  /** The product sets so far, in the order they arrived. */
  sections: IAgentOverviewSection[];
  /** Set when `status` is `error`. */
  error: IAgentError | null;
}

const COMPONENT = componentName('agent-overview');

/** useLayoutEffect in the browser; on the server, where it warns, useEffect (which doesn't run). */
const useIsomorphicLayoutEffect =
  typeof window === 'undefined' ? useEffect : useLayoutEffect;

/** The hook's state, tagged with the request it belongs to. */
type OverviewState = UseAgentOverviewReturn & { key: string };

/**
 * The statuses with which the agent turns down an overview: 204 when it produced nothing, 422
 * (`client_error`) when its classifier finds the query better served by plain search, such as a
 * brand.
 */
const NO_OVERVIEW_STATUSES = new Set([204, 422]);

/** The pod id of the AI Overview's promise in a search response's `agentic_promises`. */
const OVERVIEW_POD_ID = 'search_ai_overview';

/** A search term as compared with the promise's: case and spacing don't count. */
const normalizeTerm = (term: string) =>
  term.trim().replace(/\s+/g, ' ').toLowerCase();

/**
 * Whether the search response holds the AI Overview's promise for this search term. A promise
 * made for another term belongs to the previous search, whose response is still on the page while
 * the new one loads. A promise that names no term is taken as the current search's.
 */
function hasOverviewPromise(
  searchResponse: IAgentOverviewProps['searchResponse'],
  searchTerm: string
): boolean {
  const promises = searchResponse?.response?.agentic_promises;
  if (!Array.isArray(promises)) return false;
  return promises.some((promise) => {
    if (promise?.pod?.id !== OVERVIEW_POD_ID) return false;
    const promised = promise.body?.page_context?.search_term;
    return (
      typeof promised !== 'string' ||
      normalizeTerm(promised) === normalizeTerm(searchTerm)
    );
  });
}

/** What the overview sends: the client, and the search on screen. */
interface OverviewRequest {
  client: ConstructorIOClient;
  pageContext: IListingPageContext;
}

/**
 * The request the props describe, before the promise is checked: none for the control arm of an
 * A/B test, without a client, or for a listing without a search term, which a browse page has.
 */
function toRequest(
  props: IAgentOverviewProps,
  client: ConstructorIOClient | null
): OverviewRequest | null {
  if (props.abTest?.isControl || !client || !props.pageContext) return null;
  if (!props.pageContext.search_term?.trim()) return null;
  return { client, pageContext: props.pageContext };
}

/** Whether the search response promises an overview for the request. */
function isPromised(
  props: IAgentOverviewProps,
  request: OverviewRequest | null
): request is OverviewRequest {
  return (
    request !== null &&
    hasOverviewPromise(
      props.searchResponse,
      request.pageContext.search_term ?? ''
    )
  );
}

function initialState(request: OverviewRequest | null): UseAgentOverviewReturn {
  return {
    status: request ? 'loading' : 'idle',
    message: '',
    sections: [],
    error: null,
  };
}

/**
 * What a request asks for. A page re-rendering with new but equal props keeps its overview; a new
 * search, a filter on the same one, or another key, shopper or test cell changes it. Not the client
 * object itself: a site may build one per render. `parentResultId` is left out: it's analytics only.
 */
function requestKey(request: OverviewRequest | null): string {
  if (!request) return '';
  const { apiKey, userId, segments, testCells } =
    (request.client as unknown as { options?: Record<string, unknown> })
      .options ?? {};
  return JSON.stringify([
    apiKey,
    userId,
    segments,
    testCells,
    request.pageContext,
  ]);
}

/** A product set from one `item_results` event, or null when none of its products can be shown. */
function toSection(
  event: Extract<AgentInsightsEvent, { type: 'item_results' }>
): IAgentOverviewSection | null {
  const products = event.results
    .map(toProduct)
    .filter((product): product is IProduct => product !== null);
  if (products.length === 0) return null;
  return {
    title: event.title.trim(),
    ...(event.searchResultId && { searchResultId: event.searchResultId }),
    products,
  };
}

/**
 * Streams the AI Overview for the search on screen: for `pageContext`, sent through the client with
 * its key and shopper identity. Gives the overview
 * message and each product set as they arrive. A new search aborts the previous request.
 */
export default function useAgentOverviewData(
  props: IAgentOverviewProps,
  client: ConstructorIOClient | null
): UseAgentOverviewReturn {
  const { callbacks } = props;
  const described = toRequest(props, client);
  const describedKey = requestKey(described);
  const promised = isPromised(props, described);
  const initial = promised
    ? { key: describedKey, sent: described }
    : { key: '', sent: null };

  const [state, setState] = useState<OverviewState>(() => ({
    ...initialState(initial.sent),
    key: initial.key,
  }));

  // A new request starts from a clean state in the same render, so no frame shows the previous
  // search's overview (React's "adjusting state when a prop changes"). The request keeps what it
  // started with, so equal props on a re-render don't restart it.
  const [request, setRequest] = useState<{
    key: string;
    sent: OverviewRequest | null;
  }>(initial);
  // The promise starts a request; it doesn't have to stay. A sort or a second page reloads the same
  // search, and its response may be null or lack the promise meanwhile: the overview stays.
  const running = request.sent !== null && request.key === describedKey;
  const next = promised || running ? described : null;
  const key = next ? describedKey : '';
  if (request.key !== key) {
    setRequest({ key, sent: next });
    setState({ ...initialState(next), key });
  }

  // The request on screen. Set as the new search commits, before the old request is aborted in the
  // effect cleanup: a slow commit can leave a gap in which the old stream still sends events.
  const committedKeyRef = useRef(key);
  useIsomorphicLayoutEffect(() => {
    committedKeyRef.current = request.key;
  }, [request]);

  const callbacksRef = useRef(callbacks);
  useEffect(() => {
    callbacksRef.current = callbacks;
  });

  useEffect(() => {
    if (!request.sent) return undefined;
    const sent: OverviewRequest = request.sent;

    const controller = new AbortController();
    const timer = idleTimer(controller);
    // Set when a new search or unmount replaces the request; a timeout aborts it but keeps it current.
    let replaced = false;
    const isCurrent = () =>
      !replaced && committedKeyRef.current === request.key;
    // An update already queued when a new search resets the state is dropped, not applied to it.
    const update = (patch: Partial<UseAgentOverviewReturn>) => {
      if (!isCurrent()) return;
      setState((prev) =>
        prev.key === request.key ? { ...prev, ...patch } : prev
      );
    };

    // Outside run() so a stream that breaks off can still finish with what already arrived.
    const sections: IAgentOverviewSection[] = [];
    const messages: string[] = [];
    // An overview is its text, its products, or both: a text-only answer is an overview too.
    const hasOverview = () =>
      sections.length > 0 || messages.some((text) => text.trim() !== '');

    async function run() {
      let serverError: IAgentError | null = null;
      let resultId = '';

      timer.restart();
      for await (const event of streamAgentOverview(
        sent.client,
        sent.pageContext,
        controller.signal,
        timer.restart
      )) {
        if (!isCurrent()) return;
        timer.restart();
        resultId = event.resultId || resultId;
        if (event.type === 'start') {
          update({ status: 'streaming' });
        } else if (event.type === 'message') {
          messages.push(event.text);
          update({ message: messages.join('\n\n') });
        } else if (event.type === 'item_results') {
          const section = toSection(event);
          if (section) {
            sections.push(section);
            update({ sections: [...sections] });
          }
        } else if (event.type === 'server_error') {
          serverError = { status: event.statusCode, message: event.message };
        } else if (event.type === 'end') {
          break;
        }
      }
      timer.clear();
      // A timeout can end the stream without an error: it still failed.
      if (timer.timedOut()) throw new Error(TIMEOUT_ERROR.message);

      if (!isCurrent()) return;
      if (serverError) {
        const error: IAgentError = serverError;
        console.warn(`${COMPONENT}: the agent failed mid-stream`, {
          resultId,
        });
        // Products that already arrived stay as a finished overview, as on a dropped connection, so
        // onError only ever means nothing is shown. Text alone fails: it may lead into products
        // that never came.
        if (sections.length > 0) {
          update({ status: 'done' });
          return;
        }
        update({ status: 'error', error });
        notify(COMPONENT, () => callbacksRef.current?.onError?.(error));
      } else if (hasOverview()) {
        update({ status: 'done' });
      } else {
        update({ status: 'no-overview' });
        notify(COMPONENT, () => callbacksRef.current?.onNoOverview?.());
      }
    }

    run().catch((err: unknown) => {
      timer.clear();
      if (!isCurrent() || (isAbort(err) && !timer.timedOut())) return;
      // The connection dropped or timed out after products were shown: keep the overview, as on a
      // server_error. Text alone may be the start of an answer whose products never came ("Here are
      // a few picks:"), so it fails like any other cut-off request.
      if (sections.length > 0) {
        update({ status: 'done' });
        return;
      }
      if (
        err instanceof AgentInsightsRequestError &&
        NO_OVERVIEW_STATUSES.has(err.status)
      ) {
        update({ status: 'no-overview' });
        notify(COMPONENT, () => callbacksRef.current?.onNoOverview?.());
        return;
      }
      const error = timer.timedOut() ? TIMEOUT_ERROR : toAgentError(err);
      update({ status: 'error', error });
      notify(COMPONENT, () => callbacksRef.current?.onError?.(error));
    });

    return () => {
      replaced = true;
      timer.clear();
      controller.abort();
    };
  }, [request]);

  const { key: _stateKey, ...overview } = state;
  return overview;
}
