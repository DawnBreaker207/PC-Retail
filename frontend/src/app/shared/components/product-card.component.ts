import { Component, computed, inject, input, output, ChangeDetectionStrategy } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HlmCardDirective } from '@shared/ui/card';
import { HlmButtonDirective } from '@shared/ui/button';
import { HlmTooltipDirective } from '@shared/ui/tooltip';
import { LucideAngularModule, Heart, ShoppingCart, Zap, Star, Loader2 } from 'lucide-angular';
import { CurrencyFormatPipe } from '@shared/pipes/currency-format.pipe';
import { FallbackImageDirective } from '@shared/directives/fallback-image.directive';
import { Sku } from '@core/models/common.model';
import { WishlistStore } from '@features/wishlist/store/wishlist.store';

@Component({
  selector: 'app-product-card',
  standalone: true,
  imports: [
    RouterLink,
    HlmCardDirective,
    HlmButtonDirective,
    HlmTooltipDirective,
    LucideAngularModule,
    CurrencyFormatPipe,
    FallbackImageDirective,
  ],
  templateUrl: './product-card.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './product-card.component.css',
})
export class ProductCardComponent {
  wishlist = inject(WishlistStore);

  product = input.required<Sku>();
  badge = input<'flash' | 'discount' | null>(null);
  isAdding = input(false);

  cardClick = output();
  addToCart = output();

  readonly HeartIcon = Heart;
  readonly CartIcon = ShoppingCart;
  readonly ZapIcon = Zap;
  readonly StarIcon = Star;
  readonly LoaderIcon = Loader2;

  discountPercent = computed(() => {
    const p = this.product();
    if (!p.originalPrice || p.originalPrice <= p.price) return 0;
    return Math.round((1 - p.price / p.originalPrice) * 100);
  });

  cardImages = computed<string[]>(() => {
    const p = this.product();
    if (!p) return [];
    if (Array.isArray(p.imageUrls) && p.imageUrls.length > 0) {
      const valid = p.imageUrls.filter((url) => Boolean(url && typeof url === 'string' && url.trim()));
      if (valid.length > 0) return valid;
    }
    if (p.primaryImageUrl && typeof p.primaryImageUrl === 'string' && p.primaryImageUrl.trim()) {
      return [p.primaryImageUrl.trim()];
    }
    return [];
  });
}
