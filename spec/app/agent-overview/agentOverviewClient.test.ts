import * as factories from '@spec/factory';

import { streamAgentOverview } from '@src/app/agent-overview/agentOverviewClient';
import { streamInsights } from '@src/app/shared/services/agentInsightsClient';

vi.mock('@src/app/shared/services/agentInsightsClient', () => ({
  streamInsights: vi.fn(),
}));

const mockedStreamInsights = vi.mocked(streamInsights);

describe('agentOverviewClient', () => {
  afterEach(() => {
    mockedStreamInsights.mockReset();
  });

  describe('streamAgentOverview', () => {
    it('should ask search mode for the search term, with the listing as the page context', () => {
      const client = factories.hostClient();
      const pageContext = {
        page_type: 'plp' as const,
        search_term: 'gift for dad',
        filters: { color: ['Black'] },
      };
      const signal = new AbortController().signal;
      const onActivity = vi.fn();

      streamAgentOverview(client, pageContext, signal, onActivity);

      expect(mockedStreamInsights).toHaveBeenCalledWith(
        client,
        'agent-overview',
        { mode: 'search', pageContext, shopperInput: 'gift for dad' },
        { signal, onActivity }
      );
    });
  });
});
