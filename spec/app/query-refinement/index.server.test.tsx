// @vitest-environment node
// A server has no window, fetch is never called and nothing may throw.
import { renderToString } from 'react-dom/server';

import { sneakers } from '@spec/__tests__/queryRefinementEvents';

import CioQueryRefinement from '@src/app/query-refinement';

describe('CioQueryRefinement: server', () => {
  it('renders the root alone, as there is no client to refine with', () => {
    const view = renderToString(
      <CioQueryRefinement apiKey="k" pageContext={sneakers} />
    );
    expect(view).toContain('cio-query-refinement-root');
    expect(view).not.toContain('cio-query-refinement-answer');
    expect(view).not.toContain('cio-query-refinement-input');
  });
});
