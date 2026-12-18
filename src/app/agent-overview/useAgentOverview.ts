import type { IAgentOverviewProps } from '@src/types';

import useCioClient from '../shared/hooks/useCioClient';

import useAgentOverviewData, {
  type UseAgentOverviewReturn,
} from './useAgentOverviewData';
import usePromisedSearch from './usePromisedSearch';

export type { UseAgentOverviewReturn };

/**
 * Everything CioAgentOverview renders: the overview's state for the search the AI Overview's
 * promise names. Agent Overview sends no tracking events yet; they will be added here, beside the
 * data, as in Agent Recommendations.
 */
export default function useAgentOverview(
  props: IAgentOverviewProps
): UseAgentOverviewReturn {
  const client = useCioClient(props, 'agent-overview');
  return useAgentOverviewData(props, client, usePromisedSearch(props));
}
