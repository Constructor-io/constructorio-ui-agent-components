import { useCallback, useEffect, useReducer, useRef } from 'react';

import type ConstructorIOClient from '@constructor-io/constructorio-client-javascript';

import type {
  IListingChange,
  IListingPageContext,
  IProduct,
  IQueryRefinementError,
  IQueryRefinementProps,
  IRefinementChoice,
  QueryRefinementStatus,
} from '@src/types';
import toProduct from '@src/utils/toProduct';

import { resolveIdentity } from '../shared/services/agentIdentity';
import { AgentInsightsRequestError } from '../shared/services/agentInsightsClient';
import type { AgentInsightsEvent } from '../shared/services/agentInsightsTypes';

import {
  applyChoice,
  buildRequest,
  diffListings,
  listingKey,
  sameScope,
  streamQueryRefinement,
} from './queryRefinementClient';

/** A turn that sends no event for this long has failed, as a timeout. */
export const IDLE_TIMEOUT_MS = 30_000;

/** One refinement request. */
interface Turn {
  id: number;
  /** The listing sent: the one on screen, or with a chip's filter applied. */
  pageContext: IListingPageContext;
  shopperInput?: string;
  /** The thread to continue, as it stood when the turn started. */
  threadId: string | null;
  /**
   * The listing on screen when the turn was sent. The turn changed the listing when its result
   * differs from this one, which a chip tap's result always does though the API reports no change
   * against the request.
   */
  base: IListingPageContext;
  /**
   * What to show if the turn's listing has no products: the listing before the turn, which for a
   * filter the site changed by hand is the one before that change.
   */
  fallback: IListingPageContext | null;
  /**
   * The site started the turn: the page opened, or the site changed the listing. Such a turn shows
   * the listing as the site described it, so it never reports one back. A site that reshapes what it
   * is given could otherwise trade listings with the API forever.
   */
  fromSite: boolean;
}

/** What useQueryRefinement returns. */
export interface UseQueryRefinementReturn {
  status: QueryRefinementStatus;
  /** The agent's summary of the results. Several messages are joined with a blank line. */
  message: string;
  /** The listing the last refinement produced, with the filters it changed. */
  listing: (IListingChange & { pageContext: IListingPageContext }) | null;
  /** The next refinements to offer, when the agent sent at least two. */
  chips: { question: string; choices: IRefinementChoice[] } | null;
  /** The first page of refined products, for sites that render them directly. */
  results: IProduct[];
  /** The conversation thread, once a turn has opened one. */
  threadId: string | null;
  /** Set when `status` is `error`. */
  error: IQueryRefinementError | null;
  /** Sends the shopper's words as the next refinement. Blank text is ignored. */
  refine: (text: string) => void;
  /** Applies a chip: replaces the filter with the same name, or adds it, with no shopper input. */
  selectChip: (choice: IRefinementChoice) => void;
}

/** Reported listings remembered until the site passes them back; older ones are forgotten. */
const MAX_REPORTED = 10;

type Listing = UseQueryRefinementReturn['listing'];

interface State extends Omit<
  UseQueryRefinementReturn,
  'refine' | 'selectChip'
> {
  /** The `pageContext` prop last handled, by `listingKey`. */
  seenKey: string;
  /**
   * Listings reported through `onListingChange` that the site hasn't passed back yet, oldest first.
   * A site whose searches finish late may pass back one that's no longer the newest.
   */
  reportedKeys: string[];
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

function startTurn(state: State, turn: Omit<Turn, 'id' | 'threadId'>): State {
  return {
    ...state,
    ...clearedTurnOutput,
    status: 'loading',
    current: turn.base,
    turn: { ...turn, id: (state.turn?.id ?? 0) + 1, threadId: state.threadId },
  };
}

function initialState(pageContext: IListingPageContext | null): State {
  const state: State = {
    status: 'idle',
    ...clearedTurnOutput,
    threadId: null,
    seenKey: listingKey(pageContext),
    reportedKeys: [],
    current: pageContext,
    turn: null,
  };
  return pageContext
    ? startTurn(state, {
        pageContext,
        base: pageContext,
        fallback: null,
        fromSite: true,
      })
    : state;
}

function toResults(
  event: Extract<AgentInsightsEvent, { type: 'item_results' }>
): IProduct[] {
  return event.results
    .map(toProduct)
    .filter((product): product is IProduct => product !== null);
}

/** One stream event, applied to the turn it belongs to. */
function applyEvent(
  state: State,
  turn: Turn,
  event: AgentInsightsEvent
): State {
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
      // Marked against the listing on screen, so a chip's filter shows as added.
      const listing: Listing = event.listing
        ? {
            pageContext: event.listing.pageContext,
            ...diffListings(turn.base, event.listing.pageContext),
          }
        : null;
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
    // The site passing back a listing this hook reported: it, and any reported before it, are done.
    const reported = state.reportedKeys.indexOf(action.key);
    if (reported !== -1) {
      return { ...seen, reportedKeys: state.reportedKeys.slice(reported + 1) };
    }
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
      { ...seen, reportedKeys: [], threadId },
      {
        pageContext: action.pageContext,
        base: action.pageContext,
        fallback: state.current,
        fromSite: true,
      }
    );
  }

  if (action.type === 'refine') {
    const { current } = state;
    return current
      ? startTurn(state, {
          pageContext: current,
          shopperInput: action.shopperInput,
          base: current,
          fallback: current,
          fromSite: false,
        })
      : state;
  }

  if (action.type === 'chip') {
    const { current } = state;
    return current
      ? startTurn(state, {
          pageContext: applyChoice(current, action.choice),
          base: current,
          fallback: current,
          fromSite: false,
        })
      : state;
  }

  // Everything below belongs to one turn: a superseded turn's late updates are dropped.
  if (action.turnId !== state.turn?.id) return state;

  if (action.type === 'event') {
    return applyEvent(state, state.turn, action.event);
  }

  if (action.type === 'finish') {
    const { outcome } = action;
    if (outcome.kind === 'changed') {
      return {
        ...state,
        status: 'done',
        current: outcome.pageContext,
        reportedKeys: [
          ...state.reportedKeys,
          listingKey(outcome.pageContext),
        ].slice(-MAX_REPORTED),
      };
    }
    if (outcome.kind === 'empty') {
      // The listing found nothing: the shopper keeps the one they had, so its filters aren't shown.
      return {
        ...state,
        status: 'done',
        listing: null,
        results: [],
        current: state.turn.fallback ?? state.turn.base,
      };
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

/**
 * Runs Query Refinement on a product listing page. Pass the listing on screen as `pageContext`: the
 * hook sends it when the page opens and whenever it changes, sends the shopper's words through
 * `refine` and chip taps through `selectChip`, and reports a refined listing through
 * `callbacks.onListingChange`. Pass that listing back as `pageContext` once your search has run;
 * the hook recognizes it and doesn't send it again. A new refinement aborts the one in flight.
 */
export default function useQueryRefinementData(
  props: IQueryRefinementProps,
  client: ConstructorIOClient | null
): UseQueryRefinementReturn {
  const identity =
    client && !props.abTest?.isControl ? resolveIdentity(client) : null;
  // Without a key, or for the control arm of an A/B test, there's nothing to send: the hook stays idle.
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
    const { id: turnId, base, fromSite } = turn;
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
      dispatch({ type: 'fail', turnId, error });
      notify(() => callbacks()?.onError?.(error));
    };

    async function run() {
      let refined: IListingPageContext | null = null;
      let productCount = 0;
      let serverError: IQueryRefinementError | null = null;

      restartTimer();
      for await (const event of streamQueryRefinement(
        request,
        controller.signal,
        restartTimer
      )) {
        if (controller.signal.aborted) return;
        restartTimer();
        dispatch({ type: 'event', turnId, event });
        if (event.type === 'item_results' && !refined) {
          refined = event.listing?.pageContext ?? null;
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
      } else if (refined && productCount === 0) {
        dispatch({
          type: 'finish',
          turnId,
          outcome: { kind: 'empty' },
        });
      } else if (
        refined &&
        !fromSite &&
        listingKey(refined) !== listingKey(base)
      ) {
        const next = refined;
        dispatch({
          type: 'finish',
          turnId,
          outcome: { kind: 'changed', pageContext: next },
        });
        const change = diffListings(base, next);
        notify(() => callbacks()?.onListingChange?.(next, change));
      } else {
        dispatch({
          type: 'finish',
          turnId,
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
