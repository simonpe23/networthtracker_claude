import type { AppData, DailyEntry, Snapshot, View } from '../types';
import { sum } from './calc';

const cache = new WeakMap<AppData, AppData>();

/**
 * The same data seen through the Portfolio view: only holdings ticked "In portfolio",
 * portfolio targets, portfolio snapshots, and each day with the members it had that day.
 * It has the normal shape, so every calculation, table and chart works on it unchanged.
 */
export function portfolioData(data: AppData): AppData {
  const hit = cache.get(data);
  if (hit) return hit;

  const holdings = data.holdings.filter((h) => h.kind === 'asset' && h.inPortfolio);
  const used = new Set(holdings.map((h) => h.categoryId));
  const anyTarget = data.categories.some((c) => c.portfolioTarget !== null);
  const categories = data.categories
    .filter((c) => used.has(c.id) || (c.portfolioTarget ?? 0) > 0)
    // Ticking a holding is an explicit choice, so "Count in allocation" does not apply here.
    .map((c) => ({ ...c, target: anyTarget ? (c.portfolioTarget ?? 0) : null, inAllocation: true }));

  // Days before the portfolio existed have no members recorded. They are left out, not estimated.
  const days = data.daily.filter((d) => d.portfolio !== undefined);
  const first = days.findIndex((d) => d.portfolio!.length > 0);
  const daily: DailyEntry[] = (first < 0 ? [] : days.slice(first)).map((d) => {
    const values = Object.fromEntries(d.portfolio!.filter((id) => id in d.values).map((id) => [id, d.values[id]]));
    const total = sum(Object.values(values));
    return { ...d, values, totalAssets: total, totalDebts: 0, netWorth: total };
  });
  const snapshots = data.snapshots.filter((s) => s.scope === 'portfolio');
  const removedHoldings = data.removedHoldings.filter(
    (r) => daily.some((d) => r.id in d.values) || snapshots.some((s) => s.holdings?.some((h) => h.holdingId === r.id)),
  );

  const out: AppData = { ...data, holdings, categories, daily, snapshots, removedHoldings };
  cache.set(data, out);
  return out;
}

const nwCache = new WeakMap<AppData, AppData>();

/** Net worth is everything; only its snapshot list leaves out portfolio snapshots. */
export function netWorthData(data: AppData): AppData {
  const hit = nwCache.get(data);
  if (hit) return hit;
  const snapshots: Snapshot[] = data.snapshots.filter((s) => s.scope !== 'portfolio');
  const out = snapshots.length === data.snapshots.length ? data : { ...data, snapshots };
  nwCache.set(data, out);
  return out;
}

export const viewData = (data: AppData, view: View) => (view === 'portfolio' ? portfolioData(data) : netWorthData(data));
