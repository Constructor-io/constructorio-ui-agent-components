import * as React from 'react';
import {
  CioAgentOverview,
  CioAgentRecommendations,
  CioQueryRefinement,
} from '@constructor-io/constructorio-ui-agent-components';
import { DEMO_API_KEY, DEMO_ITEM_ID, DEMO_POD_ID } from '../../constants';

const pageContext = { page_type: 'plp' as const, search_term: 'shirts' };
// A search response carrying the AI Overview's agentic promise for that search.
const searchResponse = {
  response: {
    agentic_promises: [
      {
        pod: { id: 'search_ai_overview' },
        body: { page_context: pageContext },
      },
    ],
  },
};

export const App = () => (
  <>
    <CioAgentOverview apiKey={DEMO_API_KEY} searchResponse={searchResponse} />
    <CioQueryRefinement apiKey={DEMO_API_KEY} pageContext={pageContext} />
    <CioAgentRecommendations
      apiKey={DEMO_API_KEY}
      podId={DEMO_POD_ID}
      itemId={DEMO_ITEM_ID}
    />
  </>
);
