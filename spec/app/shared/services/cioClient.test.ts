import ConstructorIOClient from '@constructor-io/constructorio-client-javascript';

import { createCioClient } from '@src/app/shared/services/cioClient';
import { componentTag } from '@src/utils/libraryTag';

vi.mock('@constructor-io/constructorio-client-javascript', () => ({
  default: vi.fn(function (this: unknown) {
    return this as never;
  }),
}));

const MockedClient = vi.mocked(ConstructorIOClient);

describe('createCioClient', () => {
  afterEach(() => {
    MockedClient.mockClear();
  });

  it.each([
    'agent-overview',
    'query-refinement',
    'agent-recommendations',
  ] as const)('should create a client tagged as %s', (component) => {
    createCioClient({ apiKey: 'key_test', component });

    const [clientOptions] = MockedClient.mock.calls[0];
    expect(clientOptions.apiKey).toBe('key_test');
    expect(clientOptions.version).toBe(componentTag(component));
    expect(clientOptions.sendTrackingEvents).toBe(true);
    expect(clientOptions).not.toHaveProperty('testCells');
  });

  it('should set the test cells on the client', () => {
    createCioClient({
      apiKey: 'key_test',
      testCells: { constructorio: 'cell_a' },
      component: 'agent-recommendations',
    });

    const [clientOptions] = MockedClient.mock.calls[0];
    expect(clientOptions.testCells).toEqual({ constructorio: 'cell_a' });
  });
});
