// @vitest-environment node
// A server has no window, fetch is never called and nothing may throw.
import { renderToString } from 'react-dom/server';

import { sneakers } from '@spec/__tests__/queryRefinementEvents';

import CioQueryRefinement from '@src/app/query-refinement';

describe('CioQueryRefinement: server', () => {
  it('renders the root and the refine box', () => {
    const view = renderToString(
      <CioQueryRefinement
        apiKey="k"
        clientId="c1"
        sessionId={1}
        pageContext={sneakers}
      />
    );
    expect(view).toContain('cio-query-refinement-root');
    expect(view).toContain('cio-query-refinement-input');
  });
});
