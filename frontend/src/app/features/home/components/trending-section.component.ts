import { Component, inject, signal, DestroyRef, ChangeDetectionStrategy } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpClient } from '@angular/common/http';
import { forkJoin, catchError, of } from 'rxjs';
import { RouterLink } from '@angular/router';
import { LucideAngularModule, TrendingUp, ArrowRight } from 'lucide-angular';
import { ProductCardComponent } from '@shared/components/product-card.component';
import { HlmButtonDirective } from '@shared/ui/button';
import { HlmSkeletonComponent } from '@shared/ui/skeleton';
import { CartStore } from '@features/cart/store/cart.store';
import { ApiEndpoints } from '@core/api/api.endpoints';
import { Sku } from '@core/models/common.model';

@Component({
  selector: 'app-trending-section',
  standalone: true,
  imports: [RouterLink, LucideAngularModule, ProductCardComponent, HlmButtonDirective, HlmSkeletonComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    @if (loading()) {
      <section class="max-w-screen-2xl mx-auto px-4 mt-10">
        <div class="flex items-center gap-2 mb-4">
          <div class="w-5 h-5 rounded bg-muted animate-pulse"></div>
          <div class="h-5 w-48 rounded bg-muted animate-pulse"></div>
        </div>
        <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          @for (_ of [1,2,3,4,5,6]; track $index) {
            <hlm-skeleton class="h-52 rounded-xl" />
          }
        </div>
      </section>
    } @else if (products().length > 0) {
      <section class="max-w-screen-2xl mx-auto px-4 mt-10">
        <div class="flex items-center justify-between mb-4">
          <div class="flex items-center gap-3">
            <div class="h-6 w-1.5 bg-primary rounded-full"></div>
            <div class="flex items-center gap-2">
              <lucide-icon [img]="TrendingUpIcon" class="w-5 h-5 text-primary"></lucide-icon>
              <h2 class="text-lg lg:text-xl font-bold tracking-tight uppercase text-foreground">
                Xu hướng hôm nay
              </h2>
            </div>
            <span class="text-[10px] px-1.5 py-0.5 rounded-full bg-primary/10 text-primary font-bold">AI picks</span>
          </div>
          <a routerLink="/products" hlmBtn variant="ghost" size="sm" class="text-xs text-primary flex items-center gap-1 cursor-pointer">
            <span>Xem thêm</span>
            <lucide-icon [img]="ArrowRightIcon" class="w-3.5 h-3.5"></lucide-icon>
          </a>
        </div>
        <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          @for (p of products(); track p.id) {
            <app-product-card [product]="p" (addToCart)="cartStore.addItem(p.id, 1)" />
          }
        </div>
      </section>
    }
  `,
})
export class TrendingSectionComponent {
  private http = inject(HttpClient);
  private destroyRef = inject(DestroyRef);
  readonly cartStore = inject(CartStore);

  readonly TrendingUpIcon = TrendingUp;
  readonly ArrowRightIcon = ArrowRight;

  products = signal<Sku[]>([]);
  loading = signal(true);

  constructor() {
    this.load();
  }

  private load() {
    this.http
      .get<number[]>(`${ApiEndpoints.ai.trending}?limit=12`)
      .pipe(catchError(() => of([] as number[])), takeUntilDestroyed(this.destroyRef))
      .subscribe((ids) => {
        if (!ids || ids.length === 0) {
          this.loading.set(false);
          return;
        }
        const calls = ids.slice(0, 6).map((id) =>
          this.http.get<Sku>(ApiEndpoints.catalog.skuDetail(id)).pipe(catchError(() => of(null))),
        );
        forkJoin(calls)
          .pipe(takeUntilDestroyed(this.destroyRef))
          .subscribe((results) => {
            this.products.set(results.filter((s): s is Sku => s !== null));
            this.loading.set(false);
          });
      });
  }
}
