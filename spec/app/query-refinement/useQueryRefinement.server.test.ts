// @vitest-environment node
// A server has no window, so the hook uses useEffect there, as in production.
import { sneakers } from '@spec/__tests__/queryRefinementEvents';
import { renderHookServerSide } from '@spec/__tests__/utils.server';
import * as factories from '@spec/factory';

import { streamQueryRefinement } from '@src/app/query-refinement/queryRefinementClient';
import useQueryRefinement from '@src/app/query-refinement/useQueryRefinement';

vi.mock(
  '@src/app/query-refinement/queryRefinementClient',
  async (importOriginal) => ({
    ...(await importOriginal<object>()),
    streamQueryRefinement: vi.fn(),
  })
);

describe(`${useQueryRefinement.name}: server`, () => {
  const props = { cioJsClient: factories.hostClient(), pageContext: sneakers };

  it('should render the loading state without requesting on the server', () => {
    const { result } = renderHookServerSide(() => useQueryRefinement(props), {
      initialProps: props,
    });
    expect(result).toMatchObject({
      status: 'loading',
      message: '',
      listing: null,
      chips: null,
      results: [],
      threadId: null,
      error: null,
    });
    expect(streamQueryRefinement).not.toHaveBeenCalled();
  });
});
