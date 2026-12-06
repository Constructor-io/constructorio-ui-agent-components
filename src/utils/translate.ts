import type { Translations } from '../types';

const defaultTranslations: Translations = {
  'CioAgentOverview.badge': 'AI Overview',
  'CioAgent.skeleton.thinking': 'Thinking',
  'CioAgent.carousel.previous': 'Show previous items',
  'CioAgent.carousel.next': 'Show next items',
  'CioAgent.carousel.label': 'Products',
  'CioAgentOverview.status.loading': 'Loading AI Overview',
  'CioAgentOverview.status.done': 'AI Overview loaded',
  'CioAgentRecommendations.fallbackTitle': 'You may also like',
  'CioAgentRecommendations.refinement.label': 'Refine recommendations',
  'CioAgentRecommendations.addToCart': 'Add to bag',
  'CioAgentRecommendations.status.loading': 'Loading recommendations',
  'CioAgentRecommendations.status.done': 'Recommendations loaded',
  'CioQueryRefinement.input.label': 'Refine these results',
  'CioQueryRefinement.input.placeholder': 'Refine these results…',
  'CioQueryRefinement.submit': 'Refine',
  'CioQueryRefinement.badge': 'Refined by AI',
  'CioQueryRefinement.filters.label': 'Active filters',
  'CioQueryRefinement.filters.added': 'new',
  'CioQueryRefinement.chips.label': 'Suggested refinements',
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
