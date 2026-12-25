import { atom } from 'nanostores';
import type { PickedItem } from '../lib/types';

export const FAVORITES_STORAGE_KEY = 'rakuten-kaimawari-favorites-v1';
export const PICKS_STORAGE_KEY = 'rakuten-kaimawari-picks-v1';

export const favoritesStore = atom<Record<string, true>>({});
export const picksStore = atom<Record<string, PickedItem>>({});

let initialized = false;

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage errors
  }
}

export function initStoresFromStorage(force = false): void {
  if (typeof window === 'undefined') return;
  if (initialized && !force) return;
  initialized = true;
  favoritesStore.set(readJson<Record<string, true>>(FAVORITES_STORAGE_KEY, {}));
  picksStore.set(readJson<Record<string, PickedItem>>(PICKS_STORAGE_KEY, {}));
}

export function isFavorite(id: string): boolean {
  return Boolean(favoritesStore.get()[id]);
}

export function toggleFavorite(id: string): boolean {
  initStoresFromStorage();
  const current = { ...favoritesStore.get() };
  let added = false;
  if (current[id]) {
    delete current[id];
  } else {
    current[id] = true;
    added = true;
  }
  favoritesStore.set(current);
  writeJson(FAVORITES_STORAGE_KEY, current);
  return added;
}

export function clearFavorites(): void {
  initStoresFromStorage();
  favoritesStore.set({});
  writeJson(FAVORITES_STORAGE_KEY, {});
}

export function isPicked(id: string): boolean {
  return Boolean(picksStore.get()[id]);
}

export function togglePick(item: PickedItem): boolean {
  initStoresFromStorage();
  const current = { ...picksStore.get() };
  let added = false;
  if (current[item.id]) {
    delete current[item.id];
  } else {
    current[item.id] = item;
    added = true;
  }
  picksStore.set(current);
  writeJson(PICKS_STORAGE_KEY, current);
  return added;
}

export function removePick(id: string): void {
  initStoresFromStorage();
  const current = { ...picksStore.get() };
  if (current[id]) {
    delete current[id];
    picksStore.set(current);
    writeJson(PICKS_STORAGE_KEY, current);
  }
}

export function clearPicks(): void {
  initStoresFromStorage();
  picksStore.set({});
  writeJson(PICKS_STORAGE_KEY, {});
}

export function getStoreStats() {
  const list = Object.values(picksStore.get());
  const shopCounts = new Map<string, number>();
  let totalPrice = 0;

  for (const item of list) {
    totalPrice += item.price;
    shopCounts.set(item.shopId, (shopCounts.get(item.shopId) ?? 0) + 1);
  }

  const uniqueShops = shopCounts.size;
  const duplicateShopIds = new Set<string>();
  for (const [shopId, count] of shopCounts.entries()) {
    if (count > 1) duplicateShopIds.add(shopId);
  }

  return {
    picks: list,
    itemCount: list.length,
    uniqueShops,
    totalPrice,
    duplicateShopIds,
    hasDuplicates: duplicateShopIds.size > 0,
    favoriteCount: Object.keys(favoritesStore.get()).length,
  };
}
