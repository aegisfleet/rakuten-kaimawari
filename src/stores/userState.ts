import { atom } from 'nanostores';
import type { CatalogItem, PickedItem } from '../lib/types';

export const FAVORITES_STORAGE_KEY = 'rakuten-kaimawari-favorites-v1';
export const PICKS_STORAGE_KEY = 'rakuten-kaimawari-picks-v1';
export const EXTRA_STORAGE_KEY = 'rakuten-kaimawari-extra-v1';
export const COMPARE_STORAGE_KEY = 'rakuten-kaimawari-compare-v1';
export const MAX_COMPARE_ITEMS = 3;
export const KAIMAWARI_POINT_CAP = 7000;

export interface ExtraPlan {
  extraShops: number;
  extraAmount: number;
}

export const favoritesStore = atom<Record<string, true>>({});
export const picksStore = atom<Record<string, PickedItem>>({});
export const extraPlanStore = atom<ExtraPlan>({ extraShops: 0, extraAmount: 0 });
export const compareStore = atom<string[]>([]);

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

function sanitizeExtraPlan(plan: Partial<ExtraPlan> | null | undefined): ExtraPlan {
  const shops = Number(plan?.extraShops ?? 0);
  const amount = Number(plan?.extraAmount ?? 0);
  return {
    extraShops: Number.isFinite(shops) ? Math.max(0, Math.min(10, Math.floor(shops))) : 0,
    extraAmount: Number.isFinite(amount) ? Math.max(0, Math.floor(amount)) : 0,
  };
}

export function initStoresFromStorage(force = false): void {
  if (typeof window === 'undefined') return;
  if (initialized && !force) return;
  initialized = true;
  favoritesStore.set(readJson<Record<string, true>>(FAVORITES_STORAGE_KEY, {}));
  picksStore.set(readJson<Record<string, PickedItem>>(PICKS_STORAGE_KEY, {}));
  extraPlanStore.set(
    sanitizeExtraPlan(readJson<ExtraPlan>(EXTRA_STORAGE_KEY, { extraShops: 0, extraAmount: 0 }))
  );
  const rawCompare = readJson<string[]>(COMPARE_STORAGE_KEY, []);
  compareStore.set(
    Array.isArray(rawCompare)
      ? Array.from(new Set(rawCompare.filter((v) => typeof v === 'string'))).slice(0, MAX_COMPARE_ITEMS)
      : []
  );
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

export function restorePicksFromIds(items: CatalogItem[], ids: string[]): number {
  initStoresFromStorage();
  const itemMap = new Map(items.map((item) => [item.id, item]));
  const next: Record<string, PickedItem> = {};
  let count = 0;

  for (const id of ids) {
    const found = itemMap.get(id);
    if (!found) continue;
    next[found.id] = {
      id: found.id,
      shopId: found.shopId,
      shopName: found.shopName,
      price: found.price,
      title: found.title,
      targetUrl: found.shortUrl ?? found.affiliateUrl,
      imageUrl: found.imageUrl,
    };
    count += 1;
  }

  if (count > 0) {
    picksStore.set(next);
    writeJson(PICKS_STORAGE_KEY, next);
  }
  return count;
}

export function setExtraPlan(plan: Partial<ExtraPlan>): void {
  initStoresFromStorage();
  const sanitized = sanitizeExtraPlan(plan);
  extraPlanStore.set(sanitized);
  writeJson(EXTRA_STORAGE_KEY, sanitized);
}

export function toggleCompare(id: string): 'added' | 'removed' | 'full' {
  initStoresFromStorage();
  const current = compareStore.get();
  if (current.includes(id)) {
    const next = current.filter((v) => v !== id);
    compareStore.set(next);
    writeJson(COMPARE_STORAGE_KEY, next);
    return 'removed';
  }
  if (current.length >= MAX_COMPARE_ITEMS) {
    return 'full';
  }
  const next = [...current, id];
  compareStore.set(next);
  writeJson(COMPARE_STORAGE_KEY, next);
  return 'added';
}

export function removeCompare(id: string): void {
  initStoresFromStorage();
  const current = compareStore.get();
  if (!current.includes(id)) return;
  const next = current.filter((v) => v !== id);
  compareStore.set(next);
  writeJson(COMPARE_STORAGE_KEY, next);
}

export function clearCompare(): void {
  initStoresFromStorage();
  compareStore.set([]);
  writeJson(COMPARE_STORAGE_KEY, []);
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

export function calculateKaimawariStats() {
  const base = getStoreStats();
  const extra = extraPlanStore.get();
  const totalShops = Math.min(10, base.uniqueShops + extra.extraShops);
  const rawTotalShops = base.uniqueShops + extra.extraShops;
  const bonusPercent = Math.max(0, Math.min(9, totalShops - 1));
  const bonusRate = bonusPercent / 100;
  const totalAmount = base.totalPrice + extra.extraAmount;
  const rawPoints = Math.floor(totalAmount * bonusRate);
  const isCapped = rawPoints >= KAIMAWARI_POINT_CAP;
  const estimatedPoints = Math.min(KAIMAWARI_POINT_CAP, rawPoints);

  let nextTotalShops = totalShops;
  let marginalPoints = 0;
  let marginalNetCost = 1000;

  if (totalShops < 10) {
    nextTotalShops = totalShops + 1;
    const nextRate = Math.max(0, Math.min(9, nextTotalShops - 1)) / 100;
    const nextPoints = Math.min(
      KAIMAWARI_POINT_CAP,
      Math.floor((totalAmount + 1000) * nextRate)
    );
    marginalPoints = nextPoints - estimatedPoints;
    marginalNetCost = 1000 - marginalPoints;
  }

  return {
    ...base,
    extraShops: extra.extraShops,
    extraAmount: extra.extraAmount,
    totalShops,
    rawTotalShops,
    bonusPercent,
    bonusRate,
    totalAmount,
    estimatedPoints,
    isCapped,
    nextTotalShops,
    marginalPoints,
    marginalNetCost,
  };
}
