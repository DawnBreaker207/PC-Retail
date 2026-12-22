import { Injectable } from '@angular/core';
import { PreloadingStrategy, Route } from '@angular/router';
import { Observable, of } from 'rxjs';

/**
 * Enterprise Selective Preload Strategy
 * Preloads lazily loaded feature modules if:
 * 1. The route defines `data: { preload: true }`
 * 2. User device does not have 'Save-Data' enabled (Network Information API)
 * 3. Connection is not slow (e.g., 2g/slow-2g)
 */
interface NetworkInfo {
  saveData?: boolean;
  effectiveType?: string;
}

@Injectable({
  providedIn: 'root',
})
export class SelectivePreloadStrategy implements PreloadingStrategy {
  preload(route: Route, load: () => Observable<unknown>): Observable<unknown> {
    // Check if network connection has Save-Data or slow connection
    if (typeof navigator !== 'undefined') {
      const connection = (navigator as Navigator & { connection?: NetworkInfo }).connection;
      if (connection) {
        if (connection.saveData) {
          return of(null);
        }
        const effectiveType = connection.effectiveType;
        if (effectiveType === '2g' || effectiveType === 'slow-2g') {
          return of(null);
        }
      }
    }

    // Only preload routes marked explicitly with data.preload === true
    if (route.data && route.data['preload'] === true) {
      return load();
    }

    return of(null);
  }
}
