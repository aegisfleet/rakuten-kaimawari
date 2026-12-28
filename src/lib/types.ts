export type CategorySlug =
  | 'sweets'
  | 'food'
  | 'drink'
  | 'daily'
  | 'beauty'
  | 'fashion'
  | 'gadget'
  | 'digital'
  | 'other';

export interface ScoreBreakdown {
  costPerformance: number;
  efficiency: number;
  review: number;
  practicality: number;
  bonus: number;
}

export type PriceBenchmarkVerdict = 'cheaper' | 'average' | 'higher';

export interface PriceBenchmark {
  verdict: PriceBenchmarkVerdict;
  reference: string;
}

export interface CatalogItem {
  id: string;
  title: string;
  price: number;
  priceHighest?: number;
  priceHighestAt?: string;
  priceLowest?: number;
  priceLowestAt?: string;
  freeShipping: boolean;
  category: CategorySlug;
  tags: string[];
  shopId: string;
  shopName: string;
  shopUrl?: string;
  affiliateUrl: string;
  shortUrl?: string;
  imageUrl?: string;
  commissionRate?: number;
  summary: string;
  unitPrice: string;
  priceBenchmark?: PriceBenchmark;
  verdict: string;
  score: number;
  scoreBreakdown: ScoreBreakdown;
  addedAt?: string;
  priceCheckedAt: string;
  status: 'active' | 'archived';
}

export interface CategoryInfo {
  slug: CategorySlug;
  name: string;
  icon: string;
}

export interface PickedItem {
  id: string;
  shopId: string;
  shopName: string;
  price: number;
  title: string;
  targetUrl: string;
  imageUrl?: string;
}

export type PriceRange = 'all' | '1000' | '1001-1500' | '1501-2000';
export type SortKey = 'newest' | 'score-desc' | 'price-asc' | 'cost-desc' | 'efficiency-desc' | 'checked-desc';
export type ViewMode = 'grid' | 'list';

export interface FilterState {
  q: string;
  category: string;
  price: PriceRange;
  minScore: number;
  freeShipping: boolean;
  tag: string;
  favOnly: boolean;
  sort: SortKey;
}
