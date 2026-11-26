import { Component, ChangeDetectionStrategy, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AdminSidebarComponent } from './sidebar/admin-sidebar.component';
import { AdminNavbarComponent } from './navbar/admin-navbar.component';
import { CommandPaletteComponent } from '@shared/components/command-palette/command-palette.component';

@Component({
  selector: 'app-admin-layout',
  standalone: true,
  imports: [RouterOutlet, AdminSidebarComponent, AdminNavbarComponent, CommandPaletteComponent],
  templateUrl: './admin-layout.html',
  styleUrl: './admin-layout.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminLayout implements OnInit {
  private router = inject(Router);
  private activatedRoute = inject(ActivatedRoute);
  private destroyRef = inject(DestroyRef);

  isCollapsed = false;
  pageLabel = signal('Dashboard');

  private static readonly LABELS: Record<string, string> = {
    '': 'Dashboard',
    tasks: 'Công việc vận hành',
    account: 'Tài khoản của tôi',
    orders: 'Đơn hàng',
    'orders/:id': 'Chi tiết đơn hàng',
    returns: 'Trả hàng',
    'returns/:id': 'Chi tiết trả hàng',
    refunds: 'Hoàn tiền',
    warranty: 'Bảo hành',
    products: 'Sản phẩm',
    inventory: 'Kho hàng',
    categories: 'Danh mục',
    vouchers: 'Voucher',
    'flash-sales': 'Flash Sale',
    reviews: 'Đánh giá',
    users: 'Người dùng',
    stores: 'Cửa hàng',
    'audit-log': 'Audit Log',
    reports: 'Báo cáo doanh thu',
    purchasing: 'Mua hàng',
    stocktake: 'Kiểm kê kho',
  };

  ngOnInit() {
    this.updatePageLabel();
    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() => this.updatePageLabel());
  }

  toggleCollapse(collapsed: boolean) {
    this.isCollapsed = collapsed;
  }

  private updatePageLabel() {
    let route = this.activatedRoute.firstChild;
    while (route?.firstChild) {
      route = route.firstChild;
    }
    const path = route?.snapshot.routeConfig?.path ?? '';
    this.pageLabel.set(AdminLayout.LABELS[path] ?? 'Admin');
  }
}
