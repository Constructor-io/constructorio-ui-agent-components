import * as entry from '@src/index';

describe('package entry', () => {
  it('should export only the components', () => {
    expect(Object.keys(entry).sort()).toEqual([
      'CioAgentOverview',
      'CioAgentRecommendations',
      'CioQueryRefinement',
    ]);
  });
});
