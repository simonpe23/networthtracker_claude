import { useSyncExternalStore } from 'react';
import type { AppData, View } from './types';
import { viewData } from './lib/portfolio';
import { STORAGE_KEY } from './lib/store';
import { useStore } from './state';

/** Which view is open, Net worth or Portfolio. Shared by every page and remembered per device. */
const KEY = `${STORAGE_KEY}.view`;
const listeners = new Set<() => void>();

function read(): View {
  try {
    return localStorage.getItem(KEY) === 'portfolio' ? 'portfolio' : 'netWorth';
  } catch {
    return 'netWorth';
  }
}

let current = read();

export function setView(view: View) {
  current = view;
  try {
    localStorage.setItem(KEY, view);
  } catch {
    /* the choice simply resets next visit */
  }
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export const useView = (): View => useSyncExternalStore(subscribe, () => current);

/** The store, with `data` narrowed to the open view. `all` is always the complete data. */
export function useViewStore() {
  const store = useStore();
  const view = useView();
  const all: AppData = store.data;
  return { ...store, data: viewData(all, view), all, view, isPortfolio: view === 'portfolio' };
}
