import { computed, inject, signal, type Signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, type Params } from '@angular/router';
import { map } from 'rxjs';

export type UrlFilterDef<T> =
  | { type: 'string'; defaultValue: T; param?: string }
  | { type: 'number'; defaultValue: number; min?: number; max?: number; param?: string }
  | { type: 'boolean'; defaultValue: boolean; param?: string };

export const urlString = <T extends string = string>(
  defaultValue: NoInfer<T> = '' as T,
  param?: string,
): { readonly type: 'string'; readonly defaultValue: T; readonly param?: string } => ({
  type: 'string',
  defaultValue,
  param,
});

export const urlNumber = (
  defaultValue = 0,
  opts?: { min?: number; max?: number; param?: string },
) => ({ type: 'number', defaultValue, min: opts?.min, max: opts?.max, param: opts?.param }) as const;

export const urlBoolean = (defaultValue = false, param?: string) =>
  ({ type: 'boolean', defaultValue, param }) as const;

export type InferFilterType<D> = D extends { type: 'string'; defaultValue: infer T }
  ? T
  : D extends { type: 'number' }
    ? number
    : D extends { type: 'boolean' }
      ? boolean
      : never;

export type UrlFilterValues<T extends Record<string, UrlFilterDef<unknown>>> = {
  [K in keyof T]: InferFilterType<T[K]>;
};

export type UrlFilterSignals<T extends Record<string, UrlFilterDef<unknown>>> = {
  [K in keyof T]: Signal<InferFilterType<T[K]>>;
};

export interface UrlFiltersHandle<T extends Record<string, UrlFilterDef<unknown>>> {
  readonly filters: UrlFilterSignals<T>;
  readonly values: Signal<UrlFilterValues<T>>;
  patch: (
    partial: Partial<UrlFilterValues<T>>,
    options?: { resetPage?: boolean; replaceUrl?: boolean },
  ) => void;
  reset: (options?: { replaceUrl?: boolean }) => void;
}

function parseFilterValue<D extends UrlFilterDef<unknown>>(
  raw: string | null,
  def: D,
): InferFilterType<D> {
  if (raw === null || raw === '') {
    return def.defaultValue as InferFilterType<D>;
  }
  if (def.type === 'number') {
    const n = Number(raw);
    if (!Number.isFinite(n)) return def.defaultValue as InferFilterType<D>;
    if (def.min !== undefined && n < def.min) return def.defaultValue as InferFilterType<D>;
    if (def.max !== undefined && n > def.max) return def.defaultValue as InferFilterType<D>;
    return n as InferFilterType<D>;
  }
  if (def.type === 'boolean') {
    return (raw === 'true' || raw === '1') as InferFilterType<D>;
  }
  return raw as InferFilterType<D>;
}

/**
 * Typed URL query-parameter filter composable.
 * Syncs signals with ActivatedRoute.queryParamMap, omits default/empty values
 * from URLs, and resets pagination when non-page filters change.
 */
export function injectUrlFilters<T extends Record<string, UrlFilterDef<unknown>>>(
  defs: T,
  options: { pageKey?: keyof T & string } = {},
): UrlFiltersHandle<T> {
  const route = inject(ActivatedRoute);
  const router = inject(Router);
  const pageKey = options.pageKey ?? ('page' as keyof T & string);
  const optimistic = signal<Partial<UrlFilterValues<T>>>({});
  const paramMap = toSignal(
    route.queryParamMap.pipe(
      map((pm) => {
        optimistic.set({});
        return pm;
      }),
    ),
    { initialValue: route.snapshot.queryParamMap },
  );

  const filters = {} as UrlFilterSignals<T>;
  for (const key of Object.keys(defs) as (keyof T & string)[]) {
    const def = defs[key];
    const paramName = def.param ?? key;
    filters[key] = computed(() => {
      const ov = optimistic();
      if (key in ov) {
        return ov[key] as InferFilterType<T[typeof key]>;
      }
      return parseFilterValue(paramMap().get(paramName), def);
    });
  }

  const values = computed(() => {
    const out = {} as UrlFilterValues<T>;
    for (const key of Object.keys(defs) as (keyof T & string)[]) {
      out[key] = filters[key]();
    }
    return out;
  });

  const patch = (
    partial: Partial<UrlFilterValues<T>>,
    patchOptions: { resetPage?: boolean; replaceUrl?: boolean } = {},
  ): void => {
    const queryParams: Params = {};
    const nextOptimistic: Partial<UrlFilterValues<T>> = { ...optimistic() };
    for (const [key, val] of Object.entries(partial)) {
      const def = defs[key];
      if (!def) continue;
      const paramName = def.param ?? key;
      const isDefault =
        val === undefined || val === null || val === '' || val === def.defaultValue;
      queryParams[paramName] = isDefault ? null : val;
      (nextOptimistic as Record<string, unknown>)[key] =
        val === undefined || val === null ? def.defaultValue : val;
    }
    if (patchOptions.resetPage !== false && pageKey in defs && !(pageKey in partial)) {
      const pageParam = defs[pageKey].param ?? pageKey;
      queryParams[pageParam] = null;
      (nextOptimistic as Record<string, unknown>)[pageKey] = defs[pageKey].defaultValue;
    }
    optimistic.set(nextOptimistic);
    void router.navigate([], {
      relativeTo: route,
      queryParams,
      queryParamsHandling: 'merge',
      replaceUrl: patchOptions.replaceUrl ?? true,
    });
  };

  const reset = (resetOptions: { replaceUrl?: boolean } = {}): void => {
    const queryParams: Params = {};
    const nextOptimistic: Partial<UrlFilterValues<T>> = {};
    for (const key of Object.keys(defs) as (keyof T & string)[]) {
      const paramName = defs[key].param ?? key;
      queryParams[paramName] = null;
      (nextOptimistic as Record<string, unknown>)[key] = defs[key].defaultValue;
    }
    optimistic.set(nextOptimistic);
    void router.navigate([], {
      relativeTo: route,
      queryParams,
      queryParamsHandling: 'merge',
      replaceUrl: resetOptions.replaceUrl ?? true,
    });
  };

  return { filters, values, patch, reset };
}
