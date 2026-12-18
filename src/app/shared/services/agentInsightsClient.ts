import type ConstructorIOClient from '@constructor-io/constructorio-client-javascript';

import type {
  IFilterExpression,
  IListingPageContext,
  IRefinementChoice,
} from '@src/types';
import isRecord from '@src/utils/isRecord';
import {
  type AgentComponent,
  componentName,
  componentTag,
} from '@src/utils/libraryTag';

import type { AgentInsightsEvent } from './agentInsightsTypes';
import type { AgentStreamResultItem } from './agentStreamTypes';
import { toFilterList } from './filterList';

/**
 * A response other than 200 from an agent_insights callback, before any event was streamed. 204
 * means the agent produced nothing for the query.
 */
export class AgentInsightsRequestError extends Error {
  readonly status: number;

  readonly code?: string;

  readonly traceId?: string;

  constructor(
    status: number,
    message: string,
    options: { code?: string; traceId?: string } = {}
  ) {
    super(message);
    this.name = 'AgentInsightsRequestError';
    this.status = status;
    this.code = options.code;
    this.traceId = options.traceId;
  }
}

type RawEvent = Record<string, unknown>;

function isObject(value: unknown): value is RawEvent {
  return isRecord(value);
}

function filterList(value: unknown): IFilterExpression[] {
  return Array.isArray(value)
    ? value.filter(
        (entry): entry is IFilterExpression =>
          isObject(entry) && typeof entry.name === 'string'
      )
    : [];
}

function toListing(raw: unknown) {
  if (!isObject(raw) || !isObject(raw.page_context)) return undefined;
  return {
    pageContext: raw.page_context as unknown as IListingPageContext,
    added: filterList(raw.added),
    removed: filterList(raw.removed),
  };
}

function toChoices(raw: unknown): IRefinementChoice[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (choice): choice is IRefinementChoice =>
      isObject(choice) &&
      typeof choice.label === 'string' &&
      choice.label.trim() !== '' &&
      isObject(choice.filter) &&
      typeof choice.filter.name === 'string'
  );
}

function toEvent(name: string, raw: RawEvent): AgentInsightsEvent | null {
  const resultId = typeof raw.result_id === 'string' ? raw.result_id : '';
  const base = {
    resultId,
    ...(typeof raw.thread_id === 'string' && { threadId: raw.thread_id }),
  };

  switch (name) {
    case 'start':
    case 'end':
      return { type: name, ...base };
    case 'message':
      return typeof raw.text === 'string'
        ? { type: 'message', ...base, text: raw.text }
        : null;
    case 'item_results': {
      const response = isObject(raw.response) ? raw.response : {};
      if (!Array.isArray(response.results)) return null;
      const listing = toListing(raw.listing);
      return {
        type: 'item_results',
        ...base,
        title: typeof raw.title === 'string' ? raw.title : '',
        ...(typeof response.result_id === 'string' && {
          searchResultId: response.result_id,
        }),
        results: response.results as AgentStreamResultItem[],
        ...(listing && { listing }),
      };
    }
    case 'follow_up_refinement': {
      // Only chips are acted on: a follow-up with options alone (other modes' suggestions) is dropped.
      const choices = toChoices(raw.choices);
      if (choices.length === 0) return null;
      return {
        type: 'follow_up_refinement',
        ...base,
        question: typeof raw.question === 'string' ? raw.question : '',
        choices,
      };
    }
    case 'server_error':
      return {
        type: 'server_error',
        ...base,
        statusCode: typeof raw.status_code === 'number' ? raw.status_code : 500,
        message: typeof raw.message === 'string' ? raw.message : '',
      };
    default:
      return null;
  }
}

/** The error for a response other than 200, read from the agent API's error body. */
export async function toRequestError(
  response: Response
): Promise<AgentInsightsRequestError> {
  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    // Not JSON: keep the status alone.
  }
  const message =
    isObject(body) && typeof body.message === 'string'
      ? body.message
      : `Agent insights request failed with status ${response.status}`;
  const firstError =
    isObject(body) && Array.isArray(body.errors) && isObject(body.errors[0])
      ? body.errors[0]
      : {};
  return new AgentInsightsRequestError(response.status, message, {
    code: typeof firstError.code === 'string' ? firstError.code : undefined,
    // The header is set on every response of the routes that expose it, error bodies or not.
    traceId:
      isObject(body) && typeof body.trace_id === 'string'
        ? body.trace_id
        : (response.headers.get('X-Trace-Id') ?? undefined),
  });
}

/** The SDK version that added the agent_insights methods. */
const MIN_CLIENT_VERSION = '2.96.0';

/** The SDK method for `/v1/agent_insights/recommendations/zero_state`. */
const RECOMMENDATIONS_ZERO_STATE_METHOD = 'getRecommendationsZeroStateInsights';

// ASSUMPTION: the first client-js release with getRecommendationsZeroStateInsights; set it when that
// release ships.
const MIN_RECOMMENDATIONS_CLIENT_VERSION =
  'the version with getRecommendationsZeroStateInsights';

/** The parameters of the SDK's `agent.getRecommendationsZeroStateInsights`. */
export interface RecommendationsZeroStateParameters {
  podId: string;
  /** The module types the caller renders; without it every pod is classic. */
  moduleTypes: string[];
  pageContext: { pageType: 'pdp'; itemId: string; variationId?: string };
}

/** The SDK method's shape, until the client's own types include it. */
type RecommendationsZeroStateMethod = (
  parameters: RecommendationsZeroStateParameters & { stream: false },
  networkParameters?: { timeout?: number }
) => Promise<unknown>;

/** The agent_insights modes the components call. */
type InsightsMode = 'search' | 'query_refinement';

/** One request, in the components' own page context shape. */
export interface InsightsCall {
  mode: InsightsMode;
  pageContext: IListingPageContext;
  shopperInput?: string;
  threadId?: string | null;
}

type AgentModule = ConstructorIOClient['agent'];
type AgentConstructor = new (options: Record<string, unknown>) => AgentModule;

/** The page context as the SDK takes it: camel-cased, with the filters as a list. */
function toSdkPageContext(pageContext: InsightsCall['pageContext']) {
  const filters = toFilterList(
    pageContext.filters,
    pageContext.filter_match_types
  );
  return {
    pageType: pageContext.page_type,
    ...(pageContext.search_term && { searchTerm: pageContext.search_term }),
    ...(pageContext.browse_filter && {
      browseFilter: pageContext.browse_filter,
    }),
    ...(filters.length > 0 && { filters }),
  };
}

type RequestWatch = {
  signal?: AbortSignal;
  /** Called for every chunk, keep-alive comments included. */
  onActivity?: () => void;
  /** Called once the response body has been read to its end. */
  onBodyEnd?: () => void;
};

/** Copies `body`, reporting each chunk and its end to `watch`. */
function watchBody(
  body: ReadableStream<Uint8Array>,
  watch: RequestWatch
): ReadableStream<Uint8Array> {
  const reader = body.getReader();
  return new ReadableStream<Uint8Array>(
    {
      async pull(controller) {
        const { value, done } = await reader.read();
        if (done) {
          watch.onBodyEnd?.();
          controller.close();
          return;
        }
        watch.onActivity?.();
        controller.enqueue(value);
      },
      cancel(reason) {
        return reader.cancel(reason);
      },
    },
    // Reads only when the SDK asks, so the body's end is seen only once the SDK has parsed all of it.
    { highWaterMark: 0 }
  );
}

/**
 * The fetch the SDK sends the request through: the client's own, stopped by either the caller's
 * `signal` or the SDK's, failing with AgentInsightsRequestError on any status but 200.
 */
function watchedFetch(
  baseFetch: typeof fetch,
  watch: RequestWatch
): typeof fetch {
  const { signal } = watch;
  return async (input, init) => {
    const controller = new AbortController();
    const abort = () => controller.abort();
    [signal, init?.signal].forEach((each) => {
      if (!each) return;
      if (each.aborted) abort();
      else each.addEventListener('abort', abort, { once: true });
    });
    const response = await baseFetch(input, {
      ...init,
      signal: controller.signal,
    });
    if (response.status !== 200) throw await toRequestError(response);
    if (!response.body) {
      throw new AgentInsightsRequestError(500, 'The response has no body');
    }
    return new Response(watchBody(response.body, watch), {
      status: response.status,
      statusText: response.statusText,
      headers: response.headers,
    });
  };
}

/**
 * The client's agent module, sending as the component: a copy built from the client's options with
 * the component's tag as `c`, so the site's own client is never changed. A stream leaves the
 * client's network timeout out: its component times it out after 30 seconds without a byte.
 */
function agentFor(
  client: ConstructorIOClient,
  component: AgentComponent,
  options: RequestWatch,
  {
    streaming,
    method = 'getSearchInsights',
    minVersion = `${MIN_CLIENT_VERSION} or later`,
  }: { streaming: boolean; method?: string; minVersion?: string }
): AgentModule {
  const agent = (client as unknown as { agent?: Record<string, unknown> })
    .agent;
  const agentOptions = (
    agent as { options?: Record<string, unknown> } | undefined
  )?.options;
  if (!agent || !agentOptions || typeof agent[method] !== 'function') {
    const message = `${componentName(component)}: the Constructor client has no ${method} method. Upgrade @constructor-io/constructorio-client-javascript to ${minVersion}.`;
    console.error(message);
    throw new AgentInsightsRequestError(0, message, {
      code: 'unsupported_client',
    });
  }
  const baseFetch =
    typeof agentOptions.fetch === 'function'
      ? (agentOptions.fetch as typeof fetch)
      : fetch;
  const Agent = agent.constructor as AgentConstructor;
  return new Agent({
    ...agentOptions,
    version: componentTag(component),
    ...(streaming && { networkParameters: undefined }),
    fetch: watchedFetch(baseFetch, options),
  });
}

/**
 * Fetches pods from `/v1/agent_insights/recommendations/zero_state` through the Constructor client,
 * sent as the component, as one JSON body. Given up after the client's network timeout, or
 * `defaultTimeoutMs` when it sets none.
 *
 * @throws AgentInsightsRequestError for any status but 200, and for a client without the method.
 *   Aborting `signal`, or running out of time, rejects with the `fetch` AbortError.
 */
export async function fetchRecommendationsZeroState(
  client: ConstructorIOClient,
  component: AgentComponent,
  parameters: RecommendationsZeroStateParameters,
  options: { signal?: AbortSignal; defaultTimeoutMs?: number } = {}
): Promise<unknown> {
  const agent = agentFor(
    client,
    component,
    { signal: options.signal },
    {
      streaming: false,
      method: RECOMMENDATIONS_ZERO_STATE_METHOD,
      minVersion: MIN_RECOMMENDATIONS_CLIENT_VERSION,
    }
  ) as unknown as Record<string, RecommendationsZeroStateMethod> & {
    options: { networkParameters?: { timeout?: unknown } };
  };
  const clientTimeout = agent.options.networkParameters?.timeout;
  const networkParameters =
    (typeof clientTimeout === 'number' && clientTimeout > 0) ||
    options.defaultTimeoutMs === undefined
      ? undefined
      : { timeout: options.defaultTimeoutMs };
  return agent[RECOMMENDATIONS_ZERO_STATE_METHOD](
    { ...parameters, stream: false },
    networkParameters
  );
}

function sdkParameters(call: InsightsCall) {
  return {
    pageContext: toSdkPageContext(call.pageContext),
    ...(call.shopperInput?.trim() && {
      shopperInput: call.shopperInput.trim(),
    }),
    ...(call.threadId && { threadId: call.threadId }),
  };
}

function request(
  agent: AgentModule,
  call: InsightsCall,
  stream: boolean
): Promise<unknown> {
  const parameters = { ...sdkParameters(call), stream };
  switch (call.mode) {
    case 'search':
      return agent.getSearchInsights({
        ...parameters,
        shopperInput: parameters.shopperInput ?? '',
      } as Parameters<AgentModule['getSearchInsights']>[0]);
    case 'query_refinement':
      return agent.getQueryRefinementInsights(
        parameters as Parameters<AgentModule['getQueryRefinementInsights']>[0]
      );
    default:
      throw new Error(`Unknown agent_insights mode: ${String(call.mode)}`);
  }
}

/**
 * Streams one request through the Constructor client, sent as the component, as typed events,
 * ending after `end`. `onActivity` is called whenever bytes arrive, keep-alive comments included.
 *
 * @throws AgentInsightsRequestError for any status but 200, the only one with a stream (204: the
 *   agent produced nothing), and for a client older than the SDK's agent insights methods.
 *   Aborting `signal` rejects with the `fetch` AbortError, before or after the stream starts.
 */
export async function* streamInsights(
  client: ConstructorIOClient,
  component: AgentComponent,
  call: InsightsCall,
  options: { signal?: AbortSignal; onActivity?: () => void } = {}
): AsyncGenerator<AgentInsightsEvent> {
  let bodyEnded = false;
  const agent = agentFor(
    client,
    component,
    {
      ...options,
      onBodyEnd: () => {
        bodyEnded = true;
      },
    },
    { streaming: true }
  );
  const stream = (await request(agent, call, true)) as ReadableStream<{
    event: string;
    data: unknown;
  }>;
  const reader = stream.getReader();
  try {
    while (true) {
      let next: ReadableStreamReadResult<{ event: string; data: unknown }>;
      try {
        next = await reader.read();
      } catch (err) {
        // A body that closes cleanly without `end` keeps the events it gave; the SDK reports it as
        // an error. Anything else, an abort included, still fails.
        if (bodyEnded && !options.signal?.aborted) return;
        throw err;
      }
      const { value, done } = next;
      if (done) return;
      const event = isObject(value.data)
        ? toEvent(value.event, value.data)
        : null;
      if (event) {
        yield event;
        if (event.type === 'end') return;
      }
    }
  } finally {
    reader.cancel().catch(() => {});
  }
}
