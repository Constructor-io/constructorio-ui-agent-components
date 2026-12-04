import type { IQueryRefinementProps } from '@src/types';

import useCioClient from '../shared/hooks/useCioClient';

import useQueryRefinementData, {
  type UseQueryRefinementReturn,
} from './useQueryRefinementData';

export type { UseQueryRefinementReturn };

/**
 * Everything CioQueryRefinement renders: the refinement's state for the listing on screen, and the
 * actions for the shopper's words and chip taps. Query Refinement sends no tracking events yet;
 * they will be added here, beside the data, as in Agent Recommendations.
 */
export default function useQueryRefinement(
  props: IQueryRefinementProps
): UseQueryRefinementReturn {
  const client = useCioClient(props, 'query-refinement');
  return useQueryRefinementData(props, client);
}
