import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import { AdminWorkQueueService } from '@core/services/admin-work-queue.service';
import { HlmBadgeDirective } from '@shared/ui/badge';

export interface AdminSectionTab {
  path: string;
  label: string;
  roles?: string[];
  badgeKey?: 'returns' | 'orders';
}

@Component({
  selector: 'app-admin-section-tabs',
  standalone: true,
  imports: [RouterLink, RouterOutlet, HlmBadgeDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-5">
      <div class="flex items-center justify-between gap-3">
        <nav
          aria-label="Chuyển mục con"
          class="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-200/75 dark:bg-slate-800/75 border border-border/60 dark:border-border-dark/80 overflow-x-auto max-w-full"
        >
          @for (tab of visibleTabs(); track tab.path) {
            <a
              [routerLink]="tab.path"
              [attr.aria-current]="isTabActive(tab.path) ? 'page' : null"
              class="inline-flex items-center gap-2 whitespace-nowrap rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all duration-150"
              [class]="
                isTabActive(tab.path)
                  ? 'bg-surface dark:bg-surface-dark text-ink dark:text-ink-dark shadow-xs ring-1 ring-black/5 dark:ring-white/10'
                  : 'text-muted dark:text-muted-dark hover:text-ink dark:hover:text-ink-dark hover:bg-white/40 dark:hover:bg-white/5'
              "
            >
              @if (isTabActive(tab.path)) {
                <span class="w-1.5 h-1.5 rounded-full bg-primary shrink-0"></span>
              }
              <span>{{ tab.label }}</span>
              @if (tab.badgeKey === 'returns' && returnsPendingCount() > 0) {
                <span
                  hlmBadge
                  variant="destructive"
                  class="text-[10px] font-bold px-1.5 py-0 h-4 min-w-[16px] flex items-center justify-center rounded-full text-white"
                >
                  {{ returnsPendingCount() }}
                </span>
              }
            </a>
          }
        </nav>
      </div>

      <router-outlet />
    </div>
  `,
})
export class AdminSectionTabsComponent {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private authService = inject(AuthService);
  private workQueue = inject(AdminWorkQueueService);

  private readonly currentUrl = signal(this.router.url);
  private readonly allTabs: AdminSectionTab[] = (this.route.snapshot.data['tabs'] as AdminSectionTab[]) ?? [];
  readonly returnsPendingCount = signal(0);

  readonly visibleTabs = computed(() => {
    const role = this.authService.currentUser()?.systemRole;
    return this.allTabs.filter((tab) => !tab.roles || (role && tab.roles.includes(role)));
  });

  constructor() {
    this.router.events
      .pipe(
        filter((e): e is NavigationEnd => e instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe((e) => this.currentUrl.set(e.urlAfterRedirects));

    if (this.allTabs.some((t) => t.badgeKey === 'returns')) {
      this.workQueue
        .getPendingReturnsCount()
        .pipe(takeUntilDestroyed())
        .subscribe((c) => this.returnsPendingCount.set(c));
    }
  }

  isTabActive(tabPath: string): boolean {
    const path = this.currentUrl().split('?')[0];
    if (tabPath === '/admin') {
      return path === '/admin';
    }
    return path === tabPath || path.startsWith(tabPath + '/');
  }
}
