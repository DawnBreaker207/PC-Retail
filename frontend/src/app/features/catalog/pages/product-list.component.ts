import {
  Component,
  inject,
  signal,
  computed,
  DestroyRef,
  ChangeDetectorRef,
  ChangeDetectionStrategy,
  ViewChild,
  ElementRef,
  OnDestroy,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { LucideAngularModule, Filter, Frown, ChevronLeft, ChevronRight, X, Loader2 } from 'lucide-angular';
import { HlmButtonDirective } from '@shared/ui/button';
import { HlmBreadcrumbDirective, HlmBreadcrumbLinkDirective, HlmBreadcrumbCurrentDirective } from '@shared/ui/breadcrumb';
import { ProductCardComponent } from '@shared/components/product-card.component';
import { HlmSkeletonComponent } from '@shared/ui/skeleton';
import { MockDataService } from '@core/services/mock-data.service';
import { Sku } from '@core/models/common.model';
import { CartStore } from '@features/cart/store/cart.store';
import {
  FilterSidebarComponent,
  FilterState,
  SpecFilterOption,
} from '../components/filter-sidebar.component';

const SORT_OPTIONS = [
  { value: 'sold', label: 'Bán chạy' },
  { value: 'newest', label: 'Mới nhất' },
  { value: 'price-asc', label: 'Giá: Thấp đến Cao' },
  { value: 'price-desc', label: 'Giá: Cao đến Thấp' },
];

function defaultFilters(): FilterState {
  return {
    q: '',
    category: '',
    brands: [],
    minPrice: 0,
    maxPrice: 500_000_000,
    specs: {},
    sort: 'sold',
    page: 1,
    size: 20,
  };
}

function parseSpecParam(raw: string | string[] | undefined): Record<string, string[]> {
  if (!raw) return {};
  const entries = Array.isArray(raw) ? raw : [raw];
  const specs: Record<string, string[]> = {};
  for (const entry of entries) {
    const [label, value] = entry.split('::');
    if (!label || !value) continue;
    (specs[label] ??= []).push(value);
  }
  return specs;
}

@Component({
  selector: 'app-product-list',
  standalone: true,
  imports: [
    RouterLink,
    FormsModule,
    LucideAngularModule,
    HlmButtonDirective,
    HlmSkeletonComponent,
    HlmBreadcrumbDirective,
    HlmBreadcrumbLinkDirective,
    HlmBreadcrumbCurrentDirective,
    ProductCardComponent,
    FilterSidebarComponent,
  ],
  templateUrl: './product-list.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./product-list.component.css'],
})
export class ProductListComponent implements OnDestroy {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private mock = inject(MockDataService);
  private cartStore = inject(CartStore);
  private destroyRef = inject(DestroyRef);
  private cdr = inject(ChangeDetectorRef);

  readonly FilterIcon = Filter;
  readonly FrownIcon = Frown;
  readonly ChevronLeftIcon = ChevronLeft;
  readonly ChevronRightIcon = ChevronRight;
  readonly XIcon = X;
  readonly LoaderIcon = Loader2;

  products: Sku[] = [];
  totalElements = 0;
  totalPages = 0;
  isLoading = true;
  isLoadingMore = signal(false);
  cursor: string | null = null;
  hasMore = signal(true);
  autoScrollCount = signal<number>(0);
  readonly maxAutoScrolls = 2;
  canAutoLoad = computed(() => this.autoScrollCount() < this.maxAutoScrolls);
  drawerOpen = signal(false);

  private observer?: IntersectionObserver;

  @ViewChild('scrollSentinel') set scrollSentinel(el: ElementRef<HTMLElement> | undefined) {
    if (this.observer) {
      this.observer.disconnect();
    }
    if (el && typeof window !== 'undefined' && 'IntersectionObserver' in window) {
      this.observer = new IntersectionObserver(
        (entries) => {
          if (
            entries[0]?.isIntersecting &&
            this.hasMore() &&
            !this.isLoadingMore() &&
            !this.isLoading &&
            this.canAutoLoad()
          ) {
            this.loadMore(false);
          }
        },
        { threshold: 0.1, rootMargin: '250px' }
      );
      this.observer.observe(el.nativeElement);
    }
  }

  headerTitle = computed(() => {
    const f = this.filters();
    if (f.q) return `Kết quả tìm kiếm cho "${f.q}"`;
    if (!f.category) return 'Sản phẩm';
    return this.categories.find((c) => c.slug === f.category)?.name || 'Sản phẩm';
  });

  activeCategory = computed(() => {
    const slug = this.filters().category;
    if (!slug) return null;
    return this.categories.find((c) => c.slug === slug) ?? null;
  });

  categories = this.mock.categories;
  brands = this.mock.brands.map((b) => b.name);
  sortOptions = SORT_OPTIONS;

  filters = signal<FilterState>(defaultFilters());

  specOptions = computed<SpecFilterOption[]>(() =>
    this.mock.getSpecFilterOptions(this.filters().category || undefined),
  );

  constructor() {
    this.route.queryParams.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const f = this.filters();
      this.filters.set({
        q: params['q'] || f.q,
        category: params['category'] || f.category,
        brands: params['brand']
          ? Array.isArray(params['brand'])
            ? params['brand']
            : [params['brand']]
          : f.brands,
        minPrice: params['minPrice'] ? Number(params['minPrice']) : f.minPrice,
        maxPrice: params['maxPrice'] ? Number(params['maxPrice']) : f.maxPrice,
        specs: params['spec'] ? parseSpecParam(params['spec']) : f.specs,
        sort: params['sort'] || f.sort,
        page: params['page'] ? Number(params['page']) : 1,
        size: f.size,
      });
      this.loadProducts(true);
    });
  }

  ngOnDestroy() {
    if (this.observer) {
      this.observer.disconnect();
    }
  }

  private loadProducts(reset: boolean = true) {
    if (reset) {
      this.isLoading = true;
      this.products = [];
      this.cursor = null;
      this.hasMore.set(true);
      this.autoScrollCount.set(0);
    }
    const f = this.filters();
    const params: Record<string, string> = {};
    if (f.q) params['q'] = f.q;
    if (f.category) params['category'] = f.category;
    if (f.brands.length > 0) params['brand'] = f.brands.join(',');
    if (f.minPrice > 0) params['minPrice'] = String(f.minPrice);
    if (f.maxPrice < 500_000_000) params['maxPrice'] = String(f.maxPrice);
    if (f.sort) params['sort'] = f.sort;

    this.mock
      .getProductsFeed(params, f.specs, null, f.size)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.products = res.data;
          this.cursor = res.nextCursor;
          this.hasMore.set(res.hasMore);
          this.totalElements = res.data.length;
          this.totalPages = Math.ceil(this.totalElements / f.size);
          this.isLoading = false;
          this.cdr.markForCheck();
        },
        error: () => {
          this.products = [];
          this.totalElements = 0;
          this.isLoading = false;
          this.hasMore.set(false);
          this.cdr.markForCheck();
        },
      });
  }

  loadMore(isManual: boolean = false) {
    if (this.isLoadingMore() || !this.hasMore() || this.isLoading) return;
    this.isLoadingMore.set(true);

    if (!isManual) {
      this.autoScrollCount.update((c) => c + 1);
    } else {
      this.autoScrollCount.set(0);
    }

    const f = this.filters();
    const params: Record<string, string> = {};
    if (f.q) params['q'] = f.q;
    if (f.category) params['category'] = f.category;
    if (f.brands.length > 0) params['brand'] = f.brands.join(',');
    if (f.minPrice > 0) params['minPrice'] = String(f.minPrice);
    if (f.maxPrice < 500_000_000) params['maxPrice'] = String(f.maxPrice);
    if (f.sort) params['sort'] = f.sort;

    this.mock
      .getProductsFeed(params, f.specs, this.cursor, f.size)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.products = [...this.products, ...res.data];
          this.cursor = res.nextCursor;
          this.hasMore.set(res.hasMore);
          this.totalElements = this.products.length;
          this.isLoadingMore.set(false);
          this.cdr.markForCheck();
        },
        error: () => {
          this.isLoadingMore.set(false);
          this.cdr.markForCheck();
        },
      });
  }

  private updateUrl() {
    const f = this.filters();
    const qp: Record<string, string | number | string[]> = {};
    if (f.q) qp['q'] = f.q;
    if (f.category) qp['category'] = f.category;
    if (f.brands.length > 0) qp['brand'] = f.brands;
    if (f.minPrice > 0) qp['minPrice'] = f.minPrice;
    if (f.maxPrice < 500_000_000) qp['maxPrice'] = f.maxPrice;
    const specParams = Object.entries(f.specs).flatMap(([label, values]) =>
      values.map((v) => `${label}::${v}`),
    );
    if (specParams.length > 0) qp['spec'] = specParams;
    if (f.sort && f.sort !== 'sold') qp['sort'] = f.sort;
    if (f.page > 1) qp['page'] = f.page;
    this.router.navigate([], { queryParams: qp, replaceUrl: true });
  }

  onFiltersChanged() {
    this.updateUrl();
  }

  onClearFilters() {
    this.filters.set(defaultFilters());
    this.router.navigate([], { replaceUrl: true });
  }

  onPageChange(page: number) {
    if (page < 1 || page > this.totalPages) return;
    this.filters.update((f) => ({ ...f, page }));
    this.onFiltersChanged();
  }

  onSortChange(event: Event) {
    const target = event.target as HTMLSelectElement;
    this.setSort(target.value);
  }

  setSort(sort: string) {
    this.filters.update((f) => ({ ...f, sort, page: 1 }));
    this.onFiltersChanged();
  }

  addToCart(product: Sku) {
    this.cartStore.addItem(product.id, 1);
  }

  getBadge(p: Sku): 'flash' | 'discount' | null {
    if (p.originalPrice && p.originalPrice > p.price) return 'discount';
    return null;
  }
}
