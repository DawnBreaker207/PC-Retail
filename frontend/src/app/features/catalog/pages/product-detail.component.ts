import {
  Component,
  inject,
  signal,
  computed,
  DestroyRef,
  ChangeDetectorRef,
  ChangeDetectionStrategy,
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import {
  LucideAngularModule,
  ChevronRight,
  Star,
  Minus,
  Plus,
  ShoppingCart,
  Heart,
  Phone,
  MessageCircle,
  CheckCircle2,
  RotateCcw,
  Truck,
  ShieldCheck,
  MessageSquare,
  Gift,
  Sparkles,
  Zap,
  Check,
  MapPin,
  Building2,
  CreditCard,
  X,
  Bell,
  CalendarClock,
} from 'lucide-angular';
import { HlmBadgeDirective } from '@shared/ui/badge';
import { HlmInputDirective } from '@shared/ui/input';
import { HlmSeparatorDirective } from '@shared/ui/separator';
import { HlmBreadcrumbDirective, HlmBreadcrumbLinkDirective, HlmBreadcrumbCurrentDirective } from '@shared/ui/breadcrumb';
import { HlmButtonDirective } from '@shared/ui/button';
import { HlmTooltipDirective } from '@shared/ui/tooltip';
import { CurrencyFormatPipe } from '@shared/pipes/currency-format.pipe';
import { FallbackImageDirective } from '@shared/directives/fallback-image.directive';
import { ProductCardComponent } from '@shared/components/product-card.component';
import { HlmSkeletonComponent } from '@shared/ui/skeleton';
import { HlmTabsListDirective, HlmTabsTriggerDirective } from '@shared/ui/tabs';
import {
  HlmTableDirective,
  HlmTableBodyDirective,
  HlmTableRowDirective,
  HlmTableCellDirective,
} from '@shared/ui/table';
import {
  HlmDialogContentDirective,
  HlmDialogHeaderDirective,
  HlmDialogTitleDirective,
  HlmDialogDescriptionDirective,
} from '@shared/ui/dialog';
import { MockDataService } from '@core/services/mock-data.service';
import { SeoService } from '@core/services/seo.service';
import { JsonLdService } from '@core/services/json-ld.service';
import { HttpClient } from '@angular/common/http';
import { catchError, of, forkJoin } from 'rxjs';
import { ApiEndpoints } from '@core/api/api.endpoints';
import { Sku, Review, StoreDto, InstallmentPlanDto, SkuRatingSummary } from '@core/models/common.model';
import { CartStore } from '@features/cart/store/cart.store';
import { WishlistStore } from '@features/wishlist/store/wishlist.store';
import { RatingService } from '@core/services/rating.service';
import { StoreService } from '@core/services/store.service';
import { PriceAlertService } from '@core/services/price-alert.service';
import { PreOrderService } from '@core/services/pre-order.service';
import { InstallmentService } from '@core/services/installment.service';
import { ToastService } from '@core/services/toast.service';
import { AuthService } from '@core/auth/auth.service';

@Component({
  selector: 'app-product-detail',
  standalone: true,
  imports: [
    RouterLink,
    FormsModule,
    DatePipe,
    LucideAngularModule,
    HlmBadgeDirective,
    HlmButtonDirective,
    HlmInputDirective,
    HlmTooltipDirective,
    CurrencyFormatPipe,
    FallbackImageDirective,
    ProductCardComponent,
    HlmSkeletonComponent,
    HlmBreadcrumbDirective,
    HlmBreadcrumbLinkDirective,
    HlmBreadcrumbCurrentDirective,
    HlmTabsListDirective,
    HlmTabsTriggerDirective,
    HlmSeparatorDirective,
    HlmTableDirective,
    HlmTableBodyDirective,
    HlmTableRowDirective,
    HlmTableCellDirective,
    HlmDialogContentDirective,
    HlmDialogHeaderDirective,
    HlmDialogTitleDirective,
    HlmDialogDescriptionDirective,
  ],
  templateUrl: './product-detail.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './product-detail.component.css',
})
export class ProductDetailComponent {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private mock = inject(MockDataService);
  private seo = inject(SeoService);
  private jsonLd = inject(JsonLdService);
  private http = inject(HttpClient);
  private destroyRef = inject(DestroyRef);
  private cdr = inject(ChangeDetectorRef);
  cartStore = inject(CartStore);
  wishlist = inject(WishlistStore);
  private ratingService = inject(RatingService);
  private storeService = inject(StoreService);
  private priceAlertService = inject(PriceAlertService);
  private preOrderService = inject(PreOrderService);
  private installmentService = inject(InstallmentService);
  private toast = inject(ToastService);
  auth = inject(AuthService);
  ratingSummary = signal<SkuRatingSummary | null>(null);

  readonly ChevronRightIcon = ChevronRight;
  readonly StarIcon = Star;
  readonly MinusIcon = Minus;
  readonly PlusIcon = Plus;
  readonly CartIcon = ShoppingCart;
  readonly HeartIcon = Heart;
  readonly PhoneIcon = Phone;
  readonly MessageCircleIcon = MessageCircle;
  readonly CheckCircle2Icon = CheckCircle2;
  readonly RotateCcwIcon = RotateCcw;
  readonly TruckIcon = Truck;
  readonly ShieldCheckIcon = ShieldCheck;
  readonly MessageSquareIcon = MessageSquare;
  readonly GiftIcon = Gift;
  readonly SparklesIcon = Sparkles;
  readonly ZapIcon = Zap;
  readonly CheckIcon = Check;
  readonly MapPinIcon = MapPin;
  readonly Building2Icon = Building2;
  readonly CreditCardIcon = CreditCard;
  readonly XIcon = X;
  readonly BellIcon = Bell;
  readonly CalendarClockIcon = CalendarClock;

  showShowroomList = signal(false);
  showInstallmentModal = signal(false);
  showPriceAlertModal = signal(false);
  showPreOrderModal = signal(false);

  selectedDownPayment = signal(0);
  selectedMonths = signal(12);
  selectedInstallmentProvider = signal('HD_SAISON');

  priceAlertTarget = signal<number>(0);
  priceAlertEmail = signal<string>('');
  isSubmittingPriceAlert = signal(false);

  preOrderQty = signal<number>(1);
  preOrderEmail = signal<string>('');
  isSubmittingPreOrder = signal(false);

  storeList = signal<StoreDto[]>([]);
  installmentPlans = signal<InstallmentPlanDto[]>([]);

  isPreOrder = computed(() => {
    const p = this.product();
    return p?.status === 'PRE_ORDER' || (p?.stockAvailable === 0 && !!p?.expectedArrivalDate);
  });

  installmentMonthly = computed(() => {
    const p = this.product();
    if (!p) return 0;
    const downAmount = (p.price * this.selectedDownPayment()) / 100;
    const remaining = p.price - downAmount;
    return Math.round(remaining / this.selectedMonths());
  });

  downPaymentAmount = computed(() => {
    const p = this.product();
    if (!p) return 0;
    return Math.round((p.price * this.selectedDownPayment()) / 100);
  });

  product = signal<Sku | null>(null);
  reviews: Review[] = [];
  relatedProducts: Sku[] = [];
  collabProducts = signal<Sku[]>([]);
  loading = true;
  quantity = 1;
  selectedIndex = 0;
  selectedImage = signal('');
  activeTab = signal<'desc' | 'specs' | 'reviews'>('desc');

  discountPercent = computed(() => {
    const p = this.product();
    if (!p?.originalPrice || p.originalPrice <= p.price) return 0;
    return Math.round((1 - p.price / p.originalPrice) * 100);
  });

  constructor() {
    this.destroyRef.onDestroy(() => {
      this.jsonLd.removeData();
    });
    this.loadStores();
    this.loadInstallmentPlans();
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const slug = params.get('slug');
      if (slug) this.loadProduct(slug);
    });
  }

  private loadStores() {
    this.storeService
      .getStores()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((stores) => this.storeList.set(stores));
  }

  private loadInstallmentPlans() {
    this.installmentService
      .getPlans()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((plans) => {
        this.installmentPlans.set(plans);
        if (plans.length > 0) {
          this.selectedInstallmentProvider.set(plans[0].provider);
        }
      });
  }

  openPriceAlertModal(p: Sku) {
    this.priceAlertTarget.set(Math.round(p.price * 0.9));
    this.priceAlertEmail.set(this.auth.currentUser()?.email || '');
    this.showPriceAlertModal.set(true);
  }

  openPreOrderModal(_p: Sku) {
    void _p;
    this.preOrderQty.set(1);
    this.preOrderEmail.set(this.auth.currentUser()?.email || '');
    this.showPreOrderModal.set(true);
  }

  submitPriceAlert(p: Sku) {
    const target = this.priceAlertTarget();
    const email = this.priceAlertEmail().trim();
    if (!target || target <= 0 || !email) {
      this.toast.error('Vui lòng nhập giá mục tiêu hợp lệ và email');
      return;
    }
    this.isSubmittingPriceAlert.set(true);
    this.priceAlertService
      .subscribe(p.id, target, email)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.isSubmittingPriceAlert.set(false);
          this.showPriceAlertModal.set(false);
          this.toast.success(`Đã đăng ký theo dõi giá! Chúng tôi sẽ gửi email tới ${email} khi giá giảm.`);
        },
        error: () => {
          this.isSubmittingPriceAlert.set(false);
          this.toast.error('Không thể đăng ký cảnh báo giá. Vui lòng đăng nhập hoặc thử lại.');
        },
      });
  }

  submitPreOrder(p: Sku) {
    const qty = this.preOrderQty();
    const email = this.preOrderEmail().trim();
    if (!qty || qty <= 0 || !email) {
      this.toast.error('Vui lòng nhập số lượng và email hợp lệ');
      return;
    }
    this.isSubmittingPreOrder.set(true);
    this.preOrderService
      .register(p.id, qty, email)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.isSubmittingPreOrder.set(false);
          this.showPreOrderModal.set(false);
          this.toast.success(`Đã đăng ký đặt trước ${qty} sản phẩm thành công!`);
        },
        error: () => {
          this.isSubmittingPreOrder.set(false);
          this.toast.error('Không thể gửi yêu cầu đặt trước. Vui lòng đăng nhập hoặc thử lại.');
        },
      });
  }

  private loadProduct(slug: string) {
    this.loading = true;
    this.mock
      .getProduct(slug)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (p) => {
          if (p) {
            this.product.set(p);
            this.selectedImage.set((p.imageUrls && p.imageUrls[0]) || p.primaryImageUrl || '');
            this.seo.setProduct(p);
            this.jsonLd.setProductSchema({
              name: p.name,
              description: p.specs ? Object.values(p.specs).join(', ') : undefined,
              imageUrls: p.imageUrls || (p.primaryImageUrl ? [p.primaryImageUrl] : []),
              price: p.price,
              brandName: p.brandName,
              sku: p.id,
              inStock: p.status === 'ACTIVE',
              rating: p.rating,
              reviewCount: p.reviewCount,
            });
            this.trackView(p);
            this.loadReviews();
            this.loadRelated(slug);
            if (p.id != null) this.loadCollabRecs(p.id);
          }
          this.loading = false;
          this.cdr.markForCheck();
        },
        error: () => {
          this.loading = false;
          this.cdr.markForCheck();
        },
      });
  }

  private loadReviews() {
    const skuId = this.product()?.id;
    if (!skuId) return;

    this.ratingService
      .getSkuRatings(skuId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((r) => {
        if (r && r.length > 0) {
          this.reviews = r.map((item) => ({
            id: item.id,
            userId: item.userId,
            fullName: `Khách hàng #${item.userId}`,
            rating: item.score,
            comment: item.comment,
            images: item.imageUrls,
            createdAt: item.createdAt,
            status: 'APPROVED',
            skuId: item.skuId,
          }));
          this.cdr.markForCheck();
        } else {
          this.mock
            .getReviews()
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe((mockR) => {
              this.reviews = mockR;
              this.cdr.markForCheck();
            });
        }
      });

    this.ratingService
      .getSkuSummary(skuId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((summary) => this.ratingSummary.set(summary));
  }

  private trackView(p: Sku) {
    this.http
      .post(ApiEndpoints.catalog.skuView(p.id), {
        componentCategory: p.categoryName ?? '',
        price: p.price,
        specs: p.specs ?? {},
      })
      .pipe(
        catchError(() => of(null)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe();
  }

  private loadRelated(slug: string) {
    const id = this.product()?.id;
    if (id == null) {
      this.loadRelatedMock(slug);
      return;
    }
    this.http
      .get<Sku[]>(`${ApiEndpoints.aiSimilar}/${id}`)
      .pipe(
        catchError(() => this.mock.getRelatedProducts(slug)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((r) => (this.relatedProducts = Array.isArray(r) ? r : []));
  }

  private loadCollabRecs(skuId: number) {
    this.http
      .get<number[]>(ApiEndpoints.ai.collaborativeRec(skuId))
      .pipe(
        catchError(() => of([] as number[])),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((rawIds: number[] | { data?: number[] }) => {
        const ids: number[] = Array.isArray(rawIds)
          ? rawIds
          : Array.isArray(rawIds?.data)
            ? rawIds.data
            : [];
        if (!ids || ids.length === 0) return;
        const skuCalls = ids.slice(0, 6).map((id) =>
          this.http.get<Sku>(ApiEndpoints.catalog.skuDetail(id)).pipe(catchError(() => of(null))),
        );
        forkJoin(skuCalls)
          .pipe(takeUntilDestroyed(this.destroyRef))
          .subscribe((results) => {
            this.collabProducts.set(results.filter((s): s is Sku => s !== null));
          });
      });
  }

  private loadRelatedMock(slug: string) {
    this.mock
      .getRelatedProducts(slug)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((r) => {
        this.relatedProducts = r;
        this.cdr.markForCheck();
      });
  }

  selectImage(index: number) {
    this.selectedIndex = index;
    const p = this.product();
    if (p?.imageUrls?.[index]) {
      this.selectedImage.set(p.imageUrls[index]);
    } else if (p?.primaryImageUrl) {
      this.selectedImage.set(p.primaryImageUrl);
    }
  }

  decrementQty() {
    if (this.quantity > 1) this.quantity--;
  }

  incrementQty() {
    const p = this.product();
    if (p?.stockAvailable && this.quantity < p.stockAvailable) this.quantity++;
  }

  addToCart(p: Sku) {
    this.cartStore.addItem(p.id, this.quantity);
  }

  buyNow(p: Sku) {
    this.cartStore.addItem(p.id, this.quantity);
    this.router.navigate(['/checkout']);
  }

  sanitizedDescription = computed<string>(() => {
    const p = this.product();
    let desc = p?.description || '';
    if (!desc || desc.trim().length === 0) {
      desc = `<p class="text-muted leading-relaxed">${p?.name || 'Sản phẩm'} — Sản phẩm chính hãng phân phối tại DAWN PC Retail. Được bảo hành chính hãng đầy đủ, kiểm tra kỹ lưỡng trước khi xuất kho.</p>`;
    } else {
      desc = desc.replace(/src="\/\//gi, 'src="https://');
      // Strip dead hstatic.net images and relative broken image paths that 404
      desc = desc.replace(/<img[^>]*src=["'](?:https?:\/\/file\.hstatic\.net\/[^"']+|(?!\s*https?:\/\/)[^"']+)["'][^>]*>/gi, '');
      desc = desc.replace(/<img /gi, '<img class="max-w-full h-auto rounded-xl mx-auto my-4 shadow-sm" loading="lazy" ');
    }
    // Rely on Angular's built-in HTML sanitizer via [innerHTML] (no bypassSecurityTrustHtml — prevents Stored XSS)
    return desc;
  });

  specEntries = computed<{ key: string; value: string }[]>(() => {
    const p = this.product();
    if (!p) return [];
    const entries: { key: string; value: string }[] = [];
    const seen = new Set<string>();

    const addEntry = (k: string, v: unknown) => {
      if (!k) return;
      const keyLower = k.trim().toLowerCase();
      if (keyLower === 'raw' || keyLower === 'facets' || keyLower === 'builder') return;
      if (v != null && typeof v !== 'object') {
        const trimmedKey = k.trim();
        const trimmedVal = String(v).trim();
        if (trimmedKey && trimmedVal && !seen.has(trimmedKey)) {
          seen.add(trimmedKey);
          entries.push({ key: trimmedKey, value: trimmedVal });
        }
      }
    };

    if (p.specs && typeof p.specs === 'object') {
      const specsRecord = p.specs as Record<string, unknown>;
      const rawObj = specsRecord['raw'];
      if (rawObj && typeof rawObj === 'object') {
        for (const [k, v] of Object.entries(rawObj)) addEntry(k, v);
      }
      const facetsObj = specsRecord['facets'];
      if (facetsObj && typeof facetsObj === 'object') {
        for (const [k, v] of Object.entries(facetsObj)) addEntry(k, v);
      }
      for (const [k, v] of Object.entries(p.specs)) {
        addEntry(k, v);
      }
    }

    if (entries.length === 0 && p.specChips && p.specChips.length > 0) {
      for (const chip of p.specChips) {
        addEntry(chip.label, chip.value);
      }
    }

    return entries;
  });
}
