// cspell:ignore gizeh footbed
import {
  chipsFor,
  initialSelection,
  type Pod,
  readPod,
  shownFor,
  tileKey,
  toggleSelection,
} from '@src/app/agent-recommendations/podModule';

import {
  classicBody,
  exampleBody,
  POD_RESULT_ID,
  products,
  tile,
} from './zeroStateBody';

const { madrid, arizona, boston, gizeh } = products;

function podOf(body: unknown): Pod {
  const pod = readPod(body);
  if (!pod) throw new Error('expected a pod');
  return pod;
}

/** The example body's item_sets event, to change for a test. */
const itemSetsOf = (body: ReturnType<typeof exampleBody>) =>
  body.item_set_lists[0] as Record<string, unknown> & {
    item_sets: Array<Record<string, unknown>>;
  };

const ids = (pod: Pod) => pod.itemSets.map((each) => each.id);
const names = (list: Array<{ itemName: string }>) =>
  list.map((each) => each.itemName);

describe('readPod', () => {
  it('should read RFC Example 1 as a pod with its heading, item sets and note', () => {
    const pod = podOf(exampleBody());

    expect(pod.resultId).toBe(POD_RESULT_ID);
    expect(pod.moduleType).toBe('item_sets');
    expect(pod.title).toBe('Other ways to go');
    expect(pod.description).toBe('Same easy slip-on, different strengths.');
    expect(pod.products).toEqual([madrid, arizona, boston]);
    expect(pod.selection).toBe('single');
    expect(pod.defaultItemSetId).toBeNull();
    expect(pod.itemSets).toEqual([
      {
        id: 'dressier',
        label: 'Dressier',
        description: 'Polished buckles for a night out.',
        products: [madrid, gizeh],
      },
      {
        id: 'for_water',
        label: 'For water',
        description: 'Rinse off and go.',
        products: [arizona, boston],
      },
    ]);
    expect(pod.notes.get(tileKey('arizona-eva', 'arizona-eva-black'))).toBe(
      'Waterproof EVA, same footbed.'
    );
  });

  it('should take the first item_results element of type recommendations as the pod', () => {
    const body = exampleBody();
    const other = structuredClone(body.item_results[0]);
    (other.response as Record<string, unknown>).result_id = 'other-pod';
    body.item_results = [
      { request: { type: 'search' }, response: { result_id: 'search-1' } },
      body.item_results[0],
      other,
    ];

    expect(podOf(body).resultId).toBe(POD_RESULT_ID);
  });

  it.each([
    ['a body that is not an object', 'nope'],
    ['a body without item_results', {}],
    [
      'a body with no recommendations element',
      { item_results: [{ request: { type: 'search' }, response: {} }] },
    ],
  ])('should give null for %s', (_, body) => {
    expect(readPod(body)).toBeNull();
  });

  it('should give a pod with no products when the pod has no results', () => {
    const body = exampleBody();
    (body.item_results[0].response as Record<string, unknown>).results = [];

    expect(podOf(body).products).toEqual([]);
  });

  describe('classic pods', () => {
    it.each([
      ['no module_type', classicBody()],
      [
        'a module_type it does not render',
        (() => {
          const body = exampleBody();
          (
            body.item_results[0].response as Record<string, unknown>
          ).module_type = 'carousel_sections';
          return body;
        })(),
      ],
    ])(
      'should drop the module events for a pod with %s, and show its results under its own title',
      (_, body) => {
        const pod = podOf(body);

        expect(pod.moduleType).toBeNull();
        expect(pod.title).toBe('You might also consider');
        expect(pod.description).toBe('');
        expect(pod.products).toEqual([madrid, arizona, boston]);
        expect(pod.itemSets).toEqual([]);
        expect(pod.notes.size).toBe(0);
        expect(pod.resultId).toBe(POD_RESULT_ID);
      }
    );
  });

  it('should ignore module events that point to another result', () => {
    const body = exampleBody();
    body.headings[0].target_result_id = 'other';
    body.item_set_lists[0].target_result_id = 'other';
    body.item_note_lists[0].target_result_id = 'other';

    const pod = podOf(body);

    expect(pod.moduleType).toBe('item_sets');
    expect(pod.title).toBe('You might also consider');
    expect(pod.description).toBe('');
    expect(pod.itemSets).toEqual([]);
    expect(pod.notes.size).toBe(0);
  });

  describe('headings', () => {
    it("should replace the pod's title with the heading's, with its description under it", () => {
      const pod = podOf(exampleBody());

      expect(pod.title).toBe('Other ways to go');
      expect(pod.description).toBe('Same easy slip-on, different strengths.');
    });

    it('should keep the first value of each field over repeated headings', () => {
      const body = exampleBody();
      body.headings = [
        { target_result_id: POD_RESULT_ID, title: 'First title' },
        {
          target_result_id: POD_RESULT_ID,
          title: 'Second title',
          description: 'Second description',
        },
        {
          target_result_id: POD_RESULT_ID,
          description: 'Third description',
        },
      ];

      const pod = podOf(body);

      expect(pod.title).toBe('First title');
      expect(pod.description).toBe('Second description');
    });

    it('should drop only a heading with a mistyped field', () => {
      const body = exampleBody();
      body.headings = [
        {
          target_result_id: POD_RESULT_ID,
          title: 42,
          description: 'Dropped with its title',
        },
        ...body.headings,
      ];

      const pod = podOf(body);

      expect(pod.title).toBe('Other ways to go');
      expect(pod.description).toBe('Same easy slip-on, different strengths.');
    });

    it("should keep the pod's title when no heading is sent", () => {
      const body = exampleBody();
      body.headings = [];

      const pod = podOf(body);

      expect(pod.title).toBe('You might also consider');
      expect(pod.description).toBe('');
    });

    it('should leave the title empty when neither a heading nor a pod title is sent', () => {
      const body = exampleBody();
      body.headings = [];
      delete body.item_results[0].title;

      expect(podOf(body).title).toBe('');
    });
  });

  describe('item sets', () => {
    it('should resolve items by item id and variation id, skipping the ones that do not resolve', () => {
      const body = exampleBody();
      itemSetsOf(body).item_sets[1].items = [
        // The tile is a variation: the item alone does not match it.
        { item_id: 'arizona-eva' },
        { item_id: 'arizona-eva', variation_id: 'arizona-eva-black' },
        { item_id: 'not-in-the-response' },
        { item_id: 'boston', variation_id: null },
      ];

      expect(podOf(body).itemSets[1].products).toEqual([arizona, boston]);
    });

    it("should resolve module-only items against its event's own results", () => {
      const pod = podOf(exampleBody());

      expect(pod.itemSets[0].products).toEqual([madrid, gizeh]);
      expect(pod.itemSets[0].products[1].strategyId).toBe('module_generated');
      // A module-only tile shows only in its set, never with the pod's results.
      expect(pod.products).not.toContainEqual(gizeh);
    });

    it.each([
      [
        'no item that resolves',
        { id: 'x', label: 'X', items: [{ item_id: 'nope' }] },
      ],
      ['no id', { label: 'X', items: [{ item_id: 'boston' }] }],
      ['no label', { id: 'x', items: [{ item_id: 'boston' }] }],
      ['no items', { id: 'x', label: 'X' }],
    ])('should drop a set with %s', (_, itemSet) => {
      const body = exampleBody();
      itemSetsOf(body).item_sets.push(itemSet);

      expect(ids(podOf(body))).toEqual(['dressier', 'for_water']);
    });

    it('should only add sets with new ids from a later event, ignoring its selection and default', () => {
      const body = exampleBody();
      body.item_set_lists.push({
        target_result_id: POD_RESULT_ID,
        selection: 'multiple',
        default_item_set_id: 'casual',
        item_sets: [
          {
            id: 'dressier',
            label: 'Dressier again',
            items: [{ item_id: 'boston' }],
          },
          {
            id: 'casual',
            label: 'Casual',
            items: [{ item_id: 'boston' }, { item_id: 'kyoto' }],
          },
        ],
        results: [tile('kyoto', 'Kyoto', { strategy: 'module_generated' })],
      });

      const pod = podOf(body);

      expect(ids(pod)).toEqual(['dressier', 'for_water', 'casual']);
      expect(pod.itemSets[0].label).toBe('Dressier');
      expect(names(pod.itemSets[2].products)).toEqual([
        'Boston Suede',
        'Kyoto',
      ]);
      expect(pod.selection).toBe('single');
      expect(pod.defaultItemSetId).toBeNull();
    });

    it('should read an unknown selection as single', () => {
      const body = exampleBody();
      itemSetsOf(body).selection = 'pick_two';

      expect(podOf(body).selection).toBe('single');
    });

    it('should drop a default that names a set it dropped', () => {
      const body = exampleBody();
      itemSetsOf(body).default_item_set_id = 'gone';

      expect(podOf(body).defaultItemSetId).toBeNull();
    });
  });

  describe('item notes', () => {
    it('should keep the first note on a tile', () => {
      const body = exampleBody();
      body.item_note_lists.push({
        target_result_id: POD_RESULT_ID,
        item_notes: [
          {
            item_id: 'arizona-eva',
            variation_id: 'arizona-eva-black',
            text: 'A later note',
          },
          { item_id: 'boston', text: 'Suede upper.' },
        ],
      });

      const pod = podOf(body);

      expect(pod.notes.get(tileKey('arizona-eva', 'arizona-eva-black'))).toBe(
        'Waterproof EVA, same footbed.'
      );
      expect(pod.notes.get(tileKey('boston'))).toBe('Suede upper.');
    });

    it("should show a notes-only module's results with their notes", () => {
      const body = exampleBody();
      body.headings = [];
      body.item_set_lists = [];

      const pod = podOf(body);

      expect(pod.itemSets).toEqual([]);
      expect(shownFor(pod, initialSelection(pod)).products).toEqual([
        madrid,
        arizona,
        boston,
      ]);
      expect(pod.notes.get(tileKey(arizona.itemId, arizona.variationId))).toBe(
        'Waterproof EVA, same footbed.'
      );
    });
  });
});

describe('chipsFor', () => {
  const podWith = (change: (event: ReturnType<typeof itemSetsOf>) => void) => {
    const body = exampleBody();
    change(itemSetsOf(body));
    return podOf(body);
  };

  it('should show no chips under single_required with one set, since it is always selected', () => {
    const pod = podWith((event) => {
      event.selection = 'single_required';
      event.item_sets = [event.item_sets[1]];
    });

    expect(chipsFor(pod)).toEqual([]);
  });

  it.each([
    ['single_required with two sets', 'single_required', 2],
    ['single with one set', 'single', 1],
    ['multiple with one set', 'multiple', 1],
    ['single with two sets', 'single', 2],
  ])('should show every set as a chip under %s', (_, selection, count) => {
    const pod = podWith((event) => {
      event.selection = selection;
      event.item_sets = event.item_sets.slice(0, count);
    });

    expect(chipsFor(pod)).toEqual(pod.itemSets);
    expect(chipsFor(pod)).toHaveLength(count);
  });

  it('should show no chips for a pod without item sets', () => {
    expect(chipsFor(podOf(classicBody()))).toEqual([]);
  });
});

describe('tileKey', () => {
  it('should match an absent and a null variation, and tell variations apart', () => {
    expect(tileKey('boston')).toBe(tileKey('boston', null));
    expect(tileKey('boston', '')).toBe(tileKey('boston'));
    expect(tileKey('boston', 'v1')).not.toBe(tileKey('boston'));
  });
});

describe('item set selection', () => {
  const podWith = (fields: Record<string, unknown>) => {
    const body = exampleBody();
    Object.assign(itemSetsOf(body), fields);
    return podOf(body);
  };

  it("should show the pod's results and the heading's description while no set is selected", () => {
    const pod = podOf(exampleBody());

    expect(initialSelection(pod)).toEqual([]);
    expect(shownFor(pod, [])).toEqual({
      description: 'Same easy slip-on, different strengths.',
      products: [madrid, arizona, boston],
    });
  });

  it("should show a selected set's tiles, its description in place of the heading's", () => {
    const pod = podOf(exampleBody());

    expect(shownFor(pod, ['for_water'])).toEqual({
      description: 'Rinse off and go.',
      products: [arizona, boston],
    });
  });

  it("should keep the heading's description for a selected set without its own", () => {
    const body = exampleBody();
    delete itemSetsOf(body).item_sets[1].description;
    const pod = podOf(body);

    expect(shownFor(pod, ['for_water']).description).toBe(
      'Same easy slip-on, different strengths.'
    );
  });

  it('should start with the default set selected', () => {
    const pod = podWith({ default_item_set_id: 'for_water' });

    expect(initialSelection(pod)).toEqual(['for_water']);
  });

  it('should select one set at a time under single, and clear it on a second tap', () => {
    const pod = podOf(exampleBody());

    expect(toggleSelection(pod, [], 'dressier')).toEqual(['dressier']);
    expect(toggleSelection(pod, ['dressier'], 'for_water')).toEqual([
      'for_water',
    ]);
    expect(toggleSelection(pod, ['for_water'], 'for_water')).toEqual([]);
  });

  it('should keep exactly one set selected under single_required, the first when there is no default', () => {
    const pod = podWith({ selection: 'single_required' });

    expect(initialSelection(pod)).toEqual(['dressier']);
    expect(toggleSelection(pod, ['dressier'], 'dressier')).toEqual([
      'dressier',
    ]);
    expect(toggleSelection(pod, ['dressier'], 'for_water')).toEqual([
      'for_water',
    ]);
    expect(
      initialSelection(
        podWith({
          selection: 'single_required',
          default_item_set_id: 'for_water',
        })
      )
    ).toEqual(['for_water']);
  });

  it("should show the one set left's tiles under single_required", () => {
    const body = exampleBody();
    const event = itemSetsOf(body);
    event.selection = 'single_required';
    event.item_sets = [event.item_sets[1]];
    const pod = podOf(body);

    expect(shownFor(pod, initialSelection(pod)).products).toEqual([
      arizona,
      boston,
    ]);
  });

  it('should show the union of the selected sets under multiple, in display order, each tile once', () => {
    const body = exampleBody();
    const event = itemSetsOf(body);
    event.selection = 'multiple';
    (event.item_sets[0].items as unknown[]).push({ item_id: 'boston' });
    const pod = podOf(body);

    const selected = toggleSelection(
      pod,
      toggleSelection(pod, [], 'for_water'),
      'dressier'
    );
    expect(selected).toEqual(['for_water', 'dressier']);
    const shown = shownFor(pod, selected);
    expect(shown.products).toEqual([madrid, gizeh, boston, arizona]);
    // Two sets have no one description: the heading's stays.
    expect(shown.description).toBe('Same easy slip-on, different strengths.');

    expect(toggleSelection(pod, selected, 'for_water')).toEqual(['dressier']);
  });
});
