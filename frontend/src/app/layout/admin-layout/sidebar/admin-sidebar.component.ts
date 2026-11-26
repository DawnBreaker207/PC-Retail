import { Component, ChangeDetectionStrategy, inject, input, output, signal } from '@angular/core';
import { NgClass } from '@angular/common';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import { AdminWorkQueueService } from '@core/services/admin-work-queue.service';
import { HlmBadgeDirective } from '@shared/ui/badge';
import { HlmButtonDirective } from '@shared/ui/button';
import { HlmTooltipDirective } from '@shared/ui/tooltip';
import {
  LucideAngularModule,
  LayoutDashboard,
  ShoppingCart,
  RotateCcw,
  Package,
  Warehouse,
  Ticket,
  Users,
  ChevronsLeft,
  ChevronsRight,
  Zap,
  ClipboardList,
} from 'lucide-angular';

export interface AdminNavItem {
  label: string;
  icon: any;
  route: string;
  matchPrefixes?: string[];
  badgeKey?: 'returns' | 'orders';
}

export interface AdminNavSection {
  title: string;
  items: AdminNavItem[];
}

@Component({
  selector: 'app-admin-sidebar',
  standalone: true,
  imports: [
    NgClass,
    RouterLink,
    HlmBadgeDirective,
    HlmButtonDirective,
    HlmTooltipDirective,
    LucideAngularModule,
  ],
  templateUrl: './admin-sidebar.component.html',
  styleUrl: './admin-sidebar.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminSidebarComponent {
  readonly Zap = Zap;
  readonly ChevronsLeft = ChevronsLeft;
  readonly ChevronsRight = ChevronsRight;

  private authService = inject(AuthService);
  private workQueue = inject(AdminWorkQueueService);
  private router = inject(Router);

  isCollapsed = input<boolean>(false);
  triggerCollapsed = output<boolean>();

  private readonly currentUrl = signal(this.router.url);
  navSections: AdminNavSection[] = [];
  returnsPendingCount = signal(0);
  ordersPendingCount = signal(0);

  constructor() {
    this.router.events
      .pipe(
        filter((e): e is NavigationEnd => e instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe((e) => this.currentUrl.set(e.urlAfterRedirects));

    const role = this.authService.currentUser()?.systemRole;
    if (role === 'STAFF') {
      this.navSections = [
        {
          title: 'Vận hành',
          items: [
            { label: 'Tổng quan', icon: LayoutDashboard, route: '/admin', matchPrefixes: ['/admin/reports'] },
            { label: 'Công việc', icon: ClipboardList, route: '/admin/tasks', badgeKey: 'returns' },
            { label: 'Đơn hàng', icon: ShoppingCart, route: '/admin/orders', badgeKey: 'orders' },
            {
              label: 'Hậu mãi',
              icon: RotateCcw,
              route: '/admin/returns',
              matchPrefixes: ['/admin/returns', '/admin/refunds', '/admin/warranty'],
              badgeKey: 'returns',
            },
            {
              label: 'Kho & Kiểm kê',
              icon: Warehouse,
              route: '/admin/inventory',
              matchPrefixes: ['/admin/inventory', '/admin/stocktake'],
            },
          ],
        },
      ];
    } else {
      this.navSections = [
        {
          title: 'Kinh doanh',
          items: [
            { label: 'Tổng quan', icon: LayoutDashboard, route: '/admin', matchPrefixes: ['/admin/reports'] },
            { label: 'Công việc', icon: ClipboardList, route: '/admin/tasks', badgeKey: 'returns' },
            { label: 'Đơn hàng', icon: ShoppingCart, route: '/admin/orders', badgeKey: 'orders' },
            {
              label: 'Hậu mãi',
              icon: RotateCcw,
              route: '/admin/returns',
              matchPrefixes: ['/admin/returns', '/admin/refunds', '/admin/warranty'],
              badgeKey: 'returns',
            },
          ],
        },
        {
          title: 'Hàng hóa & Kho',
          items: [
            {
              label: 'Sản phẩm',
              icon: Package,
              route: '/admin/products',
              matchPrefixes: ['/admin/products', '/admin/categories', '/admin/reviews'],
            },
            {
              label: 'Kho & Mua hàng',
              icon: Warehouse,
              route: '/admin/inventory',
              matchPrefixes: ['/admin/inventory', '/admin/purchasing', '/admin/stocktake'],
            },
            {
              label: 'Khuyến mãi',
              icon: Ticket,
              route: '/admin/vouchers',
              matchPrefixes: ['/admin/vouchers', '/admin/flash-sales'],
            },
          ],
        },
        {
          title: 'Hệ thống',
          items: [
            {
              label: 'Hệ thống',
              icon: Users,
              route: '/admin/users',
              matchPrefixes: ['/admin/users', '/admin/stores', '/admin/audit-log'],
            },
          ],
        },
      ];
    }

    this.workQueue.getPendingReturnsCount().pipe(takeUntilDestroyed()).subscribe((c) => this.returnsPendingCount.set(c));
    this.workQueue.getPendingPaymentOrdersCount().pipe(takeUntilDestroyed()).subscribe((c) => this.ordersPendingCount.set(c));
  }

  isActive(item: AdminNavItem): boolean {
    const current = this.currentUrl().split('?')[0];
    if (item.route === '/admin') {
      return current === '/admin' || (item.matchPrefixes?.some((p) => current === p || current.startsWith(p + '/')) ?? false);
    }
    const prefixes = item.matchPrefixes?.length ? item.matchPrefixes : [item.route];
    return prefixes.some((p) => current === p || current.startsWith(p + '/'));
  }

  badgeCount(item: AdminNavItem): number {
    if (item.badgeKey === 'returns') return this.returnsPendingCount();
    if (item.badgeKey === 'orders') return this.ordersPendingCount();
    return 0;
  }

  toggleCollapse() {
    this.triggerCollapsed.emit(!this.isCollapsed());
  }
}
