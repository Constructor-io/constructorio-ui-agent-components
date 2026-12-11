import { useCallback, useEffect, useReducer, useRef } from 'react';

import type ConstructorIOClient from '@constructor-io/constructorio-client-javascript';

import type {
  IAgentError,
  IFilterExpression,
  IListingChange,
  IListingPageContext,
  IProduct,
  IQueryRefinementProps,
  IRefinementChoice,
  QueryRefinementStatus,
} from '@src/types';
import { componentName } from '@src/utils/libraryTag';
import toProduct from '@src/utils/toProduct';

import type { AgentInsightsEvent } from '../shared/services/agentInsightsTypes';
import {
  idleTimer,
  isAbort,
  notify,
  TIMEOUT_ERROR,
  toAgentError,
} from '../shared/services/agentRequest';

import {
  applyChoice,
  diffListings,
  listingKey,
  removeFilter,
  sameScope,
  streamQueryRefinement,
} from './queryRefinementClient';

const COMPONENT = componentName('query-refinement');

/** One refinement request. */
interface Turn {
  id: number;
  /** The listing sent: the one on screen, or with a chip's filter applied or a filter removed. */
  pageContext: IListingPageContext;
  shopperInput?: string;
  /** The thread to continue, as it stood when the turn started. */
  threadId: string | null;
  /**
   * The listing on screen when the turn was sent. The turn changed the listing when its result
   * differs from this one, which a chip tap's or a removal's result always does though the API reports no change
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
  /** Set when `status` is `error`. */
  error: IAgentError | null;
  /** Sends the shopper's words as the next refinement. Blank text is ignored. */
  refine: (text: string) => void;
  /** Applies a chip: replaces the filter with the same name, or adds it, with no shopper input. */
  selectChip: (choice: IRefinementChoice) => void;
  /** Takes an editable filter off the listing, as a turn of its own with no shopper input. */
  removeFilter: (filter: IFilterExpression) => void;
}

/** Reported listings remembered until the site passes them back; older ones are forgotten. */
const MAX_REPORTED = 10;

type Listing = UseQueryRefinementReturn['listing'];

interface State extends Omit<
  UseQueryRefinementReturn,
  'refine' | 'selectChip' | 'removeFilter'
> {
  /** The conversation thread, once a turn has opened one. */
  threadId: string | null;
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
  | { type: 'remove'; filter: IFilterExpression }
  | { type: 'event'; turnId: number; event: AgentInsightsEvent }
  | {
      type: 'finish';
      turnId: number;
      outcome:
        | { kind: 'changed'; pageContext: IListingPageContext }
        | { kind: 'kept' }
        | { kind: 'empty' };
    }
  | {
      type: 'fail';
      turnId: number;
      error: IAgentError;
      /** Keep the turn's summary and chips: the agent failed after sending them. */
      keepOutput?: boolean;
    };

const clearedTurnOutput = {
  message: '',
  listing: null,
  chips: null,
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

/** The products of a result set that can be shown. */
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
      return { ...state, listing };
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

  if (action.type === 'chip' || action.type === 'remove') {
    const { current } = state;
    return current
      ? startTurn(state, {
          pageContext:
            action.type === 'chip'
              ? applyChoice(current, action.choice)
              : removeFilter(current, action.filter),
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
        current: state.turn.fallback ?? state.turn.base,
      };
    }
    return { ...state, status: 'done' };
  }

  return {
    ...state,
    ...clearedTurnOutput,
    ...(action.keepOutput && { message: state.message, chips: state.chips }),
    status: 'error',
    error: action.error,
  };
}

/**
 * Runs Query Refinement on a product listing page. Pass the listing on screen as `pageContext`: the
 * hook sends it when the page opens and whenever it changes, sends the shopper's words through
 * `refine`, chip taps through `selectChip` and a filter the shopper takes off through
 * `removeFilter`, and reports a refined listing through
 * `callbacks.onListingChange`. Pass that listing back as `pageContext` once your search has run;
 * the hook recognizes it and doesn't send it again. A new refinement aborts the one in flight.
 */
export default function useQueryRefinementData(
  props: IQueryRefinementProps,
  client: ConstructorIOClient | null
): UseQueryRefinementReturn {
  const sender = client && !props.abTest?.isControl ? client : null;
  // Without a client, or for the control arm of an A/B test, there's nothing to send: the hook stays idle.
  const pageContext = sender ? props.pageContext : null;
  const key = listingKey(pageContext);

  const [state, dispatch] = useReducer(reducer, pageContext, initialState);

  // A new listing from the site is handled in the same render, so no frame shows the previous
  // listing's summary or chips (React's "adjusting state when a prop changes").
  if (key !== state.seenKey) dispatch({ type: 'page', pageContext, key });

  const latest = useRef({ sender, props });
  useEffect(() => {
    latest.current = { sender, props };
  });

  const { turn } = state;

  useEffect(() => {
    const sentClient = latest.current.sender;
    if (!turn || !sentClient) return undefined;
    const { id: turnId, base, fromSite } = turn;
    const callbacks = () => latest.current.props.callbacks;

    const controller = new AbortController();
    const timer = idleTimer(controller);

    const fail = (error: IAgentError, keepOutput = false) => {
      dispatch({ type: 'fail', turnId, error, keepOutput });
      notify(COMPONENT, () => callbacks()?.onError?.(error));
    };

    const to: ConstructorIOClient = sentClient;
    const call = {
      pageContext: turn.pageContext,
      shopperInput: turn.shopperInput,
      threadId: turn.threadId,
    };

    async function run() {
      let refined: IListingPageContext | null = null;
      let productCount = 0;
      let serverError: IAgentError | null = null;
      let resultId = '';
      let shown = false;

      timer.restart();
      for await (const event of streamQueryRefinement(
        to,
        call,
        controller.signal,
        timer.restart
      )) {
        if (controller.signal.aborted) return;
        timer.restart();
        resultId = event.resultId || resultId;
        if (event.type === 'message' || event.type === 'follow_up_refinement') {
          shown = true;
        }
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
      timer.clear();
      // A timeout can end the stream without an error: it still failed.
      if (timer.timedOut()) throw new Error(TIMEOUT_ERROR.message);
      if (controller.signal.aborted) return;

      // A failure mid-stream keeps the summary and chips already shown, but not the refined listing:
      // the shopper keeps theirs.
      if (serverError) {
        console.warn(`${COMPONENT}: the agent failed mid-stream`, { resultId });
        fail(serverError, shown);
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
        notify(COMPONENT, () => callbacks()?.onListingChange?.(next, change));
      } else {
        dispatch({
          type: 'finish',
          turnId,
          outcome: { kind: 'kept' },
        });
      }
    }

    run().catch((err: unknown) => {
      timer.clear();
      if (timer.timedOut()) {
        fail(TIMEOUT_ERROR);
        return;
      }
      if (controller.signal.aborted || isAbort(err)) return;
      fail(toAgentError(err));
    });

    return () => {
      timer.clear();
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

  const removeFilterFromListing = useCallback(
    (filter: IFilterExpression) => dispatch({ type: 'remove', filter }),
    []
  );

  return {
    status: state.status,
    message: state.message,
    listing: state.listing,
    chips: state.chips,
    error: state.error,
    refine,
    selectChip,
    removeFilter: removeFilterFromListing,
  };
}
