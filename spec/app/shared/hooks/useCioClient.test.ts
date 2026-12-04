import { renderHook } from '@testing-library/react';

import * as factories from '@spec/factory';

import useCioClient from '@src/app/shared/hooks/useCioClient';
import { createCioClient } from '@src/app/shared/services/cioClient';
import type { IAgentClientProps } from '@src/types';

vi.mock('@src/app/shared/services/cioClient', () => ({
  createCioClient: vi.fn(() => ({ created: true })),
}));

const mockedCreate = vi.mocked(createCioClient);

describe('useCioClient', () => {
  afterEach(() => {
    mockedCreate.mockClear();
    vi.restoreAllMocks();
  });

  it("should use the site's client as it is", () => {
    const cioJsClient = factories.hostClient();
    const { result } = renderHook(() =>
      useCioClient({ cioJsClient, apiKey: 'key_test' }, 'agent-overview')
    );
    expect(result.current).toBe(cioJsClient);
    expect(mockedCreate).not.toHaveBeenCalled();
  });

  it('should create a client for the key, tagged as the component', () => {
    const { result } = renderHook(() =>
      useCioClient(
        {
          apiKey: 'key_test',
          abTest: { isControl: false, testCells: { constructorio: 'cell_a' } },
        },
        'query-refinement'
      )
    );
    expect(result.current).toEqual({ created: true });
    expect(mockedCreate).toHaveBeenCalledWith({
      apiKey: 'key_test',
      testCells: { constructorio: 'cell_a' },
      component: 'query-refinement',
    });
  });

  it('should be null without a key or a client', () => {
    const { result } = renderHook(() => useCioClient({}, 'agent-overview'));
    expect(result.current).toBeNull();
    expect(mockedCreate).not.toHaveBeenCalled();
  });

  it('should not create a new client for equal inline test cells', () => {
    const props = (): IAgentClientProps => ({
      apiKey: 'key_test',
      abTest: { isControl: false, testCells: { constructorio: 'cell_a' } },
    });
    const { rerender } = renderHook((p) => useCioClient(p, 'agent-overview'), {
      initialProps: props(),
    });
    rerender(props());
    expect(mockedCreate).toHaveBeenCalledTimes(1);
  });

  it('should warn that test cells are ignored next to a supplied client', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    renderHook(() =>
      useCioClient(
        {
          cioJsClient: factories.hostClient(),
          abTest: { isControl: false, testCells: { constructorio: 'cell_a' } },
        },
        'agent-overview'
      )
    );
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('[CioAgentOverview] abTest.testCells is ignored')
    );
  });
});
