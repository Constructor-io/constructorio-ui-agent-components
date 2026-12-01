import React from 'react';

import ReactDOM from 'react-dom/client';

import version from '../../version';

/** The id of the stylesheet the JavaScript bundle injects, shared by every component. */
const STYLE_ID = 'cio-agent-overview-styles';

/** Options for mounting a component from the JavaScript bundle. */
export type StandaloneInitOptions<P> = P & {
  /** CSS selector for the container element */
  selector: string;
  /** Whether to include default CSS styles (default: true) */
  includeCSS?: boolean;
};

/** A component as the JavaScript bundle exposes it, for pages without React. */
export interface Standalone<P> {
  /** Library version. */
  VERSION: string;
  /** Mounts the component into the element `selector` matches. Returns it, or undefined if it failed. */
  init(options: StandaloneInitOptions<P>): Element | undefined;
  /** Merges new props into a mounted instance and renders it again. */
  update(selector: string, newProps: Partial<P>): void;
  /** Unmounts one instance, or every instance of this component when `selector` is omitted. */
  destroy(selector?: string): void;
}

function handleStylesheet(includeCSS: boolean): void {
  const stylesheet = document.getElementById(
    STYLE_ID
  ) as HTMLStyleElement | null;
  if (stylesheet) {
    stylesheet.disabled = !includeCSS;
  }
}

/**
 * Wraps a React component for the JavaScript bundle: `init`, `update` and `destroy` by CSS
 * selector, each instance in its own React root. `name` prefixes the console messages.
 */
export default function createStandalone<P extends object>(
  Component: React.ComponentType<P>,
  name: string
): Standalone<P> {
  const instances = new Map<
    Element,
    { root: ReactDOM.Root; currentProps: P }
  >();

  return {
    VERSION: version || '0.0.0',

    init({ selector, includeCSS = true, ...rest }) {
      const componentProps = rest as unknown as P;
      if (typeof document === 'undefined') {
        console.error(`${name}.init() requires a browser environment`);
        return undefined;
      }

      const container = document.querySelector<HTMLElement>(selector);
      if (!container) {
        console.error(
          `${name}.init(): Element not found for selector "${selector}"`
        );
        return undefined;
      }

      handleStylesheet(includeCSS);

      const existingInstance = instances.get(container);
      if (existingInstance) {
        existingInstance.root.unmount();
        instances.delete(container);
      }

      try {
        const root = ReactDOM.createRoot(container);
        instances.set(container, { root, currentProps: componentProps });
        root.render(
          <React.StrictMode>
            <Component {...componentProps} />
          </React.StrictMode>
        );
        return container;
      } catch (error) {
        console.error(`${name}.init(): Failed to render`, error);
        return undefined;
      }
    },

    update(selector, newProps) {
      if (typeof document === 'undefined') return;

      const container = document.querySelector<HTMLElement>(selector);
      if (!container) {
        console.error(
          `${name}.update(): Element not found for selector "${selector}"`
        );
        return;
      }

      const instance = instances.get(container);
      if (!instance) {
        console.warn(
          `${name}.update(): No instance found for selector "${selector}"`
        );
        return;
      }

      const mergedProps = { ...instance.currentProps, ...newProps };
      instance.currentProps = mergedProps;
      instance.root.render(
        <React.StrictMode>
          <Component {...mergedProps} />
        </React.StrictMode>
      );
    },

    destroy(selector) {
      if (typeof document === 'undefined') return;

      if (selector) {
        const container = document.querySelector<HTMLElement>(selector);
        const instance = container && instances.get(container);
        if (container && instance) {
          instance.root.unmount();
          instances.delete(container);
        }
      } else {
        instances.forEach((instance) => instance.root.unmount());
        instances.clear();
      }
    },
  };
}
