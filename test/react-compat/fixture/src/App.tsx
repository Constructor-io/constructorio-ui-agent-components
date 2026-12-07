import * as React from 'react';
import {
  CioAgentOverview,
  CioAgentRecommendations,
  CioQueryRefinement,
} from '@constructor-io/constructorio-ui-agent-components';
import { DEMO_API_KEY, DEMO_ITEM_ID, DEMO_POD_ID } from '../../constants';

const pageContext = { page_type: 'plp' as const, search_term: 'shirts' };

export const App = () => (
  <>
    <CioAgentOverview apiKey={DEMO_API_KEY} pageContext={pageContext} />
    <CioQueryRefinement apiKey={DEMO_API_KEY} pageContext={pageContext} />
    <CioAgentRecommendations
      apiKey={DEMO_API_KEY}
      podId={DEMO_POD_ID}
      itemId={DEMO_ITEM_ID}
    />
  </>
);
