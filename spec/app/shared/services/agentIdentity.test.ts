import { resolveIdentity } from '@src/app/shared/services/agentIdentity';

describe('resolveIdentity', () => {
  it("should read the client's agent options", () => {
    const cioJsClient = {
      agent: {
        options: {
          apiKey: 'k',
          clientId: 'c1',
          sessionId: 3,
          userId: 'u1',
          segments: ['seg'],
          testCells: { cell: 'a' },
          agentServiceUrl: 'https://agent.example.test',
        },
      },
    };
    expect(resolveIdentity(cioJsClient)).toEqual({
      apiKey: 'k',
      clientId: 'c1',
      sessionId: 3,
      userId: 'u1',
      segments: ['seg'],
      testCells: { cell: 'a' },
      serviceUrl: 'https://agent.example.test',
    });
  });

  it("should fall back to the client's own options and the default service URL", () => {
    expect(
      resolveIdentity({
        options: { apiKey: 'k', clientId: 'c1', sessionId: 3 },
      })
    ).toEqual({
      apiKey: 'k',
      clientId: 'c1',
      sessionId: 3,
      serviceUrl: 'https://agent.cnstrc.com',
    });
  });

  it.each([
    ['no client', null],
    ['a client without options', {}],
    ['a client without a key', { options: {} }],
    ['a client that is not an object', 'client'],
  ])('should give null for %s', (_, client) => {
    expect(resolveIdentity(client)).toBeNull();
  });
});
