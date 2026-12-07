// @vitest-environment node
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(__dirname, '..');
const OWN_CLASS = /cio-(?:agent|query-refinement)-[a-z0-9-]*[a-z0-9]/g;
// A guide lists a class as a selector, `.cio-…`; a bare `cio-…-` in its prose is a prefix.
const LISTED_CLASS = new RegExp(`\\.(${OWN_CLASS.source})`, 'g');
const COMPONENTS = [
  'agent-overview',
  'agent-recommendations',
  'query-refinement',
];

function tsxFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const file = path.join(dir, name);
    if (statSync(file).isDirectory()) return tsxFiles(file);
    return file.endsWith('.tsx') ? [file] : [];
  });
}

const rendered = new Set(
  tsxFiles(path.join(ROOT, 'src')).flatMap((file) =>
    [...readFileSync(file, 'utf8').matchAll(OWN_CLASS)].map((match) => match[0])
  )
);

// The classes a Customization guide lists are public API (see stories/Introduction.mdx): renaming
// or removing one breaks customers' CSS, so it waits for a major release.
describe.each(COMPONENTS)(
  "classes %s's Customization guide lists",
  (component) => {
    const guide = path.join(
      ROOT,
      'stories',
      component,
      'guides/Customization.mdx'
    );
    const listed = [
      ...new Set(
        [...readFileSync(guide, 'utf8').matchAll(LISTED_CLASS)].map((m) => m[1])
      ),
    ];

    it('should list some classes', () => {
      expect(listed.length).toBeGreaterThan(0);
    });

    it('should still be rendered by a component', () => {
      expect(listed.filter((name) => !rendered.has(name))).toEqual([]);
    });
  }
);
