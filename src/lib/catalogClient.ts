import categoriesData from '../data/categories.json';
import type {
  CatalogItem,
  CategoryInfo,
  FilterState,
  PriceRange,
  SortKey,
  ViewMode,
} from './types';
import {
  DEFAULT_FILTER,
  countActiveFacets,
  filterAndSortItems,
  parseFilterFromUrl,
  syncFilterToUrl,
} from './search';
import { renderItemCardHtml, escapeHtml } from './renderCard';
import { renderIconSvg } from './icons';
import { favoritesStore, picksStore, initStoresFromStorage } from '../stores/userState';

const PAGE_SIZE = 12;
const VIEW_STORAGE_KEY = 'rakuten-kaimawari-view-v1';

const categories = categoriesData as CategoryInfo[];
let cachedItems: CatalogItem[] | null = null;
let storeUnsubs: (() => void)[] = [];

async function fetchAllItems(base: string): Promise<CatalogItem[]> {
  if (cachedItems) return cachedItems;
  const res = await fetch(`${base}/items.json`);
  if (!res.ok) throw new Error('Failed to load items.json');
  cachedItems = (await res.json()) as CatalogItem[];
  return cachedItems;
}

function loadViewMode(): ViewMode {
  try {
    return localStorage.getItem(VIEW_STORAGE_KEY) === 'list' ? 'list' : 'grid';
  } catch {
    return 'grid';
  }
}

function saveViewMode(mode: ViewMode): void {
  try {
    localStorage.setItem(VIEW_STORAGE_KEY, mode);
  } catch {
    // ignore storage errors
  }
}

export function initCatalogPage(): void {
  storeUnsubs.forEach((fn) => fn());
  storeUnsubs = [];

  const controls = document.getElementById('catalog-controls');
  const grid = document.getElementById('items-grid');
  if (!controls || !grid) return;

  initStoresFromStorage();

  const base = document.body.dataset.base ?? '';
  const scopedCategory = controls.dataset.scopedCategory || undefined;

  let filter: FilterState = parseFilterFromUrl(window.location.search, scopedCategory);
  let visibleLimit = PAGE_SIZE;
  let viewMode: ViewMode = loadViewMode();
  let sheetOpen = false;
  let hasInteracted = false;

  // Detect if URL has any active query params so we immediately re-render
  const initialHasParams = Boolean(
    filter.q ||
      (!scopedCategory && filter.category !== 'all') ||
      filter.price !== 'all' ||
      filter.minScore > 0 ||
      filter.freeShipping ||
      filter.tag ||
      filter.favOnly ||
      filter.sort !== 'score-desc'
  );

  const searchInput = document.getElementById('catalog-search') as HTMLInputElement | null;
  const searchClearBtn = document.getElementById('search-clear-btn');
  const priceSelect = document.getElementById('price-filter') as HTMLSelectElement | null;
  const scoreSelect = document.getElementById('score-filter') as HTMLSelectElement | null;
  const sortSelect = document.getElementById('sort-select') as HTMLSelectElement | null;
  const mobileSortSelect = document.getElementById('mobile-sort-select') as HTMLSelectElement | null;
  const shippingBtn = document.getElementById('shipping-toggle-btn');
  const favOnlyBtn = document.getElementById('favonly-toggle-btn');
  const catButtons = controls.querySelectorAll<HTMLButtonElement>('.cat-btn');
  const viewButtons = controls.querySelectorAll<HTMLButtonElement>('[data-view-btn]');
  const mobileViewBtn = document.getElementById('mobile-view-toggle-btn');
  const resultsCountEl = document.getElementById('results-count');
  const activeChipsEl = document.getElementById('active-filter-chips');
  const emptyState = document.getElementById('empty-state');
  const emptyResetBtn = document.getElementById('empty-reset-btn');
  const loadMoreWrap = document.getElementById('load-more-wrap');
  const loadMoreBtn = document.getElementById('load-more-btn');
  const loadMoreRemaining = document.getElementById('load-more-remaining');
  const mobileBadge = document.getElementById('mobile-filter-badge');

  // Mobile sheet elements
  const sheet = document.getElementById('filter-sheet');
  const sheetBackdrop = document.getElementById('filter-sheet-backdrop');
  const sheetOpenBtn = document.getElementById('mobile-filter-open-btn');
  const sheetCloseBtn = document.getElementById('filter-sheet-close-btn');
  const sheetApplyBtn = document.getElementById('sheet-apply-btn');
  const sheetResetBtn = document.getElementById('sheet-reset-btn');
  const sheetMatchCount = document.getElementById('sheet-match-count');
  const sheetShipCb = document.getElementById('sheet-shipping-cb') as HTMLInputElement | null;
  const sheetFavCb = document.getElementById('sheet-favonly-cb') as HTMLInputElement | null;

  function applyViewModeUI() {
    if (!grid) return;
    grid.dataset.view = viewMode;
    viewButtons.forEach((btn) => {
      const active = btn.dataset.viewBtn === viewMode;
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      btn.className = `w-7 h-7 rounded-md inline-flex items-center justify-center cursor-pointer transition-colors ${
        active
          ? 'bg-surface text-ink shadow-xs'
          : 'text-ink-muted hover:text-ink'
      }`;
    });
    if (mobileViewBtn) {
      mobileViewBtn.querySelectorAll<HTMLElement>('[data-mobile-view-icon]').forEach((el) => {
        el.classList.toggle('hidden', el.dataset.mobileViewIcon !== viewMode);
      });
    }
  }

  function setSheetOpen(open: boolean) {
    sheetOpen = open;
    if (sheet) {
      sheet.classList.toggle('translate-y-full', !open);
      sheet.classList.toggle('translate-y-0', open);
    }
    if (sheetBackdrop) {
      sheetBackdrop.classList.toggle('opacity-0', !open);
      sheetBackdrop.classList.toggle('pointer-events-none', !open);
      sheetBackdrop.classList.toggle('opacity-100', open);
    }
    sheetOpenBtn?.setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  function syncControlsUI() {
    if (!controls) return;
    if (searchInput && document.activeElement !== searchInput) {
      searchInput.value = filter.q;
    }
    if (searchClearBtn) {
      const hasQuery = Boolean(filter.q);
      searchClearBtn.classList.toggle('hidden', !hasQuery);
      searchClearBtn.classList.toggle('inline-flex', hasQuery);
    }

    if (priceSelect) priceSelect.value = filter.price;
    if (scoreSelect) scoreSelect.value = String(filter.minScore);
    if (sortSelect) sortSelect.value = filter.sort;
    if (mobileSortSelect) mobileSortSelect.value = filter.sort;

    if (shippingBtn) {
      shippingBtn.setAttribute('aria-pressed', filter.freeShipping ? 'true' : 'false');
      shippingBtn.className = `h-8 px-2.5 rounded-lg border font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer ${
        filter.freeShipping
          ? 'bg-emerald-600 text-white border-emerald-600'
          : 'bg-surface text-ink-muted border-border-strong hover:text-ink'
      }`;
    }

    if (favOnlyBtn) {
      favOnlyBtn.setAttribute('aria-pressed', filter.favOnly ? 'true' : 'false');
      favOnlyBtn.className = `h-8 px-2.5 rounded-lg border font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer ${
        filter.favOnly
          ? 'bg-rose-500 text-white border-rose-500'
          : 'bg-surface text-ink-muted border-border-strong hover:text-ink'
      }`;
    }

    catButtons.forEach((btn) => {
      const active = (btn.dataset.filterCategory ?? 'all') === filter.category;
      btn.className = `cat-btn shrink-0 px-3.5 py-1.5 rounded-full text-xs border transition-colors cursor-pointer ${
        active
          ? 'font-bold bg-stone-900 text-white dark:bg-zinc-100 dark:text-zinc-900 border-stone-900 dark:border-zinc-100'
          : 'font-semibold bg-surface border-border text-ink-muted hover:text-ink hover:border-border-strong'
      }`;
    });

    // Mobile sheet button states
    const activeCount = countActiveFacets(filter, Boolean(scopedCategory));
    if (mobileBadge) {
      mobileBadge.textContent = String(activeCount);
      mobileBadge.classList.toggle('hidden', activeCount === 0);
      mobileBadge.classList.toggle('inline-flex', activeCount > 0);
    }

    controls.querySelectorAll<HTMLButtonElement>('[data-sheet-price]').forEach((btn) => {
      const active = btn.dataset.sheetPrice === filter.price;
      btn.className = `px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
        active
          ? 'bg-stone-900 text-white border-stone-900 dark:bg-zinc-100 dark:text-zinc-900 dark:border-zinc-100'
          : 'bg-surface text-ink border-border-strong'
      }`;
    });
    controls.querySelectorAll<HTMLButtonElement>('[data-sheet-score]').forEach((btn) => {
      const active = Number(btn.dataset.sheetScore) === filter.minScore;
      btn.className = `px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
        active
          ? 'bg-stone-900 text-white border-stone-900 dark:bg-zinc-100 dark:text-zinc-900 dark:border-zinc-100'
          : 'bg-surface text-ink border-border-strong'
      }`;
    });
    controls.querySelectorAll<HTMLButtonElement>('[data-sheet-tag]').forEach((btn) => {
      const active = btn.dataset.sheetTag === filter.tag;
      btn.className = `px-2.5 py-1.5 rounded-full border text-xs font-medium cursor-pointer transition-colors ${
        active
          ? 'bg-brand text-white border-brand'
          : 'bg-surface-subtle text-ink-muted border-border'
      }`;
    });
    if (sheetShipCb) sheetShipCb.checked = filter.freeShipping;
    if (sheetFavCb) sheetFavCb.checked = filter.favOnly;

    // Active filter summary chips
    if (activeChipsEl) {
      const chips: { key: string; label: string }[] = [];
      if (filter.q.trim()) chips.push({ key: 'q', label: `検索: ${filter.q.trim()}` });
      if (!scopedCategory && filter.category !== 'all') {
        const cat = categories.find((c) => c.slug === filter.category);
        if (cat) chips.push({ key: 'category', label: `${cat.icon} ${cat.name}` });
      }
      if (filter.price !== 'all') {
        const map: Record<PriceRange, string> = {
          all: '',
          '1000': '1,000円ポッキリ',
          '1001-1500': '1,001〜1,500円',
          '1501-2000': '1,501〜2,000円',
          '2001+': '2,001円〜',
        };
        chips.push({ key: 'price', label: map[filter.price] });
      }
      if (filter.minScore > 0) chips.push({ key: 'minScore', label: `${filter.minScore}点以上` });
      if (filter.freeShipping) chips.push({ key: 'freeShipping', label: '送料無料' });
      if (filter.favOnly) chips.push({ key: 'favOnly', label: 'お気に入りのみ' });
      if (filter.tag) chips.push({ key: 'tag', label: `#${filter.tag}` });

      activeChipsEl.innerHTML = chips
        .map(
          (chip) =>
            `<button type="button" data-clear-chip="${escapeHtml(chip.key)}" class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-brand-soft text-brand-text border border-brand/20 text-[11px] font-semibold hover:opacity-80 cursor-pointer">
              <span>${escapeHtml(chip.label)}</span>
              ${renderIconSvg('x', 'w-3 h-3')}
            </button>`
        )
        .join('');
    }
  }

  async function renderResults(resetPage = false) {
    if (!grid) return;
    if (resetPage) visibleLimit = PAGE_SIZE;

    syncControlsUI();
    if (hasInteracted || initialHasParams) {
      syncFilterToUrl(filter, scopedCategory);
    }

    let items: CatalogItem[];
    try {
      items = await fetchAllItems(base);
    } catch {
      return;
    }

    const favs = favoritesStore.get();
    const picks = picksStore.get();
    const matched = filterAndSortItems(items, filter, categories, favs, scopedCategory);
    const slice = matched.slice(0, visibleLimit);
    const remaining = matched.length - slice.length;

    if (resultsCountEl) {
      resultsCountEl.textContent = `${matched.length}件`;
    }
    if (sheetMatchCount) {
      sheetMatchCount.textContent = String(matched.length);
    }

    if (matched.length === 0) {
      grid.innerHTML = '';
      grid.classList.add('hidden');
      emptyState?.classList.remove('hidden');
      loadMoreWrap?.classList.add('hidden');
      return;
    }

    emptyState?.classList.add('hidden');
    grid.classList.remove('hidden');
    grid.innerHTML = slice
      .map((item) =>
        renderItemCardHtml(item, {
          base,
          categories,
          isFav: Boolean(favs[item.id]),
          isPicked: Boolean(picks[item.id]),
        })
      )
      .join('');

    if (loadMoreWrap && loadMoreRemaining) {
      loadMoreWrap.classList.toggle('hidden', remaining <= 0);
      loadMoreRemaining.textContent = String(remaining);
    }
  }

  function updateFilter(patch: Partial<FilterState>, resetPage = true) {
    hasInteracted = true;
    filter = { ...filter, ...patch };
    void renderResults(resetPage);
  }

  function resetAllFilters() {
    hasInteracted = true;
    filter = {
      ...DEFAULT_FILTER,
      category: scopedCategory ?? 'all',
    };
    if (searchInput) searchInput.value = '';
    void renderResults(true);
  }

  // Bind controls
  let searchTimer: number | undefined;
  searchInput?.addEventListener('input', () => {
    window.clearTimeout(searchTimer);
    if (searchClearBtn) {
      const hasValue = Boolean(searchInput.value);
      searchClearBtn.classList.toggle('hidden', !hasValue);
      searchClearBtn.classList.toggle('inline-flex', hasValue);
    }
    searchTimer = window.setTimeout(() => {
      updateFilter({ q: searchInput.value }, true);
    }, 120);
  });
  searchClearBtn?.addEventListener('click', () => {
    if (searchInput) {
      searchInput.value = '';
      searchInput.focus();
    }
    updateFilter({ q: '' }, true);
  });

  catButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      updateFilter({ category: btn.dataset.filterCategory ?? 'all' }, true);
    });
  });

  priceSelect?.addEventListener('change', () => {
    updateFilter({ price: priceSelect.value as PriceRange }, true);
  });
  scoreSelect?.addEventListener('change', () => {
    updateFilter({ minScore: Number(scoreSelect.value) || 0 }, true);
  });
  sortSelect?.addEventListener('change', () => {
    updateFilter({ sort: sortSelect.value as SortKey }, false);
  });
  mobileSortSelect?.addEventListener('change', () => {
    updateFilter({ sort: mobileSortSelect.value as SortKey }, false);
  });
  shippingBtn?.addEventListener('click', () => {
    updateFilter({ freeShipping: !filter.freeShipping }, true);
  });
  favOnlyBtn?.addEventListener('click', () => {
    updateFilter({ favOnly: !filter.favOnly }, true);
  });

  viewButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      viewMode = btn.dataset.viewBtn === 'list' ? 'list' : 'grid';
      saveViewMode(viewMode);
      applyViewModeUI();
    });
  });
  mobileViewBtn?.addEventListener('click', () => {
    viewMode = viewMode === 'grid' ? 'list' : 'grid';
    saveViewMode(viewMode);
    applyViewModeUI();
  });

  // Active chips removal
  activeChipsEl?.addEventListener('click', (e) => {
    const target = e.target as HTMLElement | null;
    const btn = target?.closest<HTMLButtonElement>('[data-clear-chip]');
    const key = btn?.dataset.clearChip;
    if (!key) return;
    if (key === 'q') {
      if (searchInput) searchInput.value = '';
      updateFilter({ q: '' }, true);
    } else if (key === 'category') updateFilter({ category: 'all' }, true);
    else if (key === 'price') updateFilter({ price: 'all' }, true);
    else if (key === 'minScore') updateFilter({ minScore: 0 }, true);
    else if (key === 'freeShipping') updateFilter({ freeShipping: false }, true);
    else if (key === 'favOnly') updateFilter({ favOnly: false }, true);
    else if (key === 'tag') updateFilter({ tag: '' }, true);
  });

  // Tag chip clicks inside cards or hero shortcuts
  document.getElementById('hero-quick-filters')?.addEventListener('click', (e) => {
    const target = e.target as HTMLElement | null;
    const btn = target?.closest<HTMLButtonElement>('[data-quick-filter]');
    if (!btn) return;
    const type = btn.dataset.quickFilter;
    if (type === 'price-1000') updateFilter({ price: '1000' }, true);
    else if (type === 'score-85') updateFilter({ minScore: 85 }, true);
    else if (type === 'tag-mail') updateFilter({ tag: 'メール便' }, true);
    else if (type === 'shipping') updateFilter({ freeShipping: true }, true);
    controls.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  grid.addEventListener('click', (e) => {
    const target = e.target as HTMLElement | null;
    const tagChip = target?.closest<HTMLButtonElement>('[data-tag-chip]');
    if (tagChip?.dataset.tagChip) {
      updateFilter({ tag: tagChip.dataset.tagChip }, true);
      controls.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  });

  loadMoreBtn?.addEventListener('click', () => {
    visibleLimit += PAGE_SIZE;
    hasInteracted = true;
    void renderResults(false);
  });

  emptyResetBtn?.addEventListener('click', resetAllFilters);

  // Mobile sheet bindings
  sheetOpenBtn?.addEventListener('click', () => {
    void fetchAllItems(base).then(() => renderResults(false));
    setSheetOpen(true);
  });
  sheetCloseBtn?.addEventListener('click', () => setSheetOpen(false));
  sheetBackdrop?.addEventListener('click', () => setSheetOpen(false));
  sheetApplyBtn?.addEventListener('click', () => setSheetOpen(false));
  sheetResetBtn?.addEventListener('click', () => {
    resetAllFilters();
  });

  controls.querySelectorAll<HTMLButtonElement>('[data-sheet-price]').forEach((btn) => {
    btn.addEventListener('click', () => {
      updateFilter({ price: btn.dataset.sheetPrice as PriceRange }, true);
    });
  });
  controls.querySelectorAll<HTMLButtonElement>('[data-sheet-score]').forEach((btn) => {
    btn.addEventListener('click', () => {
      updateFilter({ minScore: Number(btn.dataset.sheetScore) || 0 }, true);
    });
  });
  controls.querySelectorAll<HTMLButtonElement>('[data-sheet-tag]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tag = btn.dataset.sheetTag ?? '';
      updateFilter({ tag: filter.tag === tag ? '' : tag }, true);
    });
  });
  sheetShipCb?.addEventListener('change', () => {
    updateFilter({ freeShipping: sheetShipCb.checked }, true);
  });
  sheetFavCb?.addEventListener('change', () => {
    updateFilter({ favOnly: sheetFavCb.checked }, true);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && sheetOpen) setSheetOpen(false);
  });

  applyViewModeUI();
  syncControlsUI();

  if (initialHasParams) {
    void renderResults(false);
  } else {
    // Prefetch items.json quietly for instant search response
    void fetchAllItems(base).catch(() => {});
  }

  storeUnsubs.forEach((fn) => fn());
  storeUnsubs = [
    favoritesStore.subscribe(() => {
      if (filter.favOnly) {
        void renderResults(false);
      }
    }),
  ];
}
