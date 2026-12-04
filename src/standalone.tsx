import CioAgentOverviewComponent from './app/agent-overview';
import CioQueryRefinementComponent from './app/query-refinement';
import createStandalone, {
  type Standalone,
  type StandaloneInitOptions,
} from './app/standalone/createStandalone';
import type { IAgentOverviewProps, IQueryRefinementProps } from './types';

import './styles.css';

/**
 * Options for initializing the Agent Overview component.
 * @public
 */
export type CioAgentOverviewInitOptions =
  StandaloneInitOptions<IAgentOverviewProps>;

/**
 * Options for initializing the Query Refinement component.
 * @public
 */
export type CioQueryRefinementInitOptions =
  StandaloneInitOptions<IQueryRefinementProps>;

/**
 * Standalone Constructor.io Agent Overview.
 *
 * @example
 * ```js
 * CioAgentOverview.init({
 *   selector: '#agent',
 *   apiKey: 'YOUR_API_KEY',
 *   pageContext: { page_type: 'plp', search_term: searchTerm }
 * });
 * CioAgentOverview.update('#agent', { pageContext: { page_type: 'plp', search_term: nextSearchTerm } });
 * CioAgentOverview.destroy('#agent');
 * ```
 * @public
 */
const CioAgentOverview: Standalone<IAgentOverviewProps> = createStandalone(
  CioAgentOverviewComponent,
  'CioAgentOverview'
);

/**
 * Standalone Constructor.io Query Refinement, on `window.CioQueryRefinement`.
 *
 * @example
 * ```js
 * CioQueryRefinement.init({
 *   selector: '#refine',
 *   cioJsClient: constructorioClient,
 *   pageContext,
 *   callbacks: { onListingChange: (next) => runSearch(next) }
 * });
 * CioQueryRefinement.update('#refine', { pageContext: next });
 * ```
 * @public
 */
const CioQueryRefinement: Standalone<IQueryRefinementProps> = createStandalone(
  CioQueryRefinementComponent,
  'CioQueryRefinement'
);

// The bundle's UMD global is its default export, CioAgentOverview. A second named export would turn
// that global into a namespace object, so Query Refinement gets its own global here instead.
if (typeof window !== 'undefined') {
  (
    window as unknown as { CioQueryRefinement: typeof CioQueryRefinement }
  ).CioQueryRefinement = CioQueryRefinement;
}

export default CioAgentOverview;
