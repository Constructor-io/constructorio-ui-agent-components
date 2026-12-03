import { useState } from 'react';

import { useQueryRefinement } from '@src/index';
import type { IQueryRefinementProps } from '@src/types';

/** Your own markup on the hook: a refine box, the summary and the chips. */
export default function HeadlessTemplate(props: IQueryRefinementProps) {
  const { status, message, chips, refine, selectChip } =
    useQueryRefinement(props);
  const [text, setText] = useState('');

  return (
    <div>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          refine(text);
        }}
      >
        <input
          aria-label="Narrow these sneakers"
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
        <button type="submit">Go</button>
      </form>
      <p role="status">{status === 'streaming' ? 'Thinking…' : ''}</p>
      {message && <p>{message}</p>}
      {chips && (
        <div role="group" aria-label={chips.question}>
          {chips.choices.map((choice) => (
            <button
              key={choice.label}
              type="button"
              onClick={() => selectChip(choice)}
            >
              {choice.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
