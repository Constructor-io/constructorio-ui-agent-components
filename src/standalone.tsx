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
 *   pageContext: { page_type: 'plp', search_term: searchTerm },
 *   searchResponse,
 * });
 * CioAgentOverview.update('#agent', {
 *   pageContext: { page_type: 'plp', search_term: nextSearchTerm },
 *   searchResponse: nextSearchResponse,
 * });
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

// The UMD wrapper sets its global (the default export) only on a page without a module system: a
// bundler gets `module.exports` instead. A second named export would also turn that global into a
// namespace object. So both globals are set here, which works however the bundle is loaded.
if (typeof window !== 'undefined') {
  Object.assign(window, { CioAgentOverview, CioQueryRefinement });
}

export default CioAgentOverview;
