import { aiOverviewPromise } from '@spec/factory';

import {
  AI_OVERVIEW_POD_ID,
  buildOverviewRequest,
  findAiOverviewPromise,
  streamAgentOverview,
} from '@src/app/agent-overview/agentOverviewClient';
import { streamAgentInsights } from '@src/app/shared/services/agentInsightsClient';

vi.mock('@src/app/shared/services/agentInsightsClient', () => ({
  streamAgentInsights: vi.fn(),
}));

const mockedStream = vi.mocked(streamAgentInsights);

describe('agentOverviewClient', () => {
  afterEach(() => {
    mockedStream.mockReset();
  });

  describe('findAiOverviewPromise', () => {
    it('should find the promise by its pod id, not its position', () => {
      const overview = aiOverviewPromise();
      const other = {
        ...aiOverviewPromise(),
        pod: { id: 'search_something_else' },
      };
      expect(findAiOverviewPromise([other, overview])).toBe(overview);
      expect(AI_OVERVIEW_POD_ID).toBe('search_ai_overview');
    });

    it.each([
      ['no array', undefined],
      ['null', null],
      ['an empty array', []],
      ['another pod only', [{ pod: { id: 'other' }, callback_url: 'u' }]],
      [
        'a promise without a callback_url',
        [{ pod: { id: AI_OVERVIEW_POD_ID } }],
      ],
      ['entries that are not objects', [null, 'x', 1]],
    ])('should return null for %s', (_, promises) => {
      expect(findAiOverviewPromise(promises)).toBeNull();
    });
  });

  describe('streamAgentOverview', () => {
    it('should send the promise as it is', () => {
      const promise = aiOverviewPromise();
      const signal = new AbortController().signal;
      streamAgentOverview(promise, signal);
      expect(mockedStream).toHaveBeenCalledWith(promise, { signal });
    });
  });

  describe('buildOverviewRequest', () => {
    const identity = {
      apiKey: 'k',
      clientId: 'c1',
      sessionId: 1,
      userId: 'u1',
      testCells: { cell: 'a' },
      serviceUrl: 'https://agent.cnstrc.com/',
    };

    it('should build the request search writes into its promise', () => {
      const pageContext = {
        page_type: 'plp' as const,
        search_term: ' I want to buy casual style ',
        filters: { color: ['Black'] },
      };
      const request = buildOverviewRequest({
        identity,
        pageContext,
        parentResultId: 'p1',
      })!;

      const url = new URL(request.callback_url);
      expect(`${url.origin}${url.pathname}`).toBe(
        'https://agent.cnstrc.com/v1/agent_insights/search'
      );
      expect(Object.fromEntries(url.searchParams)).toEqual({
        key: 'k',
        c: 'cio-ui-agent-components-agent-overview-0.0.0',
        i: 'c1',
        s: '1',
        ui: 'u1',
        'ef-cell': 'a',
        parent_result_id: 'p1',
      });
      expect(request.method).toBe('POST');
      expect(request.body).toEqual({
        shopper_input: 'I want to buy casual style',
        page_context: pageContext,
      });
    });

    it.each([
      ['no search term', { page_type: 'plp' as const }],
      ['a blank search term', { page_type: 'plp' as const, search_term: ' ' }],
      [
        'a browse page',
        {
          page_type: 'plp' as const,
          browse_filter: { name: 'group_id' as const, value: 'shoes' },
        },
      ],
    ])('should give null for %s', (_, pageContext) => {
      expect(buildOverviewRequest({ identity, pageContext })).toBeNull();
    });
  });
});
