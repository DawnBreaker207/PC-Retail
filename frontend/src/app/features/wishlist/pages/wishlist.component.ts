import { Component, effect, signal, inject, ChangeDetectionStrategy } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { LucideAngularModule, ChevronRight } from 'lucide-angular';
import { HlmBreadcrumbDirective, HlmBreadcrumbLinkDirective, HlmBreadcrumbCurrentDirective } from '@shared/ui/breadcrumb';
import { ProductCardComponent } from '@shared/components/product-card.component';
import { EmptyStateComponent } from '@shared/components/empty-state.component';
import { MockDataService } from '@core/services/mock-data.service';
import { CartStore } from '@features/cart/store/cart.store';
import { WishlistStore } from '@features/wishlist/store/wishlist.store';
import { Sku } from '@core/models/common.model';

@Component({
  selector: 'app-wishlist',
  standalone: true,
  imports: [RouterLink, LucideAngularModule, ProductCardComponent, EmptyStateComponent, HlmBreadcrumbDirective, HlmBreadcrumbLinkDirective, HlmBreadcrumbCurrentDirective],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './wishlist.component.html',
})
export class WishlistComponent {
  private mock = inject(MockDataService);
  private cartStore = inject(CartStore);
  wishlist = inject(WishlistStore);

  readonly ChevronRightIcon = ChevronRight;

  products = signal<Sku[]>([]);

  constructor() {
    effect(() => {
      const ids = this.wishlist.skuIds();
      if (ids.length === 0) {
        this.products.set([]);
        return;
      }
      const calls = ids.map((id) => this.mock.getProduct(String(id)));
      forkJoin(calls).subscribe((list) => {
        this.products.set(list.filter((p): p is Sku => p !== null));
      });
    });
  }

  addToCart(skuId: number) {
    this.cartStore.addItem(skuId, 1);
  }
}
