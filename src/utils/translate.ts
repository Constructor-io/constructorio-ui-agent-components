import type { Translations } from '../types';

const defaultTranslations: Translations = {
  'CioAgentOverview.badge': 'AI Overview',
  'CioAgentOverview.addToCart': 'Add to cart',
  'CioAgentOverview.showMore': 'Show more',
  'CioAgentOverview.showLess': 'Show less',
  'CioAgentOverview.categories.label': 'Product categories',
  'CioAgent.carousel.previous': 'Previous products',
  'CioAgent.carousel.next': 'Next products',
  'CioAgent.carousel.label': 'Products',
  'CioAgentOverview.status.loading': 'Loading AI Overview',
  'CioAgentOverview.status.done': 'AI Overview loaded',
  'CioAgentRecommendations.fallbackTitle': 'You may also like',
  'CioAgentRecommendations.refinement.label': 'Refine recommendations',
  'CioAgentRecommendations.badge': 'AI picks',
  'CioAgentRecommendations.addToCart': 'Add to cart',
  'CioAgentRecommendations.status.loading': 'Loading recommendations',
  'CioAgentRecommendations.status.done': 'Recommendations loaded',
  'CioQueryRefinement.input.label': 'Refine these results',
  'CioQueryRefinement.input.placeholder': 'Try "for summer" or "in blue"',
  'CioQueryRefinement.submit': 'Refine',
  'CioQueryRefinement.badge': 'Refined by AI',
  'CioQueryRefinement.badge.loading': 'Refining with AI',
  'CioQueryRefinement.badge.summary': 'AI summary',
  'CioQueryRefinement.error': "We couldn't refine these results. Try again.",
  'CioQueryRefinement.filters.label': 'Active filters',
  'CioQueryRefinement.filters.added': 'New',
  'CioQueryRefinement.filters.remove': 'Remove',
  'CioQueryRefinement.chips.label': 'Suggested refinements',
  'CioQueryRefinement.other': 'Something else',
  'CioQueryRefinement.close': 'Close',
  'CioQueryRefinement.status.loading': 'Refining results',
  'CioQueryRefinement.status.done': 'Results refined',
};

/**
 * Accessible names cannot be blanked the way visible text can, so an empty
 * override falls back to the default string.
 */
export function translateLabel(
  word: keyof Translations,
  translations?: Translations
): string {
  return (
    translate(word, translations).trim() || defaultTranslations[word] || word
  );
}

export default function translate(
  word: string,
  translations?: Translations
): string {
  if (translations?.[word as keyof Translations] !== undefined) {
    return translations[word as keyof Translations] as string;
  }

  return (defaultTranslations[word as keyof Translations] as string) || word;
}
