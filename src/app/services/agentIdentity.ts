import type { IAgentIdentityProps } from '../../types';
import version from '../../version';

const DEFAULT_SERVICE_URL = 'https://agent.cnstrc.com';

/** Who is asking: the key and the shopper identity sent with every request. */
export interface AgentIdentity {
  apiKey: string;
  clientId?: string;
  sessionId?: number;
  userId?: string;
  segments?: string[];
  testCells?: Record<string, string>;
  serviceUrl: string;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

const asString = (value: unknown) =>
  typeof value === 'string' && value !== '' ? value : undefined;

/**
 * The key and shopper identity, from the site's Constructor client (the options its agent module
 * reads, so refinements carry the same identity as the site's searches and events) or from explicit
 * props. Null without a key. A client is never created here: it would pull the whole client library
 * into the JavaScript bundle, and it can't run on a server.
 */
export function resolveIdentity(
  props: IAgentIdentityProps
): AgentIdentity | null {
  const client = props.cioJsClient;
  const options: Record<string, unknown> | null = isObject(client)
    ? isObject(client.agent) && isObject(client.agent.options)
      ? client.agent.options
      : isObject(client.options)
        ? client.options
        : null
    : null;

  const source = options ?? {
    apiKey: props.apiKey,
    clientId: props.clientId,
    sessionId: props.sessionId,
    userId: props.userId,
  };
  const apiKey = asString(source.apiKey);
  if (!apiKey) return null;

  const userId =
    typeof source.userId === 'number'
      ? String(source.userId)
      : asString(source.userId);
  return {
    apiKey,
    ...(asString(source.clientId) && { clientId: source.clientId as string }),
    ...(typeof source.sessionId === 'number' && {
      sessionId: source.sessionId,
    }),
    ...(userId && { userId }),
    ...(Array.isArray(source.segments) &&
      source.segments.length > 0 && { segments: source.segments as string[] }),
    ...(isObject(source.testCells) &&
      Object.keys(source.testCells).length > 0 && {
        testCells: source.testCells as Record<string, string>,
      }),
    serviceUrl: asString(source.agentServiceUrl) ?? DEFAULT_SERVICE_URL,
  };
}

/**
 * The query string every agent_insights request carries: the key, this library's client tag for
 * the component, and the shopper's identity, segments and test cells.
 */
export function identityParams(
  identity: AgentIdentity,
  component: string
): URLSearchParams {
  const params = new URLSearchParams({
    key: identity.apiKey,
    c: `cio-ui-agent-components-${component}-${version}`,
  });
  if (identity.clientId) params.set('i', identity.clientId);
  if (identity.sessionId !== undefined) {
    params.set('s', String(identity.sessionId));
  }
  if (identity.userId) params.set('ui', identity.userId);
  identity.segments?.forEach((segment) => params.append('us', segment));
  Object.entries(identity.testCells ?? {}).forEach(([cell, value]) =>
    params.set(`ef-${cell}`, value)
  );
  return params;
}

/** The URL of an agent_insights mode, on the identity's service. */
export function modeUrl(
  identity: AgentIdentity,
  mode: string,
  params: URLSearchParams
): string {
  return `${identity.serviceUrl.replace(/\/$/, '')}/v1/agent_insights/${mode}?${params}`;
}
