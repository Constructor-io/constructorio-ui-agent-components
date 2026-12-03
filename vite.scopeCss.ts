import prefixer from 'postcss-prefix-selector';

/** Each component's root element. Every rule in the library's own CSS is scoped under one of them. */
export const ROOT_CLASSES = [
  '.cio-agent-overview-root',
  '.cio-agent-recommendations-root',
  '.cio-query-refinement-root',
];

const GLOBAL_SELECTORS = [':root', 'html', 'body'];
const ANY_ROOT = `:is(${ROOT_CLASSES.join(', ')})`;
const STARTS_WITH_ROOT = new RegExp(
  `^(${ROOT_CLASSES.map((root) => root.replace('.', '\\.')).join('|')})(?![\\w-])`
);

/**
 * Scopes one selector of the library's own CSS, so it never reaches the host page outside a
 * component. A selector that already names a component's root stays as written; any other, such
 * as a shared carousel or skeleton rule, applies under either root.
 */
export function scopeSelector(selector: string): string {
  if (GLOBAL_SELECTORS.includes(selector) || STARTS_WITH_ROOT.test(selector)) {
    return selector;
  }
  return `${ANY_ROOT} ${selector}`;
}

/** The PostCSS plugin for the library build. CSS from dependencies is left as published. */
export default function scopeCss() {
  return prefixer({
    prefix: ANY_ROOT,
    transform(_, selector, _prefixed, filePath) {
      return filePath.includes('node_modules')
        ? selector
        : scopeSelector(selector);
    },
  });
}
