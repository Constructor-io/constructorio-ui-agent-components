import { useCallback, useEffect, useReducer, useRef } from 'react';

import type {
  IListingChange,
  IListingPageContext,
  IProduct,
  IQueryRefinementError,
  IQueryRefinementProps,
  IRefinementChoice,
  UseQueryRefinementReturn,
} from '@src/types';
import toProduct from '@src/utils/toProduct';

import { AgentInsightsRequestError } from '../services/agentInsightsClient';
import type { AgentInsightsEvent } from '../services/agentInsightsTypes';
import {
  applyChoice,
  buildRequest,
  listingKey,
  resolveIdentity,
  sameScope,
  streamQueryRefinement,
} from '../services/queryRefinementClient';

/** A turn that sends no event for this long has failed, as a timeout. */
export const IDLE_TIMEOUT_MS = 30_000;

/** One refinement request: the listing it sends, and what to fall back to if it changes nothing. */
interface Turn {
  id: number;
  pageContext: IListingPageContext;
  shopperInput?: string;
  /** The thread to continue, as it stood when the turn started. */
  threadId: string | null;
  /** The listing on screen before the turn, restored when the turn's listing has no products. */
  fallback: IListingPageContext | null;
}

type Listing = UseQueryRefinementReturn['listing'];

interface State extends Omit<
  UseQueryRefinementReturn,
  'refine' | 'selectChip'
> {
  /** The `pageContext` prop last handled, by `listingKey`. */
  seenKey: string;
  /** The listing last reported through `onListingChange`, until the site passes it back. */
  reportedKey: string | null;
  /** The listing on screen: the last one the site passed, or the last one reported, whichever is newer. */
  current: IListingPageContext | null;
  turn: Turn | null;
}

type Action =
  | { type: 'page'; pageContext: IListingPageContext | null; key: string }
  | { type: 'refine'; shopperInput: string }
  | { type: 'chip'; choice: IRefinementChoice }
  | { type: 'event'; turnId: number; event: AgentInsightsEvent }
  | {
      type: 'finish';
      turnId: number;
      outcome:
        | { kind: 'changed'; pageContext: IListingPageContext }
        | { kind: 'kept' }
        | { kind: 'empty' };
    }
  | { type: 'fail'; turnId: number; error: IQueryRefinementError };

const clearedTurnOutput = {
  message: '',
  listing: null,
  chips: null,
  results: [] as IProduct[],
  error: null,
};

function startTurn(
  state: State,
  pageContext: IListingPageContext,
  shopperInput?: string
): State {
  return {
    ...state,
    ...clearedTurnOutput,
    status: 'loading',
    turn: {
      id: (state.turn?.id ?? 0) + 1,
      pageContext,
      shopperInput,
      threadId: state.threadId,
      fallback: state.current,
    },
  };
}

function initialState(pageContext: IListingPageContext | null): State {
  const state: State = {
    status: 'idle',
    ...clearedTurnOutput,
    threadId: null,
    seenKey: listingKey(pageContext),
    reportedKey: null,
    current: pageContext,
    turn: null,
  };
  return pageContext ? startTurn(state, pageContext) : state;
}

function toResults(
  event: Extract<AgentInsightsEvent, { type: 'item_results' }>
): IProduct[] {
  return event.results
    .map(toProduct)
    .filter((product): product is IProduct => product !== null);
}

/** One stream event, applied to the turn it belongs to. */
function applyEvent(state: State, event: AgentInsightsEvent): State {
  switch (event.type) {
    case 'start':
      return {
        ...state,
        status: 'streaming',
        threadId: event.threadId ?? state.threadId,
      };
    case 'message':
      return {
        ...state,
        message: state.message
          ? `${state.message}\n\n${event.text}`
          : event.text,
      };
    case 'item_results': {
      // At most one result set per turn is applied: the first.
      if (state.listing) return state;
      const listing: Listing = event.listing ?? null;
      return { ...state, listing, results: toResults(event) };
    }
    case 'follow_up_refinement':
      if (state.chips || event.choices.length < 2) return state;
      return {
        ...state,
        chips: { question: event.question, choices: event.choices },
      };
    default:
      return state;
  }
}

function reducer(state: State, action: Action): State {
  if (action.type === 'page') {
    const seen = { ...state, seenKey: action.key };
    // The site passing back the listing this hook reported: it's already on screen.
    if (action.key === state.reportedKey) return { ...seen, reportedKey: null };
    if (!action.pageContext) {
      return {
        ...seen,
        ...clearedTurnOutput,
        status: 'idle',
        current: null,
        turn: null,
      };
    }
    const threadId = sameScope(state.current, action.pageContext)
      ? state.threadId
      : null;
    return startTurn(
      { ...seen, reportedKey: null, threadId },
      action.pageContext
    );
  }

  if (action.type === 'refine') {
    return state.current
      ? startTurn(state, state.current, action.shopperInput)
      : state;
  }

  if (action.type === 'chip') {
    return state.current
      ? startTurn(state, applyChoice(state.current, action.choice))
      : state;
  }

  // Everything below belongs to one turn: a superseded turn's late updates are dropped.
  if (action.turnId !== state.turn?.id) return state;

  if (action.type === 'event') return applyEvent(state, action.event);

  if (action.type === 'finish') {
    const { outcome } = action;
    if (outcome.kind === 'changed') {
      return {
        ...state,
        status: 'done',
        current: outcome.pageContext,
        reportedKey: listingKey(outcome.pageContext),
      };
    }
    if (outcome.kind === 'empty') {
      return { ...state, status: 'done', current: state.turn.fallback };
    }
    return { ...state, status: 'done' };
  }

  return {
    ...state,
    ...clearedTurnOutput,
    status: 'error',
    error: action.error,
  };
}

function toError(err: unknown): IQueryRefinementError {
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

function isAbort(err: unknown): boolean {
  return err instanceof Error && err.name === 'AbortError';
}

/**
 * Calls one of the site's callbacks. An exception in the site's code is logged, so it can't be
 * taken for a failed refinement.
 */
function notify(callback: () => void): void {
  try {
    callback();
  } catch (err) {
    console.error('CioQueryRefinement: a callback threw', err);
  }
}

const hasChange = (change: IListingChange) =>
  change.added.length > 0 || change.removed.length > 0;

/**
 * Runs Query Refinement on a product listing page. Pass the listing on screen as `pageContext`: the
 * hook sends it when the page opens and whenever it changes, sends the shopper's words through
 * `refine` and chip taps through `selectChip`, and reports a refined listing through
 * `callbacks.onListingChange`. Pass that listing back as `pageContext` once your search has run;
 * the hook recognizes it and doesn't send it again. A new refinement aborts the one in flight.
 *
 * @example
 * ```tsx
 * const { message, chips, refine, selectChip } = useQueryRefinement({
 *   cioJsClient,
 *   pageContext,
 *   callbacks: { onListingChange: (next) => setPageContext(next) },
 * });
 * ```
 */
export default function useQueryRefinement(
  props: IQueryRefinementProps
): UseQueryRefinementReturn {
  const identity = resolveIdentity(props);
  // Without a key there's nothing to send: the hook stays idle.
  const pageContext = identity ? props.pageContext : null;
  const key = listingKey(pageContext);

  const [state, dispatch] = useReducer(reducer, pageContext, initialState);

  // A new listing from the site is handled in the same render, so no frame shows the previous
  // listing's summary or chips (React's "adjusting state when a prop changes").
  if (key !== state.seenKey) dispatch({ type: 'page', pageContext, key });

  const latest = useRef({ identity, props });
  useEffect(() => {
    latest.current = { identity, props };
  });

  const { turn } = state;

  useEffect(() => {
    const sentIdentity = latest.current.identity;
    if (!turn || !sentIdentity) return undefined;
    const turnId = turn.id;
    const callbacks = () => latest.current.props.callbacks;

    const controller = new AbortController();
    let timedOut = false;
    let timer: ReturnType<typeof setTimeout>;
    const restartTimer = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, IDLE_TIMEOUT_MS);
    };

    const request = buildRequest({
      identity: sentIdentity,
      pageContext: turn.pageContext,
      shopperInput: turn.shopperInput,
      threadId: turn.threadId,
      parentResultId: latest.current.props.parentResultId,
    });

    const fail = (error: IQueryRefinementError) => {
      dispatch({ type: 'fail', turnId: turnId, error });
      notify(() => callbacks()?.onError?.(error));
    };

    async function run() {
      let listing: Listing = null;
      let productCount = 0;
      let serverError: IQueryRefinementError | null = null;

      restartTimer();
      for await (const event of streamQueryRefinement(
        request,
        controller.signal
      )) {
        if (controller.signal.aborted) return;
        restartTimer();
        dispatch({ type: 'event', turnId: turnId, event });
        if (event.type === 'item_results' && !listing) {
          listing = event.listing ?? null;
          productCount = toResults(event).length;
        } else if (event.type === 'server_error') {
          serverError = { status: event.statusCode, message: event.message };
        } else if (event.type === 'end') {
          break;
        }
      }
      clearTimeout(timer);
      if (controller.signal.aborted) return;

      // A failure mid-stream drops the whole turn, results included: the shopper keeps their listing.
      if (serverError) {
        fail(serverError);
      } else if (listing && productCount === 0) {
        dispatch({
          type: 'finish',
          turnId: turnId,
          outcome: { kind: 'empty' },
        });
      } else if (listing && hasChange(listing)) {
        const { pageContext: next, added, removed } = listing;
        dispatch({
          type: 'finish',
          turnId: turnId,
          outcome: { kind: 'changed', pageContext: next },
        });
        notify(() => callbacks()?.onListingChange?.(next, { added, removed }));
      } else {
        dispatch({
          type: 'finish',
          turnId: turnId,
          outcome: { kind: 'kept' },
        });
      }
    }

    run().catch((err: unknown) => {
      clearTimeout(timer);
      if (timedOut) {
        fail({
          status: 0,
          code: 'timeout',
          message: `No response from the agent in ${IDLE_TIMEOUT_MS / 1000} seconds`,
        });
        return;
      }
      if (controller.signal.aborted || isAbort(err)) return;
      fail(toError(err));
    });

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [turn]);

  const refine = useCallback((text: string) => {
    const shopperInput = text.trim();
    if (shopperInput) dispatch({ type: 'refine', shopperInput });
  }, []);

  const selectChip = useCallback(
    (choice: IRefinementChoice) => dispatch({ type: 'chip', choice }),
    []
  );

  return {
    status: state.status,
    message: state.message,
    listing: state.listing,
    chips: state.chips,
    results: state.results,
    threadId: state.threadId,
    error: state.error,
    refine,
    selectChip,
  };
}
