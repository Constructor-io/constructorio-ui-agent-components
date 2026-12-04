import type { IAgentError } from '@src/types';

import { AgentInsightsRequestError } from './agentInsightsClient';

/** A request that sends no event for this long has failed, as a timeout. */
export const IDLE_TIMEOUT_MS = 30_000;

/** The error for a request that timed out. */
export const TIMEOUT_ERROR: IAgentError = {
  status: 0,
  code: 'timeout',
  message: `No response from the agent in ${IDLE_TIMEOUT_MS / 1000} seconds`,
};

/** A failed request as the site's `onError` receives it. */
export function toAgentError(err: unknown): IAgentError {
  if (err instanceof AgentInsightsRequestError) {
    return {
      status: err.status,
      ...(err.code && { code: err.code }),
      message: err.message,
    };
  }
  return {
    status: 0,
    message: err instanceof Error ? err.message : String(err),
  };
}

export function isAbort(err: unknown): boolean {
  return err instanceof Error && err.name === 'AbortError';
}

/**
 * Aborts `controller` once the request has been quiet for IDLE_TIMEOUT_MS. Call `restart` whenever
 * something arrives, and `clear` once the request is over.
 */
export function idleTimer(controller: AbortController) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let timedOut = false;
  return {
    restart: () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, IDLE_TIMEOUT_MS);
    },
    clear: () => clearTimeout(timer),
    timedOut: () => timedOut,
  };
}

/**
 * Calls one of the site's callbacks. An exception in the site's code is logged, so it can't be
 * taken for a failed request.
 */
export function notify(component: string, callback: () => void): void {
  try {
    callback();
  } catch (err) {
    console.error(`${component}: a callback threw`, err);
  }
}
