import { Injectable, inject, signal, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { BreakpointObserver, Breakpoints } from '@angular/cdk/layout';

/**
 * Enterprise Viewport Service
 * Leverages @angular/cdk/layout BreakpointObserver to provide reactive Signals
 * for responsive layout decisions (mobile, tablet, desktop) without direct window queries.
 */
@Injectable({
  providedIn: 'root',
})
export class ViewportService {
  private breakpointObserver = inject(BreakpointObserver);
  private platformId = inject(PLATFORM_ID);

  readonly isMobile = signal(false);
  readonly isTablet = signal(false);
  readonly isDesktop = signal(true);

  constructor() {
    if (isPlatformBrowser(this.platformId)) {
      // Mobile breakpoint: max-width 767.98px
      this.breakpointObserver
        .observe(['(max-width: 767.98px)'])
        .subscribe((state) => {
          this.isMobile.set(state.matches);
        });

      // Tablet breakpoint: min-width 768px and max-width 1023.98px
      this.breakpointObserver
        .observe(['(min-width: 768px) and (max-width: 1023.98px)'])
        .subscribe((state) => {
          this.isTablet.set(state.matches);
        });

      // Desktop breakpoint: min-width 1024px
      this.breakpointObserver
        .observe(['(min-width: 1024px)'])
        .subscribe((state) => {
          this.isDesktop.set(state.matches);
        });
    }
  }
}
