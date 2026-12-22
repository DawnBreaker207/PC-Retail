import { computed } from '@angular/core';
import { patchState, signalStoreFeature, withComputed, withMethods, withState } from '@ngrx/signals';

export interface PaginationState {
  page: number;
  size: number;
  totalItems: number;
}

/**
 * Reusable SignalStore pagination trait with `maxPageSize <= 100` guard.
 */
export function withPagination(defaultSize = 20) {
  return signalStoreFeature(
    withState<PaginationState>({
      page: 0,
      size: defaultSize,
      totalItems: 0,
    }),
    withComputed(({ page, size, totalItems }) => ({
      totalPages: computed(() => Math.max(1, Math.ceil(totalItems() / Math.max(1, size())))),
      hasNextPage: computed(() => (page() + 1) * size() < totalItems()),
      hasPrevPage: computed(() => page() > 0),
    })),
    withMethods((store) => ({
      setPage(page: number): void {
        patchState(store, { page: Math.max(0, page) });
      },
      setSize(size: number): void {
        patchState(store, { size: Math.min(100, Math.max(1, size)), page: 0 });
      },
      setTotalItems(totalItems: number): void {
        patchState(store, { totalItems: Math.max(0, totalItems) });
      },
      resetPage(): void {
        patchState(store, { page: 0 });
      },
    })),
  );
}
