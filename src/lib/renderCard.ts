import type { CatalogItem, CategoryInfo, PriceBenchmarkVerdict } from './types';
import { renderIconSvg } from './icons';
import { isNewItem } from './search';

export function escapeHtml(str: string): string {
  return str
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function getScoreBadgeClasses(score: number): string {
  if (score >= 85) {
    return 'bg-emerald-600 text-white';
  }
  if (score >= 80) {
    return 'bg-blue-600 text-white';
  }
  if (score >= 70) {
    return 'bg-amber-600 text-white';
  }
  return 'bg-stone-600 text-white dark:bg-zinc-600';
}

export function getPriceBenchmarkMeta(verdict: PriceBenchmarkVerdict): {
  label: string;
  badgeClass: string;
} {
  switch (verdict) {
    case 'cheaper':
      return {
        label: '相場より安め',
        badgeClass:
          'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
      };
    case 'higher':
      return {
        label: '相場より高め',
        badgeClass:
          'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
      };
    default:
      return {
        label: '相場並み',
        badgeClass:
          'bg-stone-100 text-stone-700 border-stone-200 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700',
      };
  }
}


export function getPriceHistoryMeta(item: {
  price: number;
  priceHighest?: number;
  priceLowest?: number;
}): { label: string; badgeClass: string } | null {
  const { price, priceHighest, priceLowest } = item;
  if (priceHighest == null || priceLowest == null || priceHighest <= priceLowest) {
    return null;
  }
  if (price <= priceLowest) {
    return {
      label: '過去最安値',
      badgeClass:
        'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30',
    };
  }
  return {
    label: `最安 ¥${priceLowest.toLocaleString('ja-JP')}`,
    badgeClass:
      'bg-surface-subtle text-ink-muted border-border',
  };
}

export interface RenderCardOptions {
  base: string;
  categories: CategoryInfo[];
  isFav: boolean;
  isPicked: boolean;
}

export function renderItemCardHtml(item: CatalogItem, opts: RenderCardOptions): string {
  const { base, categories, isFav, isPicked } = opts;
  const cat = categories.find((c) => c.slug === item.category);
  const targetUrl = item.shortUrl ?? item.affiliateUrl;
  const detailUrl = `${base}/item/${item.id}/`;
  const scoreCls = getScoreBadgeClasses(item.score);
  const visibleTags = item.tags.slice(0, 3);
  const extraTagCount = item.tags.length - visibleTags.length;

  const mediaHtml = item.imageUrl
    ? `<img src="${escapeHtml(item.imageUrl)}" alt="${escapeHtml(item.title)}" loading="lazy" referrerpolicy="no-referrer" onerror="this.classList.add('hidden');this.nextElementSibling?.classList.remove('hidden');" class="w-full h-full object-contain p-2.5 text-stone-500 transition-transform duration-300 group-hover/media:scale-[1.03]" /><div class="hidden text-center px-4 text-stone-500"><div class="text-3xl mb-1">${escapeHtml(cat?.icon ?? '📦')}</div><p class="text-xs">画像を表示できません</p></div>`
    : `<div class="text-center px-4 text-stone-500"><div class="text-3xl mb-1">${escapeHtml(cat?.icon ?? '📦')}</div><p class="text-xs">画像なし</p></div>`;

  const favBtnCls = isFav
    ? 'bg-rose-500 text-white border-rose-500 shadow-sm'
    : 'bg-white/95 text-stone-500 border-stone-200 hover:text-rose-500 hover:border-rose-300 dark:bg-zinc-900/90 dark:text-zinc-300 dark:border-zinc-700';

  const pickBtnCls = isPicked
    ? 'bg-stone-900 text-white border-stone-900 dark:bg-zinc-100 dark:text-zinc-900 dark:border-zinc-100'
    : 'bg-surface text-ink border-border-strong hover:bg-surface-subtle';

  const tagsHtml =
    visibleTags.length > 0
      ? `<div class="flex flex-wrap gap-1.5">
          ${visibleTags
            .map(
              (tag) =>
                `<button type="button" data-tag-chip="${escapeHtml(tag)}" class="text-[11px] px-2 py-0.5 rounded-full bg-surface-subtle text-ink-muted hover:text-ink hover:bg-border transition-colors cursor-pointer">#${escapeHtml(tag)}</button>`
            )
            .join('')}
          ${
            extraTagCount > 0
              ? `<span class="text-[11px] px-1.5 py-0.5 text-ink-subtle">+${extraTagCount}</span>`
              : ''
          }
        </div>`
      : '';

  return `<article
  class="item-card group bg-surface rounded-2xl border border-border hover:border-border-strong shadow-[0_1px_2px_rgba(0,0,0,0.03)] hover:shadow-md transition-all overflow-hidden flex flex-col"
  data-id="${escapeHtml(item.id)}"
  data-category="${escapeHtml(item.category)}"
  data-price="${item.price}"
  data-score="${item.score}"
  data-checked="${escapeHtml(item.priceCheckedAt)}"
>
  <div class="item-card-media relative bg-white aspect-[4/3] sm:aspect-[16/10] border-b border-border flex items-center justify-center overflow-hidden">
    <a href="${escapeHtml(detailUrl)}" class="group/media flex items-center justify-center w-full h-full" aria-label="${escapeHtml(item.title)}の詳細を見る">
      ${mediaHtml}
    </a>
    <div class="absolute top-2.5 left-2.5 flex items-center gap-1.5 pointer-events-none">
      ${
        isNewItem(item.addedAt, item.priceCheckedAt)
          ? '<span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold tracking-wide bg-rose-500 text-white shadow-sm">NEW</span>'
          : ''
      }
      <span class="px-2.5 py-0.5 rounded-full text-xs font-extrabold tabular-nums shadow-sm ${scoreCls}">
        ${item.score}<span class="text-[10px] font-semibold opacity-90 ml-0.5">点</span>
      </span>
      ${
        item.freeShipping
          ? `<span class="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-white/95 text-stone-700 border border-stone-200 shadow-xs">${renderIconSvg('truck', 'w-3 h-3')}送料込</span>`
          : ''
      }
    </div>
    <button
      type="button"
      data-fav-btn
      data-item-id="${escapeHtml(item.id)}"
      aria-pressed="${isFav ? 'true' : 'false'}"
      aria-label="${isFav ? 'お気に入りから外す' : 'お気に入りに追加'}"
      class="absolute top-2.5 right-2.5 w-8 h-8 rounded-full border inline-flex items-center justify-center transition-all cursor-pointer active:scale-90 ${favBtnCls}"
    >
      ${renderIconSvg('heart', 'w-4 h-4', isFav)}
    </button>
  </div>

  <div class="item-card-body p-4 flex-1 flex flex-col gap-2.5 min-w-0">
    <div class="flex items-center justify-between gap-2 text-[11px] text-ink-subtle">
      <a
        href="${escapeHtml(`${base}/category/${item.category}/`)}"
        class="inline-flex items-center gap-1 font-medium text-ink-muted hover:text-brand-text hover:underline underline-offset-2 transition-colors truncate"
      >
        ${escapeHtml(cat?.icon ?? '📦')} ${escapeHtml(cat?.name ?? item.category)}
      </a>
      <span class="shrink-0 tabular-nums">${escapeHtml(item.priceCheckedAt)}</span>
    </div>

    <h2 class="font-bold text-ink text-[15px] leading-snug">
      <a href="${escapeHtml(detailUrl)}" class="line-clamp-2 hover:text-brand-text transition-colors">
        ${escapeHtml(item.title)}
      </a>
    </h2>

    <div class="flex items-baseline gap-1.5 flex-wrap">
      <span class="text-xl sm:text-2xl font-extrabold text-brand-text tabular-nums tracking-tight">
        ¥${item.price.toLocaleString('ja-JP')}
      </span>
      <span class="text-[11px] font-semibold text-ink-muted bg-surface-subtle px-2 py-0.5 rounded-md border border-border">
        ${escapeHtml(item.unitPrice)}
      </span>
      ${
        item.priceBenchmark
          ? (() => {
              const bm = getPriceBenchmarkMeta(item.priceBenchmark.verdict);
              return `<span class="text-[10px] font-bold px-1.5 py-0.5 rounded-md border ${bm.badgeClass}">${bm.label}</span>`;
            })()
          : ''
      }
      ${(() => {
        const ph = getPriceHistoryMeta(item);
        return ph
          ? `<span class="text-[10px] font-bold px-1.5 py-0.5 rounded-md border ${ph.badgeClass}">${ph.label}</span>`
          : '';
      })()}
    </div>
    ${
      item.priceBenchmark
        ? `<p class="text-[11px] text-ink-subtle leading-snug line-clamp-1" title="${escapeHtml(item.priceBenchmark.reference)}">比較: ${escapeHtml(item.priceBenchmark.reference)}</p>`
        : ''
    }

    <p class="text-xs text-ink-muted leading-relaxed line-clamp-2">
      ${escapeHtml(item.verdict)}
    </p>

    ${tagsHtml}

    <div class="item-card-actions mt-auto pt-3 border-t border-border space-y-2">
      <div class="flex items-center justify-between gap-2 min-w-0">
        <p class="item-card-shop text-[11px] text-ink-subtle truncate flex items-center gap-1 min-w-0">
          ${renderIconSvg('store', 'w-3 h-3 shrink-0')}
          <span class="truncate">${escapeHtml(item.shopName)}</span>
        </p>
        <button
          type="button"
          data-compare-btn
          data-item-id="${escapeHtml(item.id)}"
          aria-pressed="false"
          aria-label="比較リストに追加"
          class="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-semibold transition-colors cursor-pointer bg-surface text-ink-muted border-border hover:text-ink hover:border-border-strong"
        >
          ${renderIconSvg('scale', 'w-3 h-3')}
          <span>比較</span>
        </button>
      </div>

      <div class="item-card-buttons flex items-center gap-2">
        <button
          type="button"
          data-pick-btn
          data-id="${escapeHtml(item.id)}"
          data-shop-id="${escapeHtml(item.shopId)}"
          data-shop-name="${escapeHtml(item.shopName)}"
          data-price="${item.price}"
          data-title="${escapeHtml(item.title)}"
          data-target-url="${escapeHtml(targetUrl)}"
          data-image-url="${escapeHtml(item.imageUrl ?? '')}"
          aria-pressed="${isPicked ? 'true' : 'false'}"
          class="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold transition-all cursor-pointer active:scale-[0.98] ${pickBtnCls}"
        >
          ${renderIconSvg(isPicked ? 'check' : 'plus', 'w-3.5 h-3.5')}
          <span>${isPicked ? '候補に追加済' : '候補に追加'}</span>
        </button>

        <a
          href="${escapeHtml(targetUrl)}"
          target="_blank"
          rel="nofollow sponsored noopener"
          class="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-brand hover:bg-brand-hover text-white text-xs font-bold transition-colors active:scale-[0.98]"
        >
          <span>楽天で見る</span>
          ${renderIconSvg('external-link', 'w-3.5 h-3.5 opacity-90')}
        </a>
      </div>
    </div>
  </div>
</article>`;
}
