import type { CioAgentOverviewTheme, IProduct, Translations } from './index';

/**
 * One filter, as `page_context.filters` and the API's listing carry it. A filter with no
 * `match_type`, or `any`, is one the agent may change; `all` and `none` are fixed.
 */
export interface IFilterExpression {
  name: string;
  value?: string[];
  range?: [number | string, number | string];
  match_type?: 'any' | 'all' | 'none';
}

/**
 * The listing on screen, in the shape the API's `page_context` takes. `filters` may be a list of
 * expressions, or your search request's `filters` object copied as is (with `filter_match_types`
 * beside it, if you use one).
 */
export interface IListingPageContext {
  page_type: 'plp';
  /** The search that produced the listing. Required unless `browse_filter` is set. */
  search_term?: string;
  /** The category, for a browse page. */
  browse_filter?: { name: 'group_id'; value: string };
  filters?: IFilterExpression[] | Record<string, string | string[]>;
  filter_match_types?: Record<string, string>;
}

/** A chip: its label, and the one filter value a tap applies. */
export interface IRefinementChoice {
  label: string;
  filter: IFilterExpression;
}

/** The filters a refinement changed, against the listing it was sent. A changed value is in both. */
export interface IListingChange {
  added: IFilterExpression[];
  removed: IFilterExpression[];
}

/** Why a refinement failed. */
export interface IQueryRefinementError {
  /** The HTTP status, or 0 when there was no response (a network failure or a timeout). */
  status: number;
  /** The API's error code, such as `rate_limit_exceeded`, or `timeout`. */
  code?: string;
  message: string;
}

/**
 * Where the current turn is: `idle` before the first one, `loading` until the stream opens,
 * `streaming` while it arrives, then `done` or `error`.
 */
export type QueryRefinementStatus =
  'idle' | 'loading' | 'streaming' | 'done' | 'error';

/** Theme overrides: the same CSS custom properties as Agent Overview. */
export type CioQueryRefinementTheme = CioAgentOverviewTheme;

/** Callbacks for a refinement's outcome. */
export interface IQueryRefinementCallbacks {
  /**
   * A refinement changed the listing. Run your search or browse call with `pageContext`, and pass it
   * back as the `pageContext` prop. Not called when nothing matched or the refinement failed: the
   * shopper keeps the listing they had.
   */
  onListingChange?: (
    pageContext: IListingPageContext,
    change: IListingChange
  ) => void;
  /**
   * Called when a refinement fails: any status but 200, a `server_error` while it streams, or no
   * event for 30 seconds. The summary and chips are hidden; the listing stays as it was.
   */
  onError?: (error: IQueryRefinementError) => void;
  /**
   * The label of an active filter. By default its values, joined with commas, or `min–max` for a
   * range. Filter values are the catalog's, so map them to display names here.
   */
  formatFilter?: (filter: IFilterExpression) => string;
}

/** Props for the CioQueryRefinement component and useQueryRefinement hook. */
export interface IQueryRefinementProps {
  /**
   * The Constructor client your site searches with. Its index key, shopper identity, segments and
   * test cells are sent with every refinement. Takes precedence over `apiKey`.
   */
  cioJsClient?: unknown;
  /** Your index key, when you don't pass `cioJsClient`. Send `clientId` and `sessionId` with it. */
  apiKey?: string;
  /** The shopper's client id (`i`), when you don't pass `cioJsClient`. */
  clientId?: string;
  /** The shopper's session id (`s`), when you don't pass `cioJsClient`. */
  sessionId?: number;
  /** The logged-in shopper's id (`ui`), when you don't pass `cioJsClient`. */
  userId?: string;
  /**
   * The listing on screen. Pass the `pageContext` that `callbacks.onListingChange` reports back here
   * after your search runs. Any other new value (the page opening, a filter changed by hand, a new
   * search) starts a refinement with no shopper input. A new search term or category starts a new
   * conversation thread. `null` renders the refine box and sends nothing.
   */
  pageContext: IListingPageContext | null;
  /** The `result_id` of the search or browse response the listing came from. Analytics only. */
  parentResultId?: string;
  /** Callback functions for a refinement's outcome. */
  callbacks?: IQueryRefinementCallbacks;
  /** Theme overrides for customizing visual appearance via CSS custom properties. */
  theme?: CioQueryRefinementTheme;
  /** Translation overrides for internationalizing UI strings. */
  translations?: Translations;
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
