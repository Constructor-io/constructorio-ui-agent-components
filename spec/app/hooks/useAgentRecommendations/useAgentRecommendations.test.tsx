import {
  act,
  render,
  renderHook,
  screen,
  waitFor,
} from '@testing-library/react';

import useAgentRecommendations from '@src/app/hooks/useAgentRecommendations';
import { fetchRecommendations } from '@src/app/services/agentRecommendationsClient';
import type { IAgentRecommendationsProps } from '@src/types';

const { tracker } = vi.hoisted(() => ({
  tracker: {
    trackRecommendationView: vi.fn(),
    trackRecommendationClick: vi.fn(),
  },
}));

vi.mock('@src/app/services/agentRecommendationsClient', () => ({
  fetchRecommendations: vi.fn(),
  createRecommendationsClient: vi.fn(() => ({ tracker })),
}));

const mockedFetch = vi.mocked(fetchRecommendations);

/** Reports the one element it observes, the pod's root, in or out of view. */
const observers: Array<(isIntersecting: boolean) => void> = [];
class FakeIntersectionObserver {
  private target: Element | null = null;

  constructor(callback: IntersectionObserverCallback) {
    observers.push((isIntersecting) => {
      const box = { width: isIntersecting ? 100 : 0, height: 100 };
      callback(
        [
          {
            target: this.target,
            isIntersecting,
            boundingClientRect: { width: 100, height: 100 },
            intersectionRect: box,
            rootBounds: { width: 1000, height: 1000 },
          } as unknown as IntersectionObserverEntry,
        ],
        this as unknown as IntersectionObserver
      );
    });
  }

  observe(element: Element) {
    this.target = element;
  }

  unobserve() {}

  disconnect() {}
}
vi.stubGlobal('IntersectionObserver', FakeIntersectionObserver);

const product = {
  itemName: 'Card Holder',
  imageUrl: 'https://example.com/a.jpg',
  price: 15,
  url: 'https://example.com/a',
  itemId: '127684',
};

const pod = {
  title: 'Everyday Carry',
  products: [product],
  refinementOptions: ['Slim cardholders'],
  threadId: 'thread-1',
  resultId: 'result-1',
  status: 'complete',
};

const props: IAgentRecommendationsProps = {
  apiKey: 'key_test',
  podId: 'complementary_items',
  itemId: '119801',
};

describe('useAgentRecommendations', () => {
  afterEach(() => {
    mockedFetch.mockReset();
    Object.values(tracker).forEach((track) => track.mockReset());
    observers.length = 0;
  });

  it('should load the pod and expose only the public state', async () => {
    mockedFetch.mockResolvedValue(pod);
    const { result } = renderHook(() => useAgentRecommendations(props));

    await waitFor(() => expect(result.current.title).toBe('Everyday Carry'));
    expect(result.current.resultId).toBe('result-1');
    expect(Object.keys(result.current).sort()).toEqual([
      'containerRef',
      'error',
      'getProductProps',
      'isLoading',
      'products',
      'resultId',
      'title',
    ]);
    expect(mockedFetch).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ podId: 'complementary_items' }),
      expect.any(AbortSignal)
    );
    expect(tracker.trackRecommendationView).not.toHaveBeenCalled();
  });

  it('should send a recommendation click from getProductProps, after the own onClick', async () => {
    mockedFetch.mockResolvedValue(pod);
    const { result } = renderHook(() => useAgentRecommendations(props));
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    const onClick = vi.fn(() =>
      expect(tracker.trackRecommendationClick).not.toHaveBeenCalled()
    );
    const productProps = result.current.getProductProps(product, 2, {
      onClick,
    });
    expect(productProps['data-cio-agent-recommendations-tile']).toBe(2);
    act(() => productProps.onClick({} as never));

    expect(onClick).toHaveBeenCalledTimes(1);

    expect(tracker.trackRecommendationClick).toHaveBeenCalledWith(
      expect.objectContaining({
        podId: 'complementary_items',
        itemId: '127684',
        seedItemIds: '119801',
        resultPositionOnPage: 3,
        resultId: 'result-1',
      })
    );
  });

  it('should send the view only once containerRef is attached', async () => {
    mockedFetch.mockResolvedValue(pod);

    function Pod() {
      const { containerRef, title } = useAgentRecommendations(props);
      return <section ref={containerRef}>{title}</section>;
    }
    render(<Pod />);
    await screen.findByText('Everyday Carry');

    act(() => observers.at(-1)?.(true));

    expect(tracker.trackRecommendationView).toHaveBeenCalledWith(
      expect.objectContaining({
        podId: 'complementary_items',
        resultId: 'result-1',
        items: [{ itemId: '127684', itemName: 'Card Holder' }],
        seedItemIds: '119801',
      })
    );
  });
});
