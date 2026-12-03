import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

import { ROOT_CLASSES, scopeSelector } from '../vite.scopeCss';

const SRC = path.resolve(__dirname, '../src');
const GLOBAL = [':root', 'html', 'body'];

function cssFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const file = path.join(dir, name);
    if (statSync(file).isDirectory()) return cssFiles(file);
    return file.endsWith('.css') ? [file] : [];
  });
}

function selectors(css: string): string[] {
  const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, '');
  return [...withoutComments.matchAll(/([^{}@;]+)\{/g)]
    .flatMap((match) => match[1].split(','))
    .map((selector) => selector.trim())
    .filter(Boolean);
}

const ANY_ROOT = new RegExp(
  ROOT_CLASSES.map((root) => root.replace('.', '\\.')).join('|'),
  'g'
);

function rootCount(selector: string): number {
  return selector.match(ANY_ROOT)?.length ?? 0;
}

/** A built selector either starts with one root and names no other, or is a shared rule under `:is(roots)`. */
function isScopedOnce(scoped: string): boolean {
  const shared = scoped.match(/^:is\([^)]*\) ([\s\S]*)$/);
  if (shared) return rootCount(shared[1]) === 0;
  return (
    ROOT_CLASSES.some((root) => scoped.startsWith(root)) &&
    rootCount(scoped) === 1
  );
}

// The library build scopes every selector with scopeSelector (vite.scopeCss.ts). Storybook doesn't,
// so a rule the build scopes wrongly still looks right there and matches nothing in the published
// stylesheet: each built selector must start under a root, and name only one.
describe('stylesheets', () => {
  it.each(cssFiles(SRC).map((file) => [path.relative(SRC, file), file]))(
    '%s is scoped under exactly one component root',
    (_, file) => {
      const offending = selectors(readFileSync(file, 'utf8'))
        .filter((selector) => !GLOBAL.includes(selector))
        .map(scopeSelector)
        .filter((scoped) => !isScopedOnce(scoped));
      expect(offending).toEqual([]);
    }
  );

  it('keeps a component root rule as written and scopes a shared rule under either root', () => {
    expect(
      scopeSelector('.cio-agent-recommendations-root .cio-product-card')
    ).toBe('.cio-agent-recommendations-root .cio-product-card');
    expect(scopeSelector('.cio-agent-overview-root')).toBe(
      '.cio-agent-overview-root'
    );
    expect(scopeSelector('.cio-skeleton')).toBe(
      ':is(.cio-agent-overview-root, .cio-agent-recommendations-root, .cio-query-refinement-root) .cio-skeleton'
    );
    expect(scopeSelector(':root')).toBe(':root');
  });
});
