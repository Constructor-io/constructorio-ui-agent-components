// React 16 and 17 have no useSyncExternalStore: the hook must still create the client, after mounting.
import { renderHook } from '@testing-library/react';
import type * as ReactModule from 'react';

import useCioClient from '@src/app/shared/hooks/useCioClient';
import { createCioClient } from '@src/app/shared/services/cioClient';

vi.mock('react', async () => {
  const actual = await vi.importActual<typeof ReactModule>('react');
  return { ...actual, useSyncExternalStore: undefined };
});

vi.mock('@src/app/shared/services/cioClient', () => ({
  createCioClient: vi.fn(() => ({ created: true })),
}));

describe(`${useCioClient.name}: React without useSyncExternalStore`, () => {
  it('should create the client for the key once mounted', () => {
    const renders: unknown[] = [];
    const { result } = renderHook(() => {
      const client = useCioClient({ apiKey: 'key_test' }, 'agent-overview');
      renders.push(client);
      return client;
    });
    expect(renders[0]).toBeNull();
    expect(result.current).toEqual({ created: true });
    expect(createCioClient).toHaveBeenCalledTimes(1);
  });
});
