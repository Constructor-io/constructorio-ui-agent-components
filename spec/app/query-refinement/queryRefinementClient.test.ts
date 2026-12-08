import {
  applyChoice,
  buildRequest,
  diffListings,
  isEditable,
  listingKey,
  removeFilter,
  sameScope,
  toFilterList,
} from '@src/app/query-refinement/queryRefinementClient';
import type { IListingPageContext } from '@src/types';

const identity = {
  apiKey: 'k',
  clientId: 'c1',
  sessionId: 3,
  userId: 'u1',
  segments: ['seg'],
  testCells: { cell: 'a' },
  serviceUrl: 'https://agent.cnstrc.com',
};

const sneakers: IListingPageContext = {
  page_type: 'plp',
  search_term: 'sneakers',
  filters: { facet_gender: ['men'] },
};

const sandals: IListingPageContext = {
  page_type: 'plp',
  browse_filter: { name: 'group_id', value: 'women-sandals' },
  filters: [
    { name: 'facet_color', value: ['black'] },
    { name: 'facet_heel_height', value: ['flat'] },
  ],
};

describe('queryRefinementClient', () => {
  describe('buildRequest', () => {
    it('should send the key, the shopper identity, the thread and the parent result', () => {
      const request = buildRequest({
        identity,
        pageContext: sneakers,
        threadId: 't1',
        parentResultId: 'p1',
      });
      const url = new URL(request.callback_url);

      expect(`${url.origin}${url.pathname}`).toBe(
        'https://agent.cnstrc.com/v1/agent_insights/query_refinement'
      );
      expect(Object.fromEntries(url.searchParams)).toEqual({
        key: 'k',
        c: 'cio-ui-agent-components-query-refinement-0.0.0',
        i: 'c1',
        s: '3',
        ui: 'u1',
        us: 'seg',
        'ef-cell': 'a',
        thread_id: 't1',
        parent_result_id: 'p1',
      });
      expect(request.method).toBe('POST');
    });

    it('should leave out what it was not given', () => {
      const request = buildRequest({
        identity: { apiKey: 'k', serviceUrl: 'https://agent.cnstrc.com' },
        pageContext: sneakers,
        threadId: null,
      });
      expect([...new URL(request.callback_url).searchParams.keys()]).toEqual([
        'key',
        'c',
      ]);
    });

    it("should send the shopper's words with the listing, as the guide's typed refinement", () => {
      const request = buildRequest({
        identity,
        pageContext: sneakers,
        shopperInput: 'white ones under 1000',
      });
      expect(request.body).toEqual({
        shopper_input: 'white ones under 1000',
        page_context: {
          page_type: 'plp',
          search_term: 'sneakers',
          filters: { facet_gender: ['men'] },
        },
      });
    });

    it.each([undefined, '', '   '])(
      'should omit shopper_input when it is %j',
      (shopperInput) => {
        const request = buildRequest({
          identity,
          pageContext: sandals,
          shopperInput,
        });
        expect(request.body).toEqual({ page_context: sandals });
      }
    );

    it('should drop a trailing slash from the service URL', () => {
      const request = buildRequest({
        identity: { apiKey: 'k', serviceUrl: 'https://agent.example.test/' },
        pageContext: sneakers,
      });
      expect(request.callback_url).toMatch(
        /^https:\/\/agent\.example\.test\/v1\/agent_insights\/query_refinement\?/
      );
    });
  });

  describe('applyChoice', () => {
    it('should replace the filter with the same name and keep the category', () => {
      expect(
        applyChoice(sandals, {
          label: 'Red',
          filter: { name: 'facet_color', value: ['red'] },
        })
      ).toEqual({
        page_type: 'plp',
        browse_filter: { name: 'group_id', value: 'women-sandals' },
        filters: [
          { name: 'facet_color', value: ['red'] },
          { name: 'facet_heel_height', value: ['flat'] },
        ],
      });
    });

    it('should add a filter with a new name, from an object-form listing', () => {
      expect(
        applyChoice(sneakers, {
          label: 'Nike',
          filter: { name: 'brand', value: ['Nike'] },
        }).filters
      ).toEqual([
        { name: 'facet_gender', value: ['men'] },
        { name: 'brand', value: ['Nike'] },
      ]);
    });
  });

  describe('applyChoice with fixed filters', () => {
    it('should leave a fixed filter alone and add the chip beside it', () => {
      expect(
        applyChoice(
          {
            ...sandals,
            filters: [{ name: 'brand', value: ['X'], match_type: 'none' }],
          },
          { label: 'Nike', filter: { name: 'brand', value: ['Nike'] } }
        ).filters
      ).toEqual([
        { name: 'brand', value: ['X'], match_type: 'none' },
        { name: 'brand', value: ['Nike'] },
      ]);
    });
  });

  describe('removeFilter', () => {
    it('should drop the filter by value and keep the category and the other filters', () => {
      expect(
        removeFilter(sandals, { name: 'facet_color', value: ['black'] })
      ).toEqual({
        page_type: 'plp',
        browse_filter: { name: 'group_id', value: 'women-sandals' },
        filters: [{ name: 'facet_heel_height', value: ['flat'] }],
      });
    });

    it('should drop it from an object-form listing', () => {
      expect(
        removeFilter(sneakers, { name: 'facet_gender', value: ['men'] }).filters
      ).toEqual([]);
    });

    it('should never drop a fixed filter', () => {
      const fixed: IListingPageContext = {
        ...sandals,
        filters: [{ name: 'brand', value: ['X'], match_type: 'none' }],
      };
      expect(
        removeFilter(fixed, { name: 'brand', value: ['X'], match_type: 'none' })
          .filters
      ).toEqual([{ name: 'brand', value: ['X'], match_type: 'none' }]);
    });
  });

  describe('isEditable', () => {
    it('should be true for any-match filters and false for fixed ones', () => {
      expect(isEditable({ name: 'brand', value: ['X'] })).toBe(true);
      expect(
        isEditable({ name: 'brand', value: ['X'], match_type: 'any' })
      ).toBe(true);
      expect(
        isEditable({ name: 'brand', value: ['X'], match_type: 'all' })
      ).toBe(false);
      expect(
        isEditable({ name: 'brand', value: ['X'], match_type: 'none' })
      ).toBe(false);
    });
  });

  describe('toFilterList', () => {
    it('should turn the object form into expressions, with its match types', () => {
      expect(
        toFilterList({ brand: 'Nike', size: ['9', '10'] }, { brand: 'none' })
      ).toEqual([
        { name: 'brand', value: ['Nike'], match_type: 'none' },
        { name: 'size', value: ['9', '10'] },
      ]);
    });

    it('should give an empty list for no filters', () => {
      expect(toFilterList(undefined)).toEqual([]);
    });
  });

  describe('listingKey', () => {
    it('should be the same for the object and the list form, in any order', () => {
      const asList: IListingPageContext = {
        page_type: 'plp',
        search_term: 'sneakers',
        filters: [
          { name: 'price', value: ['0-1000'] },
          { name: 'facet_gender', value: ['men'] },
        ],
      };
      const asObject: IListingPageContext = {
        search_term: 'sneakers',
        page_type: 'plp',
        filters: { facet_gender: 'men', price: ['0-1000'] },
      };
      expect(listingKey(asList)).toBe(listingKey(asObject));
    });

    it('should change when a value, the search term or the category changes', () => {
      const base = listingKey(sneakers);
      expect(
        listingKey({ ...sneakers, filters: { facet_gender: ['women'] } })
      ).not.toBe(base);
      expect(listingKey({ ...sneakers, search_term: 'boots' })).not.toBe(base);
      expect(
        listingKey({
          ...sneakers,
          browse_filter: { name: 'group_id', value: 'g' },
        })
      ).not.toBe(base);
    });

    it('should be empty for no listing', () => {
      expect(listingKey(null)).toBe('');
    });
  });

  describe('diffListings', () => {
    it('should list the filters added and removed, a changed value in both', () => {
      expect(
        diffListings(sneakers, {
          ...sneakers,
          filters: [
            { name: 'facet_gender', value: ['women'] },
            { name: 'brand', value: ['Nike'] },
          ],
        })
      ).toEqual({
        added: [
          { name: 'facet_gender', value: ['women'] },
          { name: 'brand', value: ['Nike'] },
        ],
        removed: [{ name: 'facet_gender', value: ['men'] }],
      });
    });

    it('should find no change between the two forms of one listing', () => {
      expect(
        diffListings(sneakers, {
          ...sneakers,
          filters: [{ name: 'facet_gender', value: ['men'] }],
        })
      ).toEqual({ added: [], removed: [] });
    });
  });

  describe('sameScope', () => {
    it('should compare the search term and the category only', () => {
      expect(sameScope(sneakers, { ...sneakers, filters: [] })).toBe(true);
      expect(sameScope(sneakers, { ...sneakers, search_term: 'boots' })).toBe(
        false
      );
      expect(
        sameScope(sandals, {
          ...sandals,
          browse_filter: { name: 'group_id', value: 'x' },
        })
      ).toBe(false);
      expect(sameScope(null, sneakers)).toBe(false);
    });
  });
});
