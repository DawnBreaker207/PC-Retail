import {
  ApplicationConfig,
  ErrorHandler,
  LOCALE_ID,
  provideZonelessChangeDetection,
} from '@angular/core';
import {
  provideRouter,
  withComponentInputBinding,
  withViewTransitions,
  withPreloading,
} from '@angular/router';
import { registerLocaleData } from '@angular/common';
import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import {
  provideClientHydration,
  withEventReplay,
  withHttpTransferCacheOptions,
  withNoIncrementalHydration,
} from '@angular/platform-browser';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import vi from '@angular/common/locales/vi';
import { routes } from './app.routes';
import { SelectivePreloadStrategy } from '@core/router/selective-preload-strategy';
import { GlobalErrorHandler } from '@core/errors/global-error-handler';
import { authInterceptor } from '@core/interceptors/auth.interceptor';
import { retryInterceptor } from '@core/interceptors/retry.interceptor';
import { errorInterceptor } from '@core/interceptors/error.interceptor';
import { apiResInterceptor } from '@core/interceptors/api-res.interceptor';

registerLocaleData(vi);

export const appConfig: ApplicationConfig = {
  providers: [
    provideZonelessChangeDetection(),
    provideRouter(
      routes,
      withComponentInputBinding(),
      withViewTransitions(),
      withPreloading(SelectivePreloadStrategy),
    ),
    // Reuse SSR HTML + cache GET responses + replay events captured before hydration completes
    provideClientHydration(
      withHttpTransferCacheOptions({
        filter: (req) =>
          !req.url.includes('/inventory') &&
          !req.url.includes('/admin') &&
          !req.url.includes('/staff') &&
          !req.url.includes('/cart') &&
          !req.url.includes('/orders') &&
          !req.url.includes('/users'),
      }),
      withEventReplay(),
      withNoIncrementalHydration(),
    ),
    provideHttpClient(
      withFetch(),
      withInterceptors([authInterceptor, retryInterceptor, errorInterceptor, apiResInterceptor]),
    ),
    provideAnimationsAsync(),
    { provide: ErrorHandler, useClass: GlobalErrorHandler },
    { provide: LOCALE_ID, useValue: 'vi' },
  ],
};
