import SparkleSVG from '../icons/SparkleSVG';

import './AgentLabel.css';

interface IAgentLabelProps {
  /** The label's text. Blank renders nothing, so a site can hide the label through `translations`. */
  text: string;
  /** The component's own class for the label, which its Customization guide lists. */
  className: string;
}

/** The label that marks a component's content as AI-made: a sparkle and a short name, the same in every component. */
export default function AgentLabel({ text, className }: IAgentLabelProps) {
  if (!text.trim()) return null;
  return (
    <p className={`cio-agent-label ${className}`}>
      <SparkleSVG />
      {text}
    </p>
  );
}
