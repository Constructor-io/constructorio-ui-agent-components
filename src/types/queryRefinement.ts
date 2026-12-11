import type {
  AgentStatus,
  CioAgentTheme,
  IAgentClientProps,
  IAgentError,
  IFilterExpression,
  IListingPageContext,
  Translations,
} from './index';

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

/** Where the current refinement turn is. */
export type QueryRefinementStatus = AgentStatus;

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
   * Called when a refinement fails: any status but 200, a network failure (`status` 0), a
   * `server_error` while it streams, or no event for 30 seconds. The listing stays as it was. The
   * summary and chips are hidden, except a summary or chips that arrived before a `server_error`,
   * which stay. If the shopper asked, an error message says so.
   */
  onError?: (error: IAgentError) => void;
  /**
   * The label of an active filter. By default its values, joined with commas, or `min–max` for a
   * range, in dollars for a price filter. Filter values are the catalog's, so map them to display
   * names here.
   */
  formatFilter?: (filter: IFilterExpression) => string;
}

/** Props for the CioQueryRefinement component. */
export interface IQueryRefinementProps extends IAgentClientProps {
  /**
   * The listing on screen. Pass the `pageContext` that `callbacks.onListingChange` reports back here
   * after your search runs. Any other new value (the page opening, a filter changed by hand, a new
   * search) starts a refinement with no shopper input. A new search term or category starts a new
   * conversation thread. `null` renders nothing and sends nothing.
   */
  pageContext: IListingPageContext | null;
  /**
   * The `result_id` of the search or browse response the listing came from. Analytics only. Not sent
   * yet: the JS client has no parameter for it.
   */
  parentResultId?: string;
  /** Callback functions for a refinement's outcome. */
  callbacks?: IQueryRefinementCallbacks;
  /** Theme overrides for customizing visual appearance via CSS custom properties. */
  theme?: CioAgentTheme;
  /** Translation overrides for internationalizing UI strings. */
  translations?: Translations;
}
