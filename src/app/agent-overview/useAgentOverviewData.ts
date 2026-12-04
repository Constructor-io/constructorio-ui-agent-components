import { useEffect, useLayoutEffect, useRef, useState } from 'react';

import type ConstructorIOClient from '@constructor-io/constructorio-client-javascript';

import type {
  AgentOverviewStatus,
  IAgentOverviewError,
  IAgentOverviewProps,
  IAgentOverviewSection,
  IProduct,
} from '@src/types';
import toProduct from '@src/utils/toProduct';

import { resolveIdentity } from '../shared/services/agentIdentity';
import { AgentInsightsRequestError } from '../shared/services/agentInsightsClient';
import type {
  AgentInsightsEvent,
  AgentInsightsRequest,
} from '../shared/services/agentInsightsTypes';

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
  /** The overview's id, once the stream has opened. */
  resultId: string | null;
  /** The conversation thread the overview opened, when it opened one. */
  threadId: string | null;
  /** Set when `status` is `error`. */
  error: IAgentOverviewError | null;
  /** The label search gave the overview (`pod.display_name`, e.g. "AI Overview"), when it sent a promise. */
  displayName: string | null;
}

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
    resultId: null,
    threadId: null,
    error: null,
    displayName: request.displayName,
  };
}

/**
 * What a request sends. A page re-rendering with new but equal props keeps its overview; a new
 * search, or a filter on the same one, changes the URL or the body.
 */
function requestKey(sent: AgentInsightsRequest | null): string {
  return sent ? `${sent.callback_url}\n${JSON.stringify(sent.body)}` : '';
}

function toError(err: unknown): IAgentOverviewError {
  if (err instanceof AgentInsightsRequestError) {
    return {
      status: err.status,
      ...(err.code && { code: err.code }),
      message: err.message,
    };
  }
  return {
    status: 0,
    message: err instanceof Error ? err.message : String(err),
  };
}

/** A product set from one `item_results` event, or null when none of its products can be shown. */
function toSection(
  event: Extract<AgentInsightsEvent, { type: 'item_results' }>
): IAgentOverviewSection | null {
  const products = event.results
    .map(toProduct)
    .filter((product): product is IProduct => product !== null);
  if (products.length === 0) return null;
  const title = event.title.trim();
  // A set the API sent as one product is one category of a multi-category overview: label the
  // card with it. Decided on what the API sent, not on what survives filtering.
  const labelled =
    event.results.length === 1 && title
      ? [{ ...products[0], label: title }]
      : products;
  return {
    title,
    ...(event.searchResultId && { searchResultId: event.searchResultId }),
    products: labelled,
  };
}

function isAbort(err: unknown): boolean {
  return err instanceof Error && err.name === 'AbortError';
}

/**
 * Calls one of the site's callbacks. An exception in the site's code is logged, so it can't be
 * taken for a failed request.
 */
function notify(callback: () => void): void {
  try {
    callback();
  } catch (err) {
    console.error('CioAgentOverview: a callback threw', err);
  }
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
    const isCurrent = () =>
      !controller.signal.aborted && committedKeyRef.current === request.key;
    // An update already queued when a new search resets the state is dropped, not applied to it.
    const update = (patch: Partial<UseAgentOverviewReturn>) => {
      if (!isCurrent()) return;
      setState((prev) =>
        prev.key === request.key ? { ...prev, ...patch } : prev
      );
    };

    // Outside run() so a stream that breaks off can still finish with what already arrived.
    const sections: IAgentOverviewSection[] = [];

    async function run() {
      const messages: string[] = [];
      let serverError: IAgentOverviewError | null = null;

      for await (const event of streamAgentOverview(sent, controller.signal)) {
        if (!isCurrent()) return;
        if (event.type === 'start') {
          update({
            status: 'streaming',
            resultId: event.resultId,
            threadId: event.threadId ?? null,
          });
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

      if (!isCurrent()) return;
      // The agent failing mid-stream hides the overview, products and all, as the guide says.
      if (serverError) {
        update({ status: 'error', error: serverError });
        notify(() => callbacksRef.current?.onError?.(serverError));
      } else if (sections.length > 0) {
        update({ status: 'done' });
      } else {
        update({ status: 'no-overview' });
        notify(() => callbacksRef.current?.onNoOverview?.());
      }
    }

    run().catch((err: unknown) => {
      if (!isCurrent() || isAbort(err)) return;
      // The connection dropped after products were shown: keep them. Unlike a server_error, the
      // agent didn't say the overview failed.
      if (sections.length > 0) {
        update({ status: 'done' });
        return;
      }
      if (
        err instanceof AgentInsightsRequestError &&
        NO_OVERVIEW_STATUSES.has(err.status)
      ) {
        update({ status: 'no-overview' });
        notify(() => callbacksRef.current?.onNoOverview?.());
        return;
      }
      const error = toError(err);
      update({ status: 'error', error });
      notify(() => callbacksRef.current?.onError?.(error));
    });

    return () => controller.abort();
  }, [request]);

  const { key: _stateKey, ...overview } = state;
  return overview;
}
