import {
  agentPrototype,
  getRecommendationsZeroStateInsights,
} from '../../../stories/agent-recommendations/sdkRecommendationsZeroState';

/**
 * Gives every JS client the stand-in for `agent.getRecommendationsZeroStateInsights`, as a spy, for
 * one test; `restore` takes it away again.
 */
export function withRecommendationsZeroState() {
  const prototype = agentPrototype();
  const method = vi.fn(getRecommendationsZeroStateInsights);
  prototype.getRecommendationsZeroStateInsights = method;
  return {
    method,
    restore: () => {
      delete prototype.getRecommendationsZeroStateInsights;
    },
  };
}
