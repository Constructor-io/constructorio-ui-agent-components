// @vitest-environment node
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

import { build, type Rollup } from 'vite';

import { ROOT_CLASSES, scopeSelector } from '../vite.scopeCss';

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'src');
const GLOBAL = [':root', 'html', 'body'];
const KEYFRAME_STEP = /^(from|to|\d+(\.\d+)?%)$/;

function cssFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const file = path.join(dir, name);
    if (statSync(file).isDirectory()) return cssFiles(file);
    return file.endsWith('.css') ? [file] : [];
  });
}

function selectors(css: string): string[] {
  const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, '');
  return (
    [...withoutComments.matchAll(/([^{};]+)\{/g)]
      // At-rule headers such as `@keyframes name` and `@media (…)` are not selectors.
      .filter((match) => !match[1].trim().startsWith('@'))
      // Split the selector list on top-level commas only, not those inside `:is(…)`.
      .flatMap((match) => match[1].split(/,(?![^(]*\))/))
      .map((selector) => selector.trim().replace(/\s+/g, ' '))
      .filter(Boolean)
  );
}

/** The stylesheet the library build publishes as `dist/styles.css`, built in memory. */
async function buildPublishedStylesheet(): Promise<string> {
  const output = (await build({
    configFile: path.join(ROOT, 'vite.lib.config.ts'),
    root: ROOT,
    logLevel: 'silent',
    build: { write: false },
  })) as Rollup.RollupOutput | Rollup.RollupOutput[];
  const files = (Array.isArray(output) ? output : [output]).flatMap(
    (result) => result.output
  );
  const stylesheet = files.find(
    (file): file is Rollup.OutputAsset =>
      file.type === 'asset' && file.fileName === 'styles.css'
  );
  return String(stylesheet?.source ?? '');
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
      ':is(.cio-agent-overview-root, .cio-agent-recommendations-root) .cio-skeleton'
    );
    expect(scopeSelector(':root')).toBe(':root');
  });
});

// Storybook, the unit tests and the axe run all load the source CSS, so only the built stylesheet
// shows what customers get. A build step that scopes, drops or reorders rules differently from
// scopeSelector shows up here and nowhere else.
describe('published stylesheet', () => {
  let built: string[];

  beforeAll(async () => {
    built = selectors(await buildPublishedStylesheet()).filter(
      (selector) => !GLOBAL.includes(selector) && !KEYFRAME_STEP.test(selector)
    );
  }, 120_000);

  it('scopes every rule under exactly one component root', () => {
    expect(built.length).toBeGreaterThan(0);
    expect(built.filter((selector) => !isScopedOnce(selector))).toEqual([]);
  });

  it.each(ROOT_CLASSES)('styles %s', (root) => {
    expect(built.some((selector) => selector.startsWith(root))).toBe(true);
  });

  it('contains every rule from the source CSS, scoped as scopeSelector scopes it', () => {
    const publishedSelectors = new Set(built);
    const missing = cssFiles(SRC)
      .flatMap((file) => selectors(readFileSync(file, 'utf8')))
      .filter(
        (selector) =>
          !GLOBAL.includes(selector) && !KEYFRAME_STEP.test(selector)
      )
      .map(scopeSelector)
      .filter((scoped) => !publishedSelectors.has(scoped));
    expect(missing).toEqual([]);
  });
});
