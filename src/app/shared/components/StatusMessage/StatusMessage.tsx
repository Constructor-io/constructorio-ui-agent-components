import type { CSSProperties } from 'react';

import type { AgentStatus, Translations } from '@src/types';
import { translateLabel } from '@src/utils/translate';

/** Inline, so text for assistive technology stays hidden without the optional stylesheet. */
export const visuallyHidden: CSSProperties = {
  position: 'absolute',
  width: '1px',
  height: '1px',
  margin: '-1px',
  padding: 0,
  overflow: 'hidden',
  clip: 'rect(0, 0, 0, 0)',
  whiteSpace: 'nowrap',
  border: 0,
};

interface StatusMessageProps {
  /** The component whose `<component>.status.loading` and `.status.done` strings are announced. */
  component:
    'CioAgentOverview' | 'CioAgentRecommendations' | 'CioQueryRefinement';
  status: AgentStatus | 'no-overview';
  className: string;
  translations?: Translations;
}

/**
 * Announces loading and done to screen readers. It sits outside the busy answer, since aria-busy
 * silences announcements from its own region.
 */
export default function StatusMessage({
  component,
  status,
  className,
  translations,
}: StatusMessageProps) {
  let message = '';
  if (status === 'loading' || status === 'streaming') {
    message = translateLabel(`${component}.status.loading`, translations);
  } else if (status === 'done') {
    message = translateLabel(`${component}.status.done`, translations);
  }
  return (
    <div role="status" className={className} style={visuallyHidden}>
      {message}
    </div>
  );
}
