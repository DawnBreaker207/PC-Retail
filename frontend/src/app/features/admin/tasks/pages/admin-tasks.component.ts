import { Component, ChangeDetectionStrategy, DestroyRef, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { forkJoin, catchError, of, map } from 'rxjs';
import {
  LucideAngularModule,
  ClipboardList,
  ShoppingCart,
  RotateCcw,
  AlertTriangle,
  RefreshCw,
  ArrowRight,
  CheckCircle2,
  Warehouse,
} from 'lucide-angular';
import { AdminWorkQueueService } from '@core/services/admin-work-queue.service';
import { ApiEndpoints } from '@core/api/api.endpoints';
import { AdminReturnRequest, Order } from '@core/models/common.model';
import { CurrencyFormatPipe } from '@shared/pipes/currency-format.pipe';
import { HlmButtonDirective } from '@shared/ui/button';
import { HlmBadgeDirective } from '@shared/ui/badge';
import {
  HlmTableDirective,
  HlmTableHeaderDirective,
  HlmTableBodyDirective,
  HlmTableRowDirective,
  HlmTableHeadDirective,
  HlmTableCellDirective,
} from '@shared/ui/table';

type TaskCategory = 'ALL' | 'ORDER' | 'RETURN' | 'STOCK';

interface OpsTaskItem {
  key: string;
  category: 'ORDER' | 'RETURN' | 'STOCK';
  code: string;
  title: string;
  subtitle: string;
  priority: 'HIGH' | 'MEDIUM';
  actionLabel: string;
  route: string;
}

interface LowStockRow {
  skuId: number;
  name: string;
  stock: number;
}

@Component({
  selector: 'app-admin-tasks',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    LucideAngularModule,
    HlmButtonDirective,
    HlmBadgeDirective,
    HlmTableDirective,
    HlmTableHeaderDirective,
    HlmTableBodyDirective,
    HlmTableRowDirective,
    HlmTableHeadDirective,
    HlmTableCellDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-6 animate-fade-in">
      <!-- Header -->
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 class="text-2xl font-bold tracking-tight text-ink dark:text-ink-dark flex items-center gap-2">
            <lucide-angular [img]="ClipboardList" class="w-6 h-6 text-primary" />
            <span>Công việc vận hành</span>
          </h1>
          <p class="text-sm text-muted dark:text-muted-dark mt-1">
            Danh sách đầu việc cần xử lý trong ca: xác nhận đơn, duyệt đổi trả và bổ sung tồn kho
          </p>
        </div>

        <div class="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            hlmBtn
            variant="outline"
            size="sm"
            (click)="loadTasks()"
            [disabled]="loading()"
            class="h-9 px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <lucide-angular [img]="RefreshCw" class="w-3.5 h-3.5" [class.animate-spin]="loading()" />
            <span>Làm mới</span>
          </button>
          <a
            routerLink="/admin/inventory"
            hlmBtn
            variant="default"
            size="sm"
            class="h-9 px-3.5 rounded-xl text-xs font-semibold text-white flex items-center gap-1.5"
          >
            <lucide-angular [img]="Warehouse" class="w-3.5 h-3.5" />
            <span>Mở sơ đồ kho</span>
          </a>
        </div>
      </div>

      <!-- 3 Task Summary Cards -->
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <button
          type="button"
          (click)="activeFilter.set(activeFilter() === 'ORDER' ? 'ALL' : 'ORDER')"
          class="text-left rounded-2xl bg-surface dark:bg-surface-dark border p-5 shadow-xs hover:shadow-md transition-all cursor-pointer"
          [ngClass]="activeFilter() === 'ORDER' ? 'border-blue-500 ring-2 ring-blue-500/20' : 'border-border/80 dark:border-border-dark'"
        >
          <div class="flex items-center justify-between text-xs font-semibold text-muted dark:text-muted-dark mb-2">
            <span>Đơn chờ xác nhận / thanh toán</span>
            <div class="w-9 h-9 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <lucide-angular [img]="ShoppingCart" class="w-4.5 h-4.5" />
            </div>
          </div>
          <div class="text-2xl font-black font-mono tabular-nums text-ink dark:text-ink-dark">
            {{ pendingOrders().length }} <span class="text-xs font-sans font-semibold text-muted">việc</span>
          </div>
        </button>

        <button
          type="button"
          (click)="activeFilter.set(activeFilter() === 'RETURN' ? 'ALL' : 'RETURN')"
          class="text-left rounded-2xl bg-surface dark:bg-surface-dark border p-5 shadow-xs hover:shadow-md transition-all cursor-pointer"
          [ngClass]="activeFilter() === 'RETURN' ? 'border-amber-500 ring-2 ring-amber-500/20' : 'border-border/80 dark:border-border-dark'"
        >
          <div class="flex items-center justify-between text-xs font-semibold text-muted dark:text-muted-dark mb-2">
            <span>Yêu cầu đổi trả chờ duyệt</span>
            <div class="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <lucide-angular [img]="RotateCcw" class="w-4.5 h-4.5" />
            </div>
          </div>
          <div class="text-2xl font-black font-mono tabular-nums text-ink dark:text-ink-dark">
            {{ pendingReturns().length }} <span class="text-xs font-sans font-semibold text-muted">việc</span>
          </div>
        </button>

        <button
          type="button"
          (click)="activeFilter.set(activeFilter() === 'STOCK' ? 'ALL' : 'STOCK')"
          class="text-left rounded-2xl bg-surface dark:bg-surface-dark border p-5 shadow-xs hover:shadow-md transition-all cursor-pointer"
          [ngClass]="activeFilter() === 'STOCK' ? 'border-rose-500 ring-2 ring-rose-500/20' : 'border-border/80 dark:border-border-dark'"
        >
          <div class="flex items-center justify-between text-xs font-semibold text-muted dark:text-muted-dark mb-2">
            <span>Cảnh báo tồn kho thấp (&lt; 5)</span>
            <div class="w-9 h-9 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center">
              <lucide-angular [img]="AlertTriangle" class="w-4.5 h-4.5" />
            </div>
          </div>
          <div class="text-2xl font-black font-mono tabular-nums text-ink dark:text-ink-dark">
            {{ lowStockItems().length }} <span class="text-xs font-sans font-semibold text-muted">SKU</span>
          </div>
        </button>
      </div>

      <!-- Filter Pills -->
      <div class="flex flex-wrap items-center gap-2">
        <button hlmBtn [variant]="activeFilter() === 'ALL' ? 'default' : 'outline'" size="sm" (click)="activeFilter.set('ALL')" class="h-8 px-3.5 rounded-xl text-xs" [class.text-white]="activeFilter() === 'ALL'">
          Tất cả ({{ allTasks().length }})
        </button>
        <button hlmBtn [variant]="activeFilter() === 'ORDER' ? 'default' : 'outline'" size="sm" (click)="activeFilter.set('ORDER')" class="h-8 px-3.5 rounded-xl text-xs" [class.text-white]="activeFilter() === 'ORDER'">
          Đơn hàng ({{ pendingOrders().length }})
        </button>
        <button hlmBtn [variant]="activeFilter() === 'RETURN' ? 'default' : 'outline'" size="sm" (click)="activeFilter.set('RETURN')" class="h-8 px-3.5 rounded-xl text-xs" [class.text-white]="activeFilter() === 'RETURN'">
          Đổi trả ({{ pendingReturns().length }})
        </button>
        <button hlmBtn [variant]="activeFilter() === 'STOCK' ? 'default' : 'outline'" size="sm" (click)="activeFilter.set('STOCK')" class="h-8 px-3.5 rounded-xl text-xs" [class.text-white]="activeFilter() === 'STOCK'">
          Tồn kho thấp ({{ lowStockItems().length }})
        </button>
      </div>

      <!-- Unified Task Queue Table -->
      <div class="rounded-2xl border border-border/80 dark:border-border-dark bg-surface dark:bg-surface-dark overflow-hidden shadow-xs">
        <div class="overflow-x-auto">
          <table hlmTable class="w-full text-xs">
            <thead hlmTableHeader>
              <tr hlmTableRow>
                <th hlmTableHead class="w-28">Mã việc</th>
                <th hlmTableHead class="w-36">Phân loại</th>
                <th hlmTableHead>Nội dung cần xử lý</th>
                <th hlmTableHead class="w-28 text-center">Ưu tiên</th>
                <th hlmTableHead class="w-36 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody hlmTableBody>
              @for (task of filteredTasks(); track task.key) {
                <tr hlmTableRow>
                  <td hlmTableCell class="font-mono tabular-nums font-bold text-primary">{{ task.code }}</td>
                  <td hlmTableCell>
                    <span
                      hlmBadge
                      variant="outline"
                      class="text-xs font-semibold px-2.5 py-0.5 rounded-full"
                      [ngClass]="{
                        'border-blue-400 bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-400': task.category === 'ORDER',
                        'border-amber-400 bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400': task.category === 'RETURN',
                        'border-rose-400 bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400': task.category === 'STOCK'
                      }"
                    >
                      {{ task.category === 'ORDER' ? 'Đơn hàng' : task.category === 'RETURN' ? 'Đổi trả' : 'Kho hàng' }}
                    </span>
                  </td>
                  <td hlmTableCell>
                    <div class="font-semibold text-ink dark:text-ink-dark">{{ task.title }}</div>
                    <div class="text-xs text-muted dark:text-muted-dark mt-0.5">{{ task.subtitle }}</div>
                  </td>
                  <td hlmTableCell class="text-center">
                    <span
                      hlmBadge
                      [variant]="task.priority === 'HIGH' ? 'destructive' : 'secondary'"
                      class="text-xs font-bold"
                      [class.text-white]="task.priority === 'HIGH'"
                    >
                      {{ task.priority === 'HIGH' ? 'Gấp' : 'Bình thường' }}
                    </span>
                  </td>
                  <td hlmTableCell class="text-right">
                    <a
                      [routerLink]="task.route"
                      hlmBtn
                      variant="outline"
                      size="sm"
                      class="h-7 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1 hover:border-primary hover:text-primary"
                    >
                      <span>{{ task.actionLabel }}</span>
                      <lucide-angular [img]="ArrowRight" class="w-3 h-3" />
                    </a>
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="5" class="py-12 text-center text-muted dark:text-muted-dark">
                    <div class="inline-flex flex-col items-center gap-2">
                      <lucide-angular [img]="CheckCircle2" class="w-8 h-8 text-emerald-500" />
                      <span class="text-xs font-medium">Không còn công việc tồn đọng trong mục này.</span>
                    </div>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `,
})
export class AdminTasksComponent {
  readonly ClipboardList = ClipboardList;
  readonly ShoppingCart = ShoppingCart;
  readonly RotateCcw = RotateCcw;
  readonly AlertTriangle = AlertTriangle;
  readonly RefreshCw = RefreshCw;
  readonly ArrowRight = ArrowRight;
  readonly CheckCircle2 = CheckCircle2;
  readonly Warehouse = Warehouse;

  private http = inject(HttpClient);
  private destroyRef = inject(DestroyRef);
  private workQueue = inject(AdminWorkQueueService);
  private currencyPipe = new CurrencyFormatPipe();

  loading = signal(false);
  activeFilter = signal<TaskCategory>('ALL');
  pendingOrders = signal<Order[]>([]);
  pendingReturns = signal<AdminReturnRequest[]>([]);
  lowStockItems = signal<LowStockRow[]>([]);

  allTasks = computed<OpsTaskItem[]>(() => {
    const orderTasks: OpsTaskItem[] = this.pendingOrders().map((o) => ({
      key: `order-${o.id}`,
      category: 'ORDER',
      code: `#ORD-${o.id}`,
      title: `Đơn chờ xử lý — ${o.shippingAddress?.fullName || 'Khách vãng lai'}`,
      subtitle: `Tổng giá trị: ${this.currencyPipe.transform(o.totalAmount)}`,
      priority: 'HIGH',
      actionLabel: 'Xử lý đơn',
      route: `/admin/orders/${o.id}`,
    }));

    const returnTasks: OpsTaskItem[] = this.pendingReturns().map((r) => ({
      key: `return-${r.id}`,
      category: 'RETURN',
      code: `#RET-${r.id}`,
      title: `Yêu cầu đổi trả đơn #${r.orderId}`,
      subtitle: r.reason || 'Khách hàng gửi yêu cầu DOA / bảo hành',
      priority: 'HIGH',
      actionLabel: 'Duyệt ngay',
      route: `/admin/returns/${r.id}`,
    }));

    const stockTasks: OpsTaskItem[] = this.lowStockItems().map((s) => ({
      key: `stock-${s.skuId}`,
      category: 'STOCK',
      code: `#SKU-${s.skuId}`,
      title: `${s.name} sắp hết hàng`,
      subtitle: `Tồn khả dụng hiện tại: ${s.stock} sản phẩm — cần kiểm kê / bổ sung`,
      priority: s.stock <= 2 ? 'HIGH' : 'MEDIUM',
      actionLabel: 'Xem kho',
      route: '/admin/inventory',
    }));

    return [...returnTasks, ...orderTasks, ...stockTasks];
  });

  filteredTasks = computed(() => {
    const f = this.activeFilter();
    if (f === 'ALL') return this.allTasks();
    return this.allTasks().filter((t) => t.category === f);
  });

  constructor() {
    this.loadTasks();
  }

  loadTasks() {
    this.loading.set(true);
    forkJoin({
      orders: this.workQueue.getPendingPaymentOrders(),
      returns: this.workQueue.getPendingReturns(),
      lowStock: this.http
        .get<{ content?: { skuId?: number; skuName?: string; availableQuantity?: number }[] } | { skuId?: number; skuName?: string; availableQuantity?: number }[]>(`${ApiEndpoints.inventory.base}?page=0&size=50`)
        .pipe(
          map((res) => {
            const rows = Array.isArray(res) ? res : (res?.content ?? []);
            return rows
              .filter((i) => (i.availableQuantity ?? 0) < 5)
              .map((i) => ({ skuId: i.skuId ?? 0, name: i.skuName ?? '', stock: i.availableQuantity ?? 0 }));
          }),
          catchError(() => of([] as LowStockRow[])),
        ),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ orders, returns, lowStock }) => {
          this.pendingOrders.set(orders);
          this.pendingReturns.set(returns);
          this.lowStockItems.set(Array.isArray(lowStock) ? lowStock : []);
          this.loading.set(false);
        },
        error: () => this.loading.set(false),
      });
  }
}
