import * as React from 'react';
import { render } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { App } from './App';

describe('react-compat: agent components', () => {
  it('renders every component without errors', () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { container } = render(<App />);
    expect(container.querySelector('.cio-agent-overview-root')).not.toBeNull();
    expect(
      container.querySelector('.cio-query-refinement-root')
    ).not.toBeNull();
    expect(
      container.querySelector('.cio-agent-recommendations-root')
    ).not.toBeNull();
    expect(consoleSpy).not.toHaveBeenCalled();
    consoleSpy.mockRestore();
  });
});
