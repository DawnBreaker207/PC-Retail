import { Component, inject, signal, computed, DestroyRef, ChangeDetectionStrategy } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpClient, HttpParams } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { NgxEchartsDirective, NGX_ECHARTS_CONFIG } from 'ngx-echarts';
import { BarChart, LineChart } from 'echarts/charts';
import { GridComponent, TooltipComponent } from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import type { EChartsCoreOption } from 'echarts/core';
import { use, init } from 'echarts/core';
import {
  LucideAngularModule,
  Download,
  Calendar,
  TrendingUp,
  Award,
  Loader2,
  BarChart3,
  Package,
} from 'lucide-angular';
import { HlmButtonDirective } from '@shared/ui/button';
import { HlmInputDirective } from '@shared/ui/input';
import {
  HlmTableDirective,
  HlmTableHeaderDirective,
  HlmTableBodyDirective,
  HlmTableRowDirective,
  HlmTableHeadDirective,
  HlmTableCellDirective,
} from '@shared/ui/table';
import { CurrencyFormatPipe } from '@shared/pipes/currency-format.pipe';
import { ApiEndpoints } from '@core/api/api.endpoints';
import { ThemeService } from '@core/services/theme.service';

use([BarChart, LineChart, GridComponent, TooltipComponent, CanvasRenderer]);
const echartsCore = { init };

@Component({
  selector: 'app-admin-reports',
  standalone: true,
  imports: [
    FormsModule,
    NgxEchartsDirective,
    LucideAngularModule,
    HlmButtonDirective,
    HlmInputDirective,
    HlmTableDirective,
    HlmTableHeaderDirective,
    HlmTableBodyDirective,
    HlmTableRowDirective,
    HlmTableHeadDirective,
    HlmTableCellDirective,
    CurrencyFormatPipe,
  ],
  providers: [
    {
      provide: NGX_ECHARTS_CONFIG,
      useValue: { echarts: echartsCore },
    },
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div>
        <h1 class="text-2xl font-bold tracking-tight text-foreground">Báo cáo & Phân tích</h1>
        <p class="text-muted-foreground text-sm mt-1">
          Theo dõi xu hướng doanh thu bán hàng và sản phẩm bán chạy theo mốc thời gian
        </p>
      </div>

      <div class="flex items-center gap-1.5 bg-surface dark:bg-surface-dark border border-border/80 dark:border-border-dark p-1 rounded-xl shadow-2xs self-start">
        <button hlmBtn [variant]="activePreset() === 7 ? 'default' : 'ghost'" size="sm" (click)="applyPreset(7)" class="h-7 px-3 text-xs rounded-lg" [class.text-white]="activePreset() === 7">7 ngày</button>
        <button hlmBtn [variant]="activePreset() === 30 ? 'default' : 'ghost'" size="sm" (click)="applyPreset(30)" class="h-7 px-3 text-xs rounded-lg" [class.text-white]="activePreset() === 30">30 ngày</button>
        <button hlmBtn [variant]="activePreset() === 90 ? 'default' : 'ghost'" size="sm" (click)="applyPreset(90)" class="h-7 px-3 text-xs rounded-lg" [class.text-white]="activePreset() === 90">90 ngày</button>
      </div>
    </div>

    <!-- Date Range & Actions Filter -->
    <div class="bg-surface dark:bg-surface-dark rounded-2xl border border-border/80 dark:border-border-dark shadow-2xs p-4 mb-6">
      <div class="flex flex-wrap items-center gap-3">
        <div class="flex items-center gap-2">
          <label class="text-xs font-medium text-foreground">Từ ngày:</label>
          <input hlmInput type="date" [(ngModel)]="fromDate" class="h-9 px-3 text-xs w-36 rounded-xl" />
        </div>
        <div class="flex items-center gap-2">
          <label class="text-xs font-medium text-foreground">Đến ngày:</label>
          <input hlmInput type="date" [(ngModel)]="toDate" class="h-9 px-3 text-xs w-36 rounded-xl" />
        </div>

        <button
          hlmBtn
          variant="default"
          size="sm"
          (click)="load()"
          [disabled]="loading() || !fromDate || !toDate"
          class="h-9 gap-1.5 text-xs bg-primary text-white text-primary-foreground cursor-pointer rounded-xl"
        >
          <lucide-icon [img]="Calendar" class="w-3.5 h-3.5"></lucide-icon>
          Tải dữ liệu
        </button>

        <button
          hlmBtn
          variant="outline"
          size="sm"
          (click)="download('revenue')"
          [disabled]="!fromDate || !toDate"
          class="h-9 gap-1.5 text-xs cursor-pointer rounded-xl"
        >
          <lucide-icon [img]="Download" class="w-3.5 h-3.5"></lucide-icon>
          Xuất CSV Doanh thu
        </button>

        <button
          hlmBtn
          variant="outline"
          size="sm"
          (click)="download('top-products')"
          [disabled]="!fromDate || !toDate"
          class="h-9 gap-1.5 text-xs cursor-pointer rounded-xl"
        >
          <lucide-icon [img]="Download" class="w-3.5 h-3.5"></lucide-icon>
          Xuất CSV Top sản phẩm
        </button>
      </div>
    </div>

    <!-- 3 KPI Summary Strip -->
    <div class="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
      <div class="rounded-2xl bg-surface dark:bg-surface-dark border border-border/80 dark:border-border-dark p-5 shadow-xs">
        <div class="flex items-center justify-between text-xs font-semibold text-muted dark:text-muted-dark mb-2">
          <span>Tổng doanh thu kỳ chọn</span>
          <div class="w-8 h-8 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
            <lucide-icon [img]="TrendingUp" class="w-4 h-4"></lucide-icon>
          </div>
        </div>
        <div class="text-2xl font-black font-mono tabular-nums text-ink dark:text-ink-dark">
          {{ totalRevenue() | currencyFormat }}
        </div>
      </div>

      <div class="rounded-2xl bg-surface dark:bg-surface-dark border border-border/80 dark:border-border-dark p-5 shadow-xs">
        <div class="flex items-center justify-between text-xs font-semibold text-muted dark:text-muted-dark mb-2">
          <span>Trung bình mỗi ngày có đơn</span>
          <div class="w-8 h-8 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center">
            <lucide-icon [img]="BarChart3" class="w-4 h-4"></lucide-icon>
          </div>
        </div>
        <div class="text-2xl font-black font-mono tabular-nums text-ink dark:text-ink-dark">
          {{ avgDailyRevenue() | currencyFormat }}
        </div>
      </div>

      <div class="rounded-2xl bg-surface dark:bg-surface-dark border border-border/80 dark:border-border-dark p-5 shadow-xs">
        <div class="flex items-center justify-between text-xs font-semibold text-muted dark:text-muted-dark mb-2">
          <span>Tổng sản phẩm bán ra</span>
          <div class="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
            <lucide-icon [img]="Package" class="w-4 h-4"></lucide-icon>
          </div>
        </div>
        <div class="text-2xl font-black font-mono tabular-nums text-ink dark:text-ink-dark">
          {{ totalUnitsSold() }} <span class="text-xs font-sans font-semibold text-muted dark:text-muted-dark">sản phẩm</span>
        </div>
      </div>
    </div>

    <!-- 2 ECharts Visualizations -->
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 mb-6">
      <div class="lg:col-span-7 rounded-2xl bg-surface dark:bg-surface-dark border border-border/80 dark:border-border-dark p-5 shadow-xs">
        <div class="flex items-center justify-between pb-3 mb-3 border-b border-border/60 dark:border-border-dark/60">
          <h2 class="text-sm font-bold text-ink dark:text-ink-dark flex items-center gap-2">
            <lucide-icon [img]="TrendingUp" class="w-4 h-4 text-primary"></lucide-icon>
            <span>Biểu đồ xu hướng doanh thu</span>
          </h2>
          <span class="text-[11px] font-mono text-muted dark:text-muted-dark">{{ revenue().length }} ngày ghi nhận</span>
        </div>
        @if (revenue().length === 0) {
          <div class="h-64 flex items-center justify-center text-xs text-muted dark:text-muted-dark italic">
            Chưa có dữ liệu biểu đồ trong khoảng thời gian này
          </div>
        } @else {
          <div echarts [options]="revenueChartOptions()" class="h-64 w-full"></div>
        }
      </div>

      <div class="lg:col-span-5 rounded-2xl bg-surface dark:bg-surface-dark border border-border/80 dark:border-border-dark p-5 shadow-xs">
        <div class="flex items-center justify-between pb-3 mb-3 border-b border-border/60 dark:border-border-dark/60">
          <h2 class="text-sm font-bold text-ink dark:text-ink-dark flex items-center gap-2">
            <lucide-icon [img]="Award" class="w-4 h-4 text-amber-500"></lucide-icon>
            <span>Top sản phẩm đóng góp doanh thu</span>
          </h2>
          <span class="text-[11px] font-mono text-muted dark:text-muted-dark">Top {{ top().length }}</span>
        </div>
        @if (top().length === 0) {
          <div class="h-64 flex items-center justify-center text-xs text-muted dark:text-muted-dark italic">
            Chưa có dữ liệu sản phẩm bán chạy
          </div>
        } @else {
          <div echarts [options]="topProductsChartOptions()" class="h-64 w-full"></div>
        }
      </div>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <!-- Bảng Doanh thu theo ngày -->
      <div class="bg-surface dark:bg-surface-dark rounded-2xl border border-border/80 dark:border-border-dark shadow-xs overflow-hidden">
        <div class="p-4 border-b border-border bg-slate-50/80 dark:bg-slate-800/40 flex items-center gap-2">
          <lucide-icon [img]="TrendingUp" class="w-4 h-4 text-primary"></lucide-icon>
          <h2 class="text-sm font-semibold text-foreground">Doanh thu theo ngày</h2>
        </div>
        @if (loading()) {
          <div class="flex flex-col items-center justify-center py-16 gap-2 text-muted-foreground">
            <lucide-icon [img]="Loader2" class="w-6 h-6 animate-spin text-primary"></lucide-icon>
            <span class="text-xs">Đang nạp báo cáo...</span>
          </div>
        } @else {
          <div class="overflow-x-auto">
            <table hlmTable class="w-full text-xs">
              <thead hlmTableHeader>
                <tr hlmTableRow>
                  <th hlmTableHead>Ngày ghi nhận</th>
                  <th hlmTableHead class="text-right">Tổng doanh thu</th>
                </tr>
              </thead>
              <tbody hlmTableBody>
                @for (r of revenue(); track r.day) {
                  <tr hlmTableRow class="border-b border-border/60 hover:bg-slate-100/80 dark:hover:bg-slate-800/60">
                    <td hlmTableCell class="font-medium text-foreground">{{ r.day }}</td>
                    <td hlmTableCell class="text-right font-bold text-primary">
                      {{ r.revenue | currencyFormat }}
                    </td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="2" class="text-center py-10 text-muted-foreground italic">
                      Chưa có dữ liệu báo cáo trong khoảng thời gian này
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </div>

      <!-- Bảng Top sản phẩm bán chạy -->
      <div class="bg-card rounded-xl border border-border/80 shadow-2xs overflow-hidden">
        <div class="p-4 border-b border-border bg-slate-50/80 dark:bg-slate-800/40 flex items-center gap-2">
          <lucide-icon [img]="Award" class="w-4 h-4 text-amber-500"></lucide-icon>
          <h2 class="text-sm font-semibold text-foreground">Top sản phẩm bán chạy</h2>
        </div>
        <div class="overflow-x-auto">
          <table hlmTable class="w-full text-xs">
            <thead hlmTableHeader>
              <tr hlmTableRow>
                <th hlmTableHead>Mã SKU</th>
                <th hlmTableHead class="text-center">Số lượng bán</th>
                <th hlmTableHead class="text-right">Doanh thu tích lũy</th>
              </tr>
            </thead>
            <tbody hlmTableBody>
              @for (r of top(); track r.sku_id) {
                <tr hlmTableRow class="border-b border-border/60 hover:bg-slate-100/80 dark:hover:bg-slate-800/60">
                  <td hlmTableCell class="font-mono font-semibold text-foreground">
                    #SKU-{{ r.sku_id }}
                  </td>
                  <td hlmTableCell class="text-center">
                    <span
                      class="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-primary/10 text-primary"
                    >
                      {{ r.qty }}
                    </span>
                  </td>
                  <td hlmTableCell class="text-right font-bold text-primary">
                    {{ r.revenue | currencyFormat }}
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="3" class="text-center py-10 text-muted-foreground italic">
                    Chưa có sản phẩm nào ghi nhận doanh thu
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
export class AdminReportsComponent {
  private http = inject(HttpClient);
  private destroyRef = inject(DestroyRef);
  private themeService = inject(ThemeService);

  readonly Download = Download;
  readonly Calendar = Calendar;
  readonly TrendingUp = TrendingUp;
  readonly Award = Award;
  readonly Loader2 = Loader2;
  readonly BarChart3 = BarChart3;
  readonly Package = Package;

  activePreset = signal<number>(30);
  fromDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
  toDate = new Date().toISOString().split('T')[0];

  loading = signal(false);
  revenue = signal<{ day: string; revenue: number }[]>([]);
  top = signal<{ sku_id: number; qty: number; revenue: number }[]>([]);

  totalRevenue = computed(() => this.revenue().reduce((sum, r) => sum + (Number(r.revenue) || 0), 0));
  avgDailyRevenue = computed(() => {
    const rows = this.revenue();
    return rows.length > 0 ? Math.round(this.totalRevenue() / rows.length) : 0;
  });
  totalUnitsSold = computed(() => this.top().reduce((sum, r) => sum + (Number(r.qty) || 0), 0));

  revenueChartOptions = computed<EChartsCoreOption>(() => {
    const data = this.revenue();
    if (data.length === 0) return {};
    const isDark = this.themeService.isDark();
    const textColor = isDark ? '#8895b0' : '#64748b';
    const splitLineColor = isDark ? 'rgba(148,163,184,0.12)' : 'rgba(148,163,184,0.22)';

    return {
      tooltip: {
        trigger: 'axis',
        valueFormatter: (val: number) => Number(val).toLocaleString('vi-VN') + '₫',
      },
      grid: { left: 8, right: 12, bottom: 18, top: 14, containLabel: true },
      xAxis: {
        type: 'category',
        data: data.map((d) => String(d.day).slice(5, 10)),
        axisLabel: { color: textColor, fontSize: 11 },
        axisLine: { show: false },
        axisTick: { show: false },
      },
      yAxis: {
        type: 'value',
        splitLine: { lineStyle: { color: splitLineColor, type: 'dashed' } },
        axisLabel: {
          color: textColor,
          fontSize: 10,
          formatter: (val: number) => (val >= 1_000_000 ? `${(val / 1_000_000).toFixed(1)}tr` : `${Math.round(val / 1000)}k`),
        },
      },
      series: [
        {
          name: 'Doanh thu',
          type: 'line',
          smooth: true,
          symbol: 'circle',
          symbolSize: 6,
          data: data.map((d) => Number(d.revenue) || 0),
          lineStyle: { width: 2.5, color: '#e53935' },
          itemStyle: { color: '#e53935' },
          areaStyle: {
            color: {
              type: 'linear',
              x: 0, y: 0, x2: 0, y2: 1,
              colorStops: [
                { offset: 0, color: 'rgba(229, 57, 53, 0.24)' },
                { offset: 1, color: 'rgba(229, 57, 53, 0.01)' },
              ],
            },
          },
        },
      ],
    };
  });

  topProductsChartOptions = computed<EChartsCoreOption>(() => {
    const items = [...this.top()].slice(0, 6).reverse();
    if (items.length === 0) return {};
    const isDark = this.themeService.isDark();
    const textColor = isDark ? '#8895b0' : '#64748b';
    const splitLineColor = isDark ? 'rgba(148,163,184,0.12)' : 'rgba(148,163,184,0.22)';

    return {
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        valueFormatter: (val: number) => Number(val).toLocaleString('vi-VN') + '₫',
      },
      grid: { left: 8, right: 16, bottom: 8, top: 8, containLabel: true },
      xAxis: {
        type: 'value',
        splitLine: { lineStyle: { color: splitLineColor, type: 'dashed' } },
        axisLabel: {
          color: textColor,
          fontSize: 10,
          formatter: (val: number) => (val >= 1_000_000 ? `${(val / 1_000_000).toFixed(1)}tr` : `${Math.round(val / 1000)}k`),
        },
      },
      yAxis: {
        type: 'category',
        data: items.map((i) => `#SKU-${i.sku_id}`),
        axisLabel: { color: textColor, fontSize: 11, fontFamily: 'monospace' },
        axisLine: { show: false },
        axisTick: { show: false },
      },
      series: [
        {
          name: 'Doanh thu',
          type: 'bar',
          barMaxWidth: 18,
          data: items.map((i) => Number(i.revenue) || 0),
          itemStyle: { color: '#e53935', borderRadius: [0, 6, 6, 0] },
        },
      ],
    };
  });

  constructor() {
    this.load();
  }

  applyPreset(days: number) {
    this.activePreset.set(days);
    this.toDate = new Date().toISOString().split('T')[0];
    this.fromDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    this.load();
  }

  load() {
    if (!this.fromDate || !this.toDate) return;
    this.loading.set(true);
    const params = new HttpParams()
      .set('from', new Date(this.fromDate).toISOString())
      .set('to', new Date(this.toDate).toISOString());

    this.http
      .get<{ day: string; revenue: number }[]>(ApiEndpoints.reports.revenue, { params })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.revenue.set(Array.isArray(res) ? res : []);
          this.loading.set(false);
        },
        error: () => this.loading.set(false),
      });

    this.http
      .get<{ sku_id: number; qty: number; revenue: number }[]>(ApiEndpoints.reports.topProducts, {
        params,
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => this.top.set(Array.isArray(res) ? res : []),
      });
  }

  download(type: 'revenue' | 'top-products') {
    if (!this.fromDate || !this.toDate) return;
    const params = new HttpParams()
      .set('from', new Date(this.fromDate).toISOString())
      .set('to', new Date(this.toDate).toISOString())
      .set('type', type);

    this.http
      .get(ApiEndpoints.reports.export, { params, responseType: 'text' })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((csv) => {
        const blob = new Blob([csv], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${type}.csv`;
        a.click();
        URL.revokeObjectURL(url);
      });
  }
}
