// @vitest-environment node
// A server has no browser to read the shopper's ids from, so no client is created there.
import { renderHookServerSide } from '@spec/__tests__/utils.server';
import * as factories from '@spec/factory';

import useCioClient from '@src/app/shared/hooks/useCioClient';
import { createCioClient } from '@src/app/shared/services/cioClient';

vi.mock('@src/app/shared/services/cioClient', () => ({
  createCioClient: vi.fn(),
}));

describe(`${useCioClient.name}: server`, () => {
  it('should not create a client for the key on the server', () => {
    const { result } = renderHookServerSide(
      () => useCioClient({ apiKey: 'key_test' }, 'agent-overview'),
      { initialProps: {} }
    );
    expect(result).toBeNull();
    expect(createCioClient).not.toHaveBeenCalled();
  });

  it("should use the site's client on the server", () => {
    const cioJsClient = factories.hostClient();
    const { result } = renderHookServerSide(
      () => useCioClient({ cioJsClient }, 'agent-overview'),
      { initialProps: {} }
    );
    expect(result).toBe(cioJsClient);
  });
});
