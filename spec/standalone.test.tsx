import { act } from '@testing-library/react';

import { aiOverviewPromise } from '@spec/factory';

import CioAgentOverview from '@src/standalone';

const promisesFor = (search: string) => [aiOverviewPromise(search)];

vi.mock('@src/app/query-refinement', () => ({
  default: (props: { pageContext?: { search_term?: string } }) => (
    <div
      data-testid="mock-query-refinement"
      data-search={props.pageContext?.search_term}
    />
  ),
}));

// Mock the underlying React component so we don't need stream infrastructure
vi.mock('@src/app/agent-overview', () => ({
  default: (props: Record<string, unknown>) => (
    <div
      data-testid="mock-agent-overview"
      data-promises={JSON.stringify(props.agenticPromises)}
    />
  ),
}));

describe('CioAgentOverview standalone', () => {
  let container: HTMLElement;

  beforeEach(() => {
    container = document.createElement('div');
    container.id = 'agent-root';
    document.body.appendChild(container);
  });

  afterEach(() => {
    act(() => {
      CioAgentOverview.destroy();
    });
    document.body.innerHTML = '';
  });

  it('has a VERSION property', () => {
    expect(CioAgentOverview.VERSION).toBeDefined();
    expect(typeof CioAgentOverview.VERSION).toBe('string');
  });

  describe('init', () => {
    it('renders into the selected container and returns the element', () => {
      let result: Element | undefined;
      act(() => {
        result = CioAgentOverview.init({
          selector: '#agent-root',
          agenticPromises: promisesFor('buy shoes'),
        });
      });

      expect(result).toBe(container);
      // eslint-disable-next-line testing-library/no-node-access
      expect(container.querySelector('[data-testid]')).toBeTruthy();
    });

    it('returns undefined when selector does not match any element', () => {
      const consoleSpy = vi
        .spyOn(console, 'error')
        .mockImplementation(() => {});

      const result = CioAgentOverview.init({
        selector: '#nonexistent',
        agenticPromises: promisesFor('buy shoes'),
      });

      expect(result).toBeUndefined();
      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining('#nonexistent')
      );

      consoleSpy.mockRestore();
    });

    it('unmounts previous instance when reinitializing same container', () => {
      act(() => {
        CioAgentOverview.init({
          selector: '#agent-root',
          agenticPromises: promisesFor('first intent'),
        });
      });

      let result: Element | undefined;
      act(() => {
        result = CioAgentOverview.init({
          selector: '#agent-root',
          agenticPromises: promisesFor('second intent'),
        });
      });

      expect(result).toBe(container);
    });

    it('handles includeCSS option without errors', () => {
      expect(() =>
        act(() => {
          CioAgentOverview.init({
            selector: '#agent-root',
            agenticPromises: promisesFor('buy shoes'),
            includeCSS: false,
          });
        })
      ).not.toThrow();
    });
  });

  describe('update', () => {
    it('updates an existing instance with new props', () => {
      act(() => {
        CioAgentOverview.init({
          selector: '#agent-root',
          agenticPromises: promisesFor('buy shoes'),
        });
      });

      expect(() =>
        act(() => {
          CioAgentOverview.update('#agent-root', {
            agenticPromises: promisesFor('buy pants'),
          });
        })
      ).not.toThrow();
    });

    it('logs warning when updating non-existent instance', () => {
      const consoleSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

      CioAgentOverview.update('#agent-root', {
        agenticPromises: promisesFor('buy pants'),
      });

      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining('#agent-root')
      );

      consoleSpy.mockRestore();
    });

    it('logs error when selector does not match any element', () => {
      const consoleSpy = vi
        .spyOn(console, 'error')
        .mockImplementation(() => {});

      CioAgentOverview.update('#nonexistent', {
        agenticPromises: promisesFor('buy pants'),
      });

      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining('#nonexistent')
      );

      consoleSpy.mockRestore();
    });
  });

  describe('destroy', () => {
    it('destroys a specific instance by selector', () => {
      act(() => {
        CioAgentOverview.init({
          selector: '#agent-root',
          agenticPromises: promisesFor('buy shoes'),
        });
      });

      act(() => {
        CioAgentOverview.destroy('#agent-root');
      });

      // Updating after destroy should warn (no instance)
      const consoleSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

      CioAgentOverview.update('#agent-root', {
        agenticPromises: promisesFor('buy pants'),
      });
      expect(consoleSpy).toHaveBeenCalled();

      consoleSpy.mockRestore();
    });

    it('destroys all instances when called without selector', () => {
      // Create a second container
      const container2 = document.createElement('div');
      container2.id = 'agent-root-2';
      document.body.appendChild(container2);

      act(() => {
        CioAgentOverview.init({
          selector: '#agent-root',
          agenticPromises: promisesFor('buy shoes'),
        });
      });

      act(() => {
        CioAgentOverview.init({
          selector: '#agent-root-2',
          agenticPromises: promisesFor('buy pants'),
        });
      });

      act(() => {
        CioAgentOverview.destroy();
      });

      const consoleSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

      CioAgentOverview.update('#agent-root', {
        agenticPromises: promisesFor('new'),
      });
      CioAgentOverview.update('#agent-root-2', {
        agenticPromises: promisesFor('new'),
      });
      expect(consoleSpy).toHaveBeenCalledTimes(2);

      consoleSpy.mockRestore();
    });

    it('does nothing when destroying non-existent selector', () => {
      expect(() =>
        act(() => {
          CioAgentOverview.destroy('#nonexistent');
        })
      ).not.toThrow();
    });
  });
});

describe('CioQueryRefinement standalone', () => {
  const standalone = (
    window as unknown as {
      CioQueryRefinement: {
        init: (options: Record<string, unknown>) => Element | undefined;
        update: (selector: string, props: Record<string, unknown>) => void;
        destroy: (selector?: string) => void;
        VERSION: string;
      };
    }
  ).CioQueryRefinement;

  let container: HTMLElement;

  beforeEach(() => {
    container = document.createElement('div');
    container.id = 'refine-root';
    document.body.appendChild(container);
  });

  afterEach(() => {
    act(() => standalone.destroy());
    document.body.innerHTML = '';
  });

  it('is on window, beside the CioAgentOverview default export', () => {
    expect(typeof standalone.init).toBe('function');
    expect(typeof CioAgentOverview.init).toBe('function');
    expect(standalone.VERSION).toBe(CioAgentOverview.VERSION);
  });

  it('mounts, updates and destroys an instance by selector', () => {
    act(() => {
      standalone.init({
        selector: '#refine-root',
        pageContext: { page_type: 'plp', search_term: 'sneakers' },
      });
    });
    const mock = () =>
      // eslint-disable-next-line testing-library/no-node-access
      container.querySelector('[data-testid="mock-query-refinement"]');
    expect(mock()?.getAttribute('data-search')).toBe('sneakers');

    act(() => {
      standalone.update('#refine-root', {
        pageContext: { page_type: 'plp', search_term: 'boots' },
      });
    });
    expect(mock()?.getAttribute('data-search')).toBe('boots');

    act(() => standalone.destroy('#refine-root'));
    expect(mock()).toBeNull();
  });
});
