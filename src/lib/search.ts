import type { CatalogItem, CategoryInfo, FilterState, PriceRange, SortKey } from './types';

export const DEFAULT_FILTER: FilterState = {
  q: '',
  category: 'all',
  price: 'all',
  minScore: 0,
  freeShipping: false,
  tag: '',
  favOnly: false,
  sort: 'score-desc',
};

/**
 * Normalize Japanese text for resilient search matching:
 * NFKC (full-width -> half-width), lowercase, and Katakana -> Hiragana.
 */
export function normalizeJa(text: string): string {
  return text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\u30a1-\u30f6]/g, (ch) =>
      String.fromCharCode(ch.charCodeAt(0) - 0x60)
    );
}

export function matchesPriceRange(price: number, range: PriceRange): boolean {
  switch (range) {
    case '1000':
      return price === 1000;
    case '1001-1500':
      return price >= 1001 && price <= 1500;
    case '1501-2000':
      return price >= 1501 && price <= 2000;
    case '2001+':
      return price >= 2001;
    default:
      return true;
  }
}

export function filterAndSortItems(
  items: CatalogItem[],
  filter: FilterState,
  categories: CategoryInfo[],
  favorites: Record<string, true>,
  scopedCategory?: string,
  scopedTag?: string
): CatalogItem[] {
  const categoryNameMap = new Map(categories.map((c) => [c.slug, c.name]));
  const tokens = normalizeJa(filter.q)
    .split(/[\s　]+/)
    .filter(Boolean);

  const effectiveCategory = scopedCategory ?? filter.category;
  const effectiveTag = scopedTag || filter.tag;

  const filtered = items.filter((item) => {
    if (effectiveCategory && effectiveCategory !== 'all' && item.category !== effectiveCategory) {
      return false;
    }
    if (!matchesPriceRange(item.price, filter.price)) {
      return false;
    }
    if (filter.minScore > 0 && item.score < filter.minScore) {
      return false;
    }
    if (filter.freeShipping && !item.freeShipping) {
      return false;
    }
    if (effectiveTag && !item.tags.includes(effectiveTag)) {
      return false;
    }
    if (filter.favOnly && !favorites[item.id]) {
      return false;
    }
    if (tokens.length > 0) {
      const catName = categoryNameMap.get(item.category) ?? '';
      const haystack = normalizeJa(
        [
          item.title,
          item.summary,
          item.verdict,
          item.shopName,
          item.unitPrice,
          catName,
          ...item.tags,
        ].join(' ')
      );
      for (const token of tokens) {
        if (!haystack.includes(token)) return false;
      }
    }
    return true;
  });

  const sorted = [...filtered];
  sorted.sort((a, b) => {
    switch (filter.sort) {
      case 'price-asc':
        return a.price - b.price || b.score - a.score;
      case 'cost-desc':
        return (
          b.scoreBreakdown.costPerformance - a.scoreBreakdown.costPerformance ||
          b.score - a.score
        );
      case 'efficiency-desc':
        return (
          b.scoreBreakdown.efficiency - a.scoreBreakdown.efficiency ||
          b.score - a.score
        );
      case 'checked-desc':
        return b.priceCheckedAt.localeCompare(a.priceCheckedAt) || b.score - a.score;
      case 'score-desc':
      default:
        return b.score - a.score || a.price - b.price;
    }
  });

  return sorted;
}

export function countActiveFacets(
  filter: FilterState,
  hasScopedCategory = false,
  hasScopedTag = false
): number {
  let count = 0;
  if (!hasScopedCategory && filter.category !== 'all') count += 1;
  if (filter.price !== 'all') count += 1;
  if (filter.minScore > 0) count += 1;
  if (filter.freeShipping) count += 1;
  if (!hasScopedTag && filter.tag) count += 1;
  if (filter.favOnly) count += 1;
  return count;
}

const VALID_PRICES = new Set<PriceRange>(['all', '1000', '1001-1500', '1501-2000', '2001+']);
const VALID_SORTS = new Set<SortKey>([
  'score-desc',
  'price-asc',
  'cost-desc',
  'efficiency-desc',
  'checked-desc',
]);

export function parseFilterFromUrl(search: string, scopedCategory?: string): FilterState {
  const params = new URLSearchParams(search);
  const priceRaw = params.get('price') as PriceRange | null;
  const sortRaw = params.get('sort') as SortKey | null;
  const minScoreRaw = Number(params.get('minScore') ?? 0);

  return {
    q: params.get('q') ?? '',
    category: scopedCategory ?? params.get('cat') ?? 'all',
    price: priceRaw && VALID_PRICES.has(priceRaw) ? priceRaw : 'all',
    minScore: Number.isFinite(minScoreRaw) && minScoreRaw > 0 ? minScoreRaw : 0,
    freeShipping: params.get('ship') === '1',
    tag: params.get('tag') ?? '',
    favOnly: params.get('fav') === '1',
    sort: sortRaw && VALID_SORTS.has(sortRaw) ? sortRaw : 'score-desc',
  };
}

export function syncFilterToUrl(filter: FilterState, scopedCategory?: string): void {
  if (typeof window === 'undefined') return;
  const params = new URLSearchParams();
  if (filter.q.trim()) params.set('q', filter.q.trim());
  if (!scopedCategory && filter.category && filter.category !== 'all') {
    params.set('cat', filter.category);
  }
  if (filter.price !== 'all') params.set('price', filter.price);
  if (filter.minScore > 0) params.set('minScore', String(filter.minScore));
  if (filter.freeShipping) params.set('ship', '1');
  if (filter.tag) params.set('tag', filter.tag);
  if (filter.favOnly) params.set('fav', '1');
  if (filter.sort !== 'score-desc') params.set('sort', filter.sort);

  const qs = params.toString();
  const nextUrl = `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash}`;
  window.history.replaceState(null, '', nextUrl);
}
