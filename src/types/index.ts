// cspell:ignore cnstrc -- Constructor's page global, window.cnstrc
import type ConstructorIOClient from '@constructor-io/constructorio-client-javascript';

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

/** Theme for every component's `theme` prop. All properties map to CSS custom properties. */
export interface CioAgentTheme {
  /** Font family for all text in the component. Maps to `--cio-font-family`. */
  fontFamily?: React.CSSProperties['fontFamily'];
  /** Extra-small font size (e.g. badges). Maps to `--cio-font-size-xs`. */
  fontSizeXs?: React.CSSProperties['fontSize'];
  /** Small font size (e.g. prices). Maps to `--cio-font-size-sm`. */
  fontSizeSm?: React.CSSProperties['fontSize'];
  /** Base font size. Maps to `--cio-font-size-base`. */
  fontSizeBase?: React.CSSProperties['fontSize'];
  /** Large font size (e.g. section titles). Maps to `--cio-font-size-lg`. */
  fontSizeLg?: React.CSSProperties['fontSize'];
  /** Line height for text. Maps to `--cio-line-height`. */
  lineHeight?: React.CSSProperties['lineHeight'];
  /** Normal font weight. Maps to `--cio-font-weight-normal`. */
  fontWeightNormal?: React.CSSProperties['fontWeight'];
  /** Medium font weight. Maps to `--cio-font-weight-medium`. */
  fontWeightMedium?: React.CSSProperties['fontWeight'];
  /** Semibold font weight. Maps to `--cio-font-weight-semibold`. */
  fontWeightSemibold?: React.CSSProperties['fontWeight'];
  /** Bold font weight. Maps to `--cio-font-weight-bold`. */
  fontWeightBold?: React.CSSProperties['fontWeight'];

  /** Primary text color. Maps to `--cio-color-primary`. */
  primaryColor?: React.CSSProperties['color'];
  /** Secondary text color. Maps to `--cio-color-secondary`. */
  secondaryColor?: React.CSSProperties['color'];
  /** Muted text color (e.g. descriptions). Maps to `--cio-color-muted`. */
  mutedColor?: React.CSSProperties['color'];
  /** Subtle color for light accents. Maps to `--cio-color-subtle`. */
  subtleColor?: React.CSSProperties['color'];
  /** Product name text color. Maps to `--cio-color-product-name`. */
  productNameColor?: React.CSSProperties['color'];
  /** Border color for cards and sections. Maps to `--cio-color-border`. */
  borderColor?: React.CSSProperties['color'];
  /** Background color of the root container. Maps to `--cio-color-background`. */
  background?: React.CSSProperties['backgroundColor'];
  /** Muted background color for sections. Maps to `--cio-color-background-muted`. */
  backgroundMuted?: React.CSSProperties['backgroundColor'];
  /**
   * Background behind product photos, which are multiplied onto it so a photo on white blends in.
   * In Agent Recommendations, a store with a dark background sets a light one, or the photos turn
   * dark. Maps to `--cio-color-image-background`. @default white (AI Overview) or backgroundMuted
   * (Agent Recommendations)
   */
  imageBackground?: React.CSSProperties['backgroundColor'];
  /**
   * Color that marks a state, such as a filter a refinement added or a selected option. Maps to
   * `--cio-color-accent`. @default primaryColor
   */
  accentColor?: React.CSSProperties['color'];

  /** Corner radius of loading placeholders. Maps to `--cio-radius-sm`. @default 4px */
  radiusSm?: React.CSSProperties['borderRadius'];
  /** Corner radius of buttons. Maps to `--cio-radius-md`. @default 8px */
  radiusMd?: React.CSSProperties['borderRadius'];
  /**
   * Corner radius of chips: Query Refinement's suggestions and Agent Recommendations' options. A
   * square-cornered store sets `0`. Maps to `--cio-radius-chip`. @default 999px (a pill)
   */
  chipRadius?: React.CSSProperties['borderRadius'];
  /** Corner radius of surfaces and product cards. Maps to `--cio-radius-lg`. @default 12px */
  radiusLg?: React.CSSProperties['borderRadius'];

  /** Size of carousel navigation arrows. Maps to `--cio-arrow-size`. */
  arrowSize?: React.CSSProperties['width'];
  /** Border radius of carousel arrows. Maps to `--cio-arrow-border-radius`. */
  arrowBorderRadius?: React.CSSProperties['borderRadius'];
  /** Border color of carousel arrows. Maps to `--cio-arrow-border-color`. */
  arrowBorderColor?: React.CSSProperties['color'];
  /** Border color of carousel arrows on hover. Maps to `--cio-arrow-border-color-hover`. */
  arrowBorderColorHover?: React.CSSProperties['color'];
  /** Icon color of carousel arrows. Maps to `--cio-arrow-color`. */
  arrowColor?: React.CSSProperties['color'];
  /** Box shadow of carousel arrows. Maps to `--cio-arrow-shadow`. */
  arrowShadow?: React.CSSProperties['boxShadow'];
  /** Box shadow of carousel arrows on hover. Maps to `--cio-arrow-shadow-hover`. */
  arrowShadowHover?: React.CSSProperties['boxShadow'];

  /** Extra-small spacing unit. Maps to `--cio-spacing-xs`. */
  spacingXs?: React.CSSProperties['gap'];
  /** Small spacing unit. Maps to `--cio-spacing-sm`. */
  spacingSm?: React.CSSProperties['gap'];
  /** Medium spacing unit. Maps to `--cio-spacing-md`. */
  spacingMd?: React.CSSProperties['gap'];
  /** Large spacing unit. Maps to `--cio-spacing-lg`. */
  spacingLg?: React.CSSProperties['gap'];
  /** Extra-large spacing unit. Maps to `--cio-spacing-xl`. */
  spacingXl?: React.CSSProperties['gap'];
  /** Double extra-large spacing unit. Maps to `--cio-spacing-2xl`. */
  spacing2xl?: React.CSSProperties['gap'];
}

/** Callback functions for handling user interactions within the Agent Overview component. */
export interface IAgentOverviewCallbacks {
  /** Called when a user clicks a product card, with the product set the product came from. */
  onProductClick?: (
    event: React.MouseEvent,
    product: IProduct,
    section: IAgentOverviewSection
  ) => void;
  /**
   * Called when a user clicks a card's add-to-cart button, with the product set the product came
   * from. Cards show the button only when it is set.
   */
  onAddToCart?: (
    event: React.MouseEvent,
    product: IProduct,
    section: IAgentOverviewSection
  ) => void;
  /** Builds a URL for a product card link. If not provided, the product's default URL is used. */
  getProductUrl?: (product: IProduct) => string;
  /**
   * Formats a card's price, such as in the store's currency and locale. By default, US dollars:
   * `$79.00`.
   */
  formatPrice?: (product: IProduct) => string;
  /**
   * Called when the agent gives no overview for the search: a 204, a 422 for a query it finds
   * unsuitable, or a stream that ends with neither text nor products. The page can collapse the
   * space it kept for one. Not called when no request is made. An answer with text and no products
   * is an overview: it shows the text alone.
   */
  onNoOverview?: () => void;
  /**
   * Called when the overview fails and nothing is shown: any other status but 200, a network
   * failure (`status` 0), a `server_error` while it streams, or no event for 30 seconds. Not called
   * when products were already shown: a failure after them keeps them as a finished overview.
   */
  onError?: (error: IAgentError) => void;
}

/**
 * Translations type for internationalizing UI strings.
 * All keys are optional — any non-provided translation will fall back to the English default.
 */
export type Translations = {
  'CioAgentOverview.badge'?: string;
  'CioAgentOverview.addToCart'?: string;
  'CioAgentOverview.showMore'?: string;
  'CioAgentOverview.showLess'?: string;
  'CioAgentOverview.categories.label'?: string;
  'CioAgent.carousel.previous'?: string;
  'CioAgent.carousel.next'?: string;
  'CioAgent.carousel.label'?: string;
  'CioAgentOverview.status.loading'?: string;
  'CioAgentOverview.status.done'?: string;
  'CioAgentRecommendations.fallbackTitle'?: string;
  'CioAgentRecommendations.refinement.label'?: string;
  'CioAgentRecommendations.badge'?: string;
  'CioAgentRecommendations.addToCart'?: string;
  'CioAgentRecommendations.status.loading'?: string;
  'CioAgentRecommendations.status.done'?: string;
  'CioQueryRefinement.input.label'?: string;
  'CioQueryRefinement.input.placeholder'?: string;
  'CioQueryRefinement.submit'?: string;
  'CioQueryRefinement.badge'?: string;
  'CioQueryRefinement.badge.loading'?: string;
  'CioQueryRefinement.badge.summary'?: string;
  'CioQueryRefinement.error'?: string;
  'CioQueryRefinement.filters.label'?: string;
  /** @deprecated No longer used: an added filter shows no "New". Goes in the next major release. */
  'CioQueryRefinement.filters.added'?: string;
  'CioQueryRefinement.filters.remove'?: string;
  'CioQueryRefinement.chips.label'?: string;
  'CioQueryRefinement.other'?: string;
  'CioQueryRefinement.close'?: string;
  'CioQueryRefinement.status.loading'?: string;
  'CioQueryRefinement.status.done'?: string;
};

/** One set of products in an overview, as one `item_results` event streamed it. */
export interface IAgentOverviewSection {
  /** What the set is, such as "Casual Shirt". */
  title: string;
  /** The id of the search or browse response the products came from, for your own tracking. */
  searchResultId?: string;
  products: IProduct[];
}

/** Why an agent request failed. */
export interface IAgentError {
  /**
   * The HTTP status, or 0 when there was no response (a network failure, a timeout, or a
   * `cioJsClient` older than 2.96.0).
   */
  status: number;
  /**
   * The API's error code, such as `rate_limit_exceeded`; `timeout`; or `unsupported_client` for a
   * `cioJsClient` without the agent methods.
   */
  code?: string;
  message: string;
}

/**
 * Where an agent request is: `idle` before one is sent, `loading` until the stream opens,
 * `streaming` while it arrives, then `done` or `error`.
 */
export type AgentStatus = 'idle' | 'loading' | 'streaming' | 'done' | 'error';

/**
 * Where an overview request is: an `AgentStatus`, or `no-overview` when the agent gave neither text
 * nor products for the search.
 */
export type AgentOverviewStatus = AgentStatus | 'no-overview';

/**
 * How a component reaches Constructor, the same for every component: the Constructor client your
 * site uses, or your index key, plus the A/B test setup and tracking options.
 */
export interface IAgentClientProps {
  /** Constructor.io API key. Required if `cioJsClient` is not provided. */
  apiKey?: string;
  /**
   * Pre-configured Constructor.io JS client instance. Takes precedence over `apiKey`. Its index
   * key, shopper identity, segments and test cells are sent with every request.
   */
  cioJsClient?: ConstructorIOClient;
  /** A/B test setup: the shopper's test cells and arm. */
  abTest?: IAgentAbTest;
  /** Behavioral tracking options. */
  trackingConfigs?: IAgentTrackingConfigs;
}

/** A/B test setup for a component, as in the Product Insights Agent UI library. */
export interface IAgentAbTest {
  /**
   * Test cells to attach to the component's requests and tracking events, as
   * `{ [testName]: cellName }`. Each entry is sent as an `ef-<testName>` parameter. Constructor's
   * docs have the page set `window.cnstrc.testCell` to a bare cell name, so label it with your test
   * name: `{ constructorio: window.cnstrc.testCell }`.
   *
   * Ignored when you supply your own `cioJsClient`: that client owns its own options, so set
   * `testCells` there instead, as a `ConstructorIOClient` constructor option. Passing both logs a
   * warning.
   */
  testCells?: Record<string, string>;
  /**
   * Mark this shopper as the control group. The component makes no request. Agent Recommendations
   * renders an invisible, tracking-only placeholder, so both arms of the test record a view event;
   * Agent Overview and Query Refinement render nothing and send nothing.
   *
   * Required: stating the arm per shopper is the one thing only you can know, and leaving it out
   * would silently put every shopper in the test arm with no control group at all.
   */
  isControl: boolean;
}

/** Behavioral tracking options for a component. */
export interface IAgentTrackingConfigs {
  /**
   * Send the component's tracking events. Turn it off when something else on the page already
   * tracks it, so each view and click is recorded once. Only Agent Recommendations sends tracking
   * events so far. @default true
   */
  enabled?: boolean;
}

/**
 * One entry of a Constructor search response's `agentic_promises`: an agent call that search's
 * classifier found worth making for the query. Only the fields the components read are typed.
 */
export interface IAgenticPromise {
  /** The slot the promise fills. The AI Overview's is `search_ai_overview`. */
  pod?: { id?: string; display_name?: string } | null;
  mode?: string;
  method?: string;
  callback_url?: string;
  /** The request search prepared, with the search it was made for. */
  body?: {
    shopper_input?: string;
    page_context?: { search_term?: string; [key: string]: unknown } | null;
    [key: string]: unknown;
  } | null;
}

/**
 * A Constructor search response, as `cioJsClient.search.getSearchResults` returns it. The AI
 * Overview reads only its `agentic_promises`.
 */
export interface IAgentOverviewSearchResponse {
  response?: {
    agentic_promises?: IAgenticPromise[] | null;
    [key: string]: unknown;
  } | null;
  result_id?: string;
}

/** Props for the CioAgentOverview component. */
export interface IAgentOverviewProps extends IAgentClientProps {
  /**
   * The search on screen: its `search_term` and active filters, as Query Refinement takes it. With
   * `apiKey` or `cioJsClient`, the overview is requested for this search; a new search term or
   * filter starts a new one. A listing without a search term gets no overview.
   */
  pageContext?: IListingPageContext | null;
  /**
   * Required for an overview: the response of the search on screen. The overview is requested only
   * when its `agentic_promises` holds the AI Overview's promise (`pod.id` `search_ai_overview`) for
   * the search term in `pageContext`: search's classifier gives one only for intent-rich queries.
   * Until it arrives, or without that promise, nothing is requested or shown. Once an overview
   * starts, it stays for that `pageContext` even if the response goes away or loses the promise, as
   * when a sort or a second page reloads the same search.
   */
  searchResponse?: IAgentOverviewSearchResponse | null;
  /**
   * Recommended: the `result_id` of the search response, which joins the overview to its search in
   * analytics. Not sent yet: the JS client has no parameter for it, so pass it now and the join
   * starts once it does.
   */
  parentResultId?: string;
  /** Theme overrides for customizing visual appearance via CSS custom properties. */
  theme?: CioAgentTheme;
  /** Callback functions for handling user interactions. */
  callbacks?: IAgentOverviewCallbacks;
  /** Translation overrides for internationalizing UI strings. */
  translations?: Translations;
}

/** A product, as every component renders it and passes it to callbacks. */
export interface IProduct {
  itemName: string;
  imageUrl: string;
  price: number;
  url: string;
  /** The product's catalog id, when the response carries one. Sent with click tracking. */
  itemId?: string;
  /** The variation's catalog id, when the response carries one. Sent with click tracking. */
  variationId?: string;
  /** The id of the strategy that picked the product, when the response carries one. Sent with click tracking. */
  strategyId?: string;
  /** A short label shown on the card, such as the category a product was picked for. */
  label?: string;
}

/** Callback functions for handling user interactions within the Agent Recommendations component. */
export interface IAgentRecommendationsCallbacks {
  /** Called when a user clicks on a product card in the pod. */
  onProductClick?: (event: React.MouseEvent, product: IProduct) => void;
  /** Called when a user clicks a card's add-to-cart button. Cards show the button only when it is set. */
  onAddToCart?: (event: React.MouseEvent, product: IProduct) => void;
  /** Builds a URL for a product card link. If not provided, the product's default URL is used. */
  getProductUrl?: (product: IProduct) => string;
  /**
   * Formats a card's price, such as in the store's currency and locale. By default, US dollars:
   * `$79.00`.
   */
  formatPrice?: (product: IProduct) => string;
}

/** Props for the CioAgentRecommendations component. */
export interface IAgentRecommendationsProps extends IAgentClientProps {
  /**
   * The recommendations pod to show, such as `complementary_items`. Pods are configured per index
   * key by Constructor. Sent as `podId` on every tracking event.
   *
   * For now, `podId` does not choose the products: every pod shows the same products until the
   * component moves to the next version of the recommendations API. Set it to your pod now, so
   * tracking is attributed to it and nothing changes when the products start following it.
   */
  podId: string;
  /** The id of the product on the page. The pod recommends relative to it. */
  itemId: string;
  /** The selected variation of that product, such as a color or size. */
  variationId?: string;
  /** Theme overrides for customizing visual appearance via CSS custom properties. */
  theme?: CioAgentTheme;
  /** Callback functions for handling user interactions. */
  callbacks?: IAgentRecommendationsCallbacks;
  /** Translation overrides for internationalizing UI strings. */
  translations?: Translations;
}

export * from './queryRefinement';
