// @vitest-environment node
// A server has no window, so the hook uses useEffect there, as in production.
import { renderHookServerSide } from '@spec/__tests__/utils.server';
import * as factories from '@spec/factory';

import { streamAgentOverview } from '@src/app/agent-overview/agentOverviewClient';
import useAgentOverview from '@src/app/agent-overview/useAgentOverview';

vi.mock(
  '@src/app/agent-overview/agentOverviewClient',
  async (importOriginal) => ({
    ...(await importOriginal<object>()),
    streamAgentOverview: vi.fn(),
  })
);

describe(`${useAgentOverview.name}: server`, () => {
  const props = factories.agentOverviewProps.build();

  it('should render the loading state without requesting on the server', () => {
    const { result } = renderHookServerSide(() => useAgentOverview(props), {
      initialProps: props,
    });
    expect(result).toEqual({
      status: 'loading',
      message: '',
      sections: [],
      resultId: null,
      threadId: null,
      error: null,
      displayName: 'AI Overview',
    });
    expect(streamAgentOverview).not.toHaveBeenCalled();
  });
});
