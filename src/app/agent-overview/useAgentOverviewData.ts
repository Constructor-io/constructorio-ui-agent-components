import { useEffect, useLayoutEffect, useRef, useState } from 'react';

import type ConstructorIOClient from '@constructor-io/constructorio-client-javascript';

import type {
  AgentOverviewStatus,
  IAgentError,
  IAgentOverviewProps,
  IAgentOverviewSection,
  IProduct,
} from '@src/types';
import { componentName } from '@src/utils/libraryTag';
import toProduct from '@src/utils/toProduct';

import { resolveIdentity } from '../shared/services/agentIdentity';
import { AgentInsightsRequestError } from '../shared/services/agentInsightsClient';
import type {
  AgentInsightsEvent,
  AgentInsightsRequest,
} from '../shared/services/agentInsightsTypes';
import {
  idleTimer,
  isAbort,
  notify,
  TIMEOUT_ERROR,
  toAgentError,
} from '../shared/services/agentRequest';

import {
  buildOverviewRequest,
  findAiOverviewPromise,
  streamAgentOverview,
} from './agentOverviewClient';

/** What the overview hook returns. */
export interface UseAgentOverviewReturn {
  status: AgentOverviewStatus;
  /** The overview's text. Several messages are joined with a blank line. */
  message: string;
  /** The product sets so far, in the order they arrived. */
  sections: IAgentOverviewSection[];
  /** Set when `status` is `error`. */
  error: IAgentError | null;
  /** The label search gave the overview (`pod.display_name`, e.g. "AI Overview"), when it sent a promise. */
  displayName: string | null;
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

/** What the overview sends, and the label search gave it when it came from a promise. */
interface OverviewRequest {
  sent: AgentInsightsRequest | null;
  displayName: string | null;
}

/**
 * The request for the props: none for the control arm of an A/B test; the promise in
 * `agenticPromises` when the site passes them, even as null while its search loads, so search keeps
 * deciding which searches get an overview. Otherwise one built from the client and `pageContext`.
 */
function toRequest(
  props: IAgentOverviewProps,
  client: ConstructorIOClient | null
): OverviewRequest {
  if (props.abTest?.isControl) return { sent: null, displayName: null };
  if (props.agenticPromises !== undefined) {
    // The JavaScript bundle has no types, so anything may arrive here.
    const promise = findAiOverviewPromise(props.agenticPromises);
    return {
      sent: promise,
      displayName: promise?.pod.display_name ?? null,
    };
  }
  const identity = client ? resolveIdentity(client) : null;
  const sent =
    identity && props.pageContext
      ? buildOverviewRequest({
          identity,
          pageContext: props.pageContext,
          parentResultId: props.parentResultId,
        })
      : null;
  return { sent, displayName: null };
}

function initialState(request: OverviewRequest): UseAgentOverviewReturn {
  return {
    status: request.sent ? 'loading' : 'idle',
    message: '',
    sections: [],
    error: null,
    displayName: request.displayName,
  };
}

/**
 * What a request asks for. A page re-rendering with new but equal props keeps its overview; a new
 * search, or a filter on the same one, changes the URL or the body. `parent_result_id` is left out:
 * it's analytics only, and usually arrives after the overview has started.
 */
function requestKey(sent: AgentInsightsRequest | null): string {
  if (!sent) return '';
  let url = sent.callback_url;
  try {
    const parsed = new URL(url);
    parsed.searchParams.delete('parent_result_id');
    url = parsed.toString();
  } catch {
    // Not an absolute URL: keep it as sent.
  }
  return `${url}\n${JSON.stringify(sent.body)}`;
}

/** A product set as one `item_results` event sent it, before its cards are labelled. */
interface ReceivedSet {
  section: IAgentOverviewSection;
  /** Whether the API sent the set as one product, before filtering. */
  sentAsOne: boolean;
}

/** A product set from one `item_results` event, or null when none of its products can be shown. */
function toSet(
  event: Extract<AgentInsightsEvent, { type: 'item_results' }>
): ReceivedSet | null {
  const products = event.results
    .map(toProduct)
    .filter((product): product is IProduct => product !== null);
  if (products.length === 0) return null;
  return {
    section: {
      title: event.title.trim(),
      ...(event.searchResultId && { searchResultId: event.searchResultId }),
      products,
    },
    sentAsOne: event.results.length === 1,
  };
}

/**
 * The sections to show. An overview of several sets shares one row of cards, so each card is
 * labelled with its set's title. A lone set sent as one product is one category of a multi-category
 * overview, labelled too; a lone set of several products is headed by its title instead.
 */
function toSections(sets: ReceivedSet[]): IAgentOverviewSection[] {
  const labelled = sets.length > 1 || sets[0]?.sentAsOne;
  return sets.map(({ section }) =>
    labelled && section.title
      ? {
          ...section,
          products: section.products.map((product) => ({
            ...product,
            label: section.title,
          })),
        }
      : section
  );
}

/**
 * Streams the AI Overview for the search on screen: for `pageContext` with the client's key and
 * shopper identity, or the `search_ai_overview` promise in `agenticPromises`. Gives the overview
 * message and each product set as they arrive. A new search aborts the previous request.
 */
export default function useAgentOverviewData(
  props: IAgentOverviewProps,
  client: ConstructorIOClient | null
): UseAgentOverviewReturn {
  const { callbacks } = props;
  const next = toRequest(props, client);
  const key = requestKey(next.sent);

  const [state, setState] = useState<OverviewState>(() => ({
    ...initialState(next),
    key,
  }));

  // A new request starts from a clean state in the same render, so no frame shows the previous
  // search's overview (React's "adjusting state when a prop changes"). The request keeps what it
  // started with, so equal props on a re-render don't restart it.
  const [request, setRequest] = useState({ key, sent: next.sent });
  if (request.key !== key) {
    setRequest({ key, sent: next.sent });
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
    const sent: AgentInsightsRequest = request.sent;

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
    const sets: ReceivedSet[] = [];
    const messages: string[] = [];
    // An overview is its text, its products, or both: a text-only answer is an overview too.
    const hasOverview = () =>
      sets.length > 0 || messages.some((text) => text.trim() !== '');

    async function run() {
      let serverError: IAgentError | null = null;

      timer.restart();
      for await (const event of streamAgentOverview(
        sent,
        controller.signal,
        timer.restart
      )) {
        if (!isCurrent()) return;
        timer.restart();
        if (event.type === 'start') {
          update({ status: 'streaming' });
        } else if (event.type === 'message') {
          messages.push(event.text);
          update({ message: messages.join('\n\n') });
        } else if (event.type === 'item_results') {
          const set = toSet(event);
          if (set) {
            sets.push(set);
            update({ sections: toSections(sets) });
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
      // The agent failing mid-stream hides the overview, products and all, as the guide says.
      if (serverError) {
        update({ status: 'error', error: serverError });
        notify(COMPONENT, () => callbacksRef.current?.onError?.(serverError));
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
      // The connection dropped after products were shown: keep the overview. Unlike a server_error,
      // the agent didn't say it failed. Text alone may be the start of an answer whose products never
      // came ("Here are a few picks:"), so it fails like any other cut-off request.
      if (sets.length > 0) {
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
