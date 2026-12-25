import { renderIconSvg } from './icons';
import {
  favoritesStore,
  picksStore,
  compareStore,
  toggleFavorite,
  togglePick,
  toggleCompare,
  initStoresFromStorage,
  MAX_COMPARE_ITEMS,
} from '../stores/userState';

let listenersBound = false;
let toastTimer: number | undefined;

export function showToast(message: string, duration = 2600): void {
  if (typeof document === 'undefined') return;
  let el = document.getElementById('rk-toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'rk-toast';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    el.className =
      'fixed left-1/2 -translate-x-1/2 bottom-20 z-[70] px-4 py-2 rounded-full bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-bold shadow-xl border border-stone-700/60 dark:border-zinc-300 pointer-events-none transition-all duration-200 opacity-0 translate-y-2 whitespace-nowrap max-w-[92vw] truncate';
    document.body.appendChild(el);
  }
  el.textContent = message;
  el.classList.remove('opacity-0', 'translate-y-2');
  el.classList.add('opacity-100', 'translate-y-0');

  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    el?.classList.add('opacity-0', 'translate-y-2');
    el?.classList.remove('opacity-100', 'translate-y-0');
  }, duration);
}

export function syncActionButtons(root: ParentNode = document): void {
  const favs = favoritesStore.get();
  const picks = picksStore.get();
  const compareIds = compareStore.get();

  root.querySelectorAll<HTMLButtonElement>('[data-fav-btn]').forEach((btn) => {
    const id = btn.dataset.itemId ?? '';
    const active = Boolean(favs[id]);
    const isLarge = btn.dataset.favStyle === 'pill';

    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    btn.setAttribute('aria-label', active ? 'お気に入りから外す' : 'お気に入りに追加');

    if (isLarge) {
      btn.className = `inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border text-sm font-bold transition-all cursor-pointer active:scale-[0.98] ${
        active
          ? 'bg-rose-500 text-white border-rose-500 hover:bg-rose-600'
          : 'bg-surface text-ink border-border-strong hover:bg-surface-subtle'
      }`;
      btn.innerHTML = `${renderIconSvg('heart', 'w-4 h-4', active)}<span>${active ? 'お気に入り済' : 'お気に入り'}</span>`;
    } else {
      btn.className = `absolute top-2.5 right-2.5 w-8 h-8 rounded-full border inline-flex items-center justify-center transition-all cursor-pointer active:scale-90 ${
        active
          ? 'bg-rose-500 text-white border-rose-500 shadow-sm'
          : 'bg-white/95 text-stone-500 border-stone-200 hover:text-rose-500 hover:border-rose-300 dark:bg-zinc-900/90 dark:text-zinc-300 dark:border-zinc-700'
      }`;
      btn.innerHTML = renderIconSvg('heart', 'w-4 h-4', active);
    }
  });

  root.querySelectorAll<HTMLButtonElement>('[data-pick-btn]').forEach((btn) => {
    const id = btn.dataset.id ?? '';
    const active = Boolean(picks[id]);
    const style = btn.dataset.pickStyle ?? 'default';

    btn.setAttribute('aria-pressed', active ? 'true' : 'false');

    if (style === 'large') {
      btn.className = `flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border text-sm font-bold transition-all cursor-pointer active:scale-[0.98] ${
        active
          ? 'bg-stone-900 text-white border-stone-900 dark:bg-zinc-100 dark:text-zinc-900 dark:border-zinc-100'
          : 'bg-surface text-ink border-border-strong hover:bg-surface-subtle'
      }`;
      btn.innerHTML = `${renderIconSvg(active ? 'check' : 'plus', 'w-4 h-4')}<span>${active ? '買いまわり候補に追加済' : '買いまわり候補に追加'}</span>`;
    } else if (style === 'compact') {
      btn.className = `px-2.5 py-1.5 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1 transition-all cursor-pointer shrink-0 active:scale-[0.98] ${
        active
          ? 'bg-stone-900 text-white border-stone-900 dark:bg-zinc-100 dark:text-zinc-900 dark:border-zinc-100'
          : 'bg-surface text-ink border-border-strong hover:bg-surface-subtle'
      }`;
      btn.innerHTML = `${renderIconSvg(active ? 'check' : 'plus', 'w-3 h-3')}<span>${active ? '追加済' : '追加'}</span>`;
    } else {
      btn.className = `flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold transition-all cursor-pointer active:scale-[0.98] ${
        active
          ? 'bg-stone-900 text-white border-stone-900 dark:bg-zinc-100 dark:text-zinc-900 dark:border-zinc-100'
          : 'bg-surface text-ink border-border-strong hover:bg-surface-subtle'
      }`;
      btn.innerHTML = `${renderIconSvg(active ? 'check' : 'plus', 'w-3.5 h-3.5')}<span>${active ? '候補に追加済' : '候補に追加'}</span>`;
    }
  });

  root.querySelectorAll<HTMLButtonElement>('[data-compare-btn]').forEach((btn) => {
    const id = btn.dataset.itemId ?? '';
    const active = compareIds.includes(id);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    btn.setAttribute('aria-label', active ? '比較リストから外す' : '比較リストに追加');
    btn.className = `shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-semibold transition-colors cursor-pointer ${
      active
        ? 'bg-blue-600 text-white border-blue-600 dark:bg-blue-500 dark:border-blue-500'
        : 'bg-surface text-ink-muted border-border hover:text-ink hover:border-border-strong'
    }`;
    btn.innerHTML = `${renderIconSvg(active ? 'check' : 'scale', 'w-3 h-3')}<span>${active ? '比較中' : '比較'}</span>`;
  });
}

export function bindGlobalActionDelegation(): void {
  initStoresFromStorage();
  if (listenersBound) return;
  listenersBound = true;

  document.addEventListener('click', (e) => {
    const target = e.target as HTMLElement | null;
    if (!target) return;

    const favBtn = target.closest<HTMLButtonElement>('[data-fav-btn]');
    if (favBtn) {
      e.preventDefault();
      e.stopPropagation();
      const id = favBtn.dataset.itemId ?? '';
      if (id) toggleFavorite(id);
      return;
    }

    const compareBtn = target.closest<HTMLButtonElement>('[data-compare-btn]');
    if (compareBtn) {
      e.preventDefault();
      e.stopPropagation();
      const id = compareBtn.dataset.itemId ?? '';
      if (!id) return;
      const result = toggleCompare(id);
      if (result === 'full') {
        showToast(`比較は最大${MAX_COMPARE_ITEMS}商品まで選択できます`);
      } else if (result === 'added') {
        showToast(`比較リストに追加しました（${compareStore.get().length}/${MAX_COMPARE_ITEMS}）`);
      }
      return;
    }

    const pickBtn = target.closest<HTMLButtonElement>('[data-pick-btn]');
    if (pickBtn) {
      e.preventDefault();
      e.stopPropagation();
      const id = pickBtn.dataset.id ?? '';
      if (!id) return;
      togglePick({
        id,
        shopId: pickBtn.dataset.shopId ?? id,
        shopName: pickBtn.dataset.shopName ?? '',
        price: Number(pickBtn.dataset.price ?? 0),
        title: pickBtn.dataset.title ?? '',
        targetUrl: pickBtn.dataset.targetUrl ?? '#',
        imageUrl: pickBtn.dataset.imageUrl || undefined,
      });
    }
  });

  favoritesStore.subscribe(() => syncActionButtons(document));
  picksStore.subscribe(() => syncActionButtons(document));
  compareStore.subscribe(() => syncActionButtons(document));
}
