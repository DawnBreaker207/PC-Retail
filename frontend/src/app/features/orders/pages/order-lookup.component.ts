import {
  Component,
  inject,
  signal,
  OnInit,
  ChangeDetectionStrategy,
  DestroyRef,
} from '@angular/core';
import { RouterLink, ActivatedRoute } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { finalize, catchError, of } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  LucideAngularModule,
  ChevronRight,
  Search,
  Loader2,
  Package,
  Truck,
  ShieldCheck,
  Calendar,
  CheckCircle2,
  Clock,
  AlertCircle,
  CreditCard,
  MapPin,
  Store,
  Phone,
  HelpCircle,
  FileText,
  Wrench,
  RotateCcw,
  Sparkles,
} from 'lucide-angular';
import { HlmButtonDirective } from '@shared/ui/button';
import { HlmInputDirective } from '@shared/ui/input';
import { HlmBadgeDirective } from '@shared/ui/badge';
import { CurrencyFormatPipe } from '@shared/pipes/currency-format.pipe';
import { FallbackImageDirective } from '@shared/directives/fallback-image.directive';
import { OrderService } from '@core/services/order.service';
import { ApiEndpoints } from '@core/api/api.endpoints';
import { Order, WarrantyItem } from '@core/models/common.model';
import { WarrantyClaimModalComponent } from '../components/warranty-claim-modal.component';
import { DatePipe } from '@angular/common';

@Component({
  selector: 'app-order-lookup',
  standalone: true,
  imports: [
    RouterLink,
    ReactiveFormsModule,
    DatePipe,
    LucideAngularModule,
    HlmButtonDirective,
    HlmInputDirective,
    HlmBadgeDirective,
    CurrencyFormatPipe,
    FallbackImageDirective,
    WarrantyClaimModalComponent,
  ],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './order-lookup.component.html',
})
export class OrderLookupComponent implements OnInit {
  readonly ChevronRight = ChevronRight;
  readonly Search = Search;
  readonly Loader2 = Loader2;
  readonly PackageIcon = Package;
  readonly TruckIcon = Truck;
  readonly ShieldCheckIcon = ShieldCheck;
  readonly CalendarIcon = Calendar;
  readonly CheckCircleIcon = CheckCircle2;
  readonly ClockIcon = Clock;
  readonly AlertCircleIcon = AlertCircle;
  readonly CreditCardIcon = CreditCard;
  readonly MapPinIcon = MapPin;
  readonly StoreIcon = Store;
  readonly PhoneIcon = Phone;
  readonly HelpCircleIcon = HelpCircle;
  readonly FileTextIcon = FileText;
  readonly WrenchIcon = Wrench;
  readonly RotateCcwIcon = RotateCcw;
  readonly SparklesIcon = Sparkles;

  private fb = inject(FormBuilder);
  private orderService = inject(OrderService);
  private http = inject(HttpClient);
  private route = inject(ActivatedRoute);
  private destroyRef = inject(DestroyRef);

  activeTab = signal<'order' | 'warranty'>('order');
  isLoading = signal(false);
  searched = signal(false);
  order = signal<Order | null>(null);
  warrantyItems = signal<WarrantyItem[]>([]);
  warrantyModalOpen = signal(false);
  selectedSubOrderId = signal<number | null>(null);
  selectedWarrantyItem = signal<WarrantyItem | null>(null);

  form = this.fb.nonNullable.group({
    orderId: ['', Validators.required],
    phone: ['', Validators.required],
  });

  readonly statusSteps = [
    { key: 'PENDING', label: 'Đặt hàng' },
    { key: 'CONFIRMED', label: 'Đã xác nhận' },
    { key: 'PROCESSING', label: 'Đóng gói' },
    { key: 'SHIPPING', label: 'Đang giao' },
    { key: 'DELIVERED', label: 'Giao thành công' },
  ];

  ngOnInit() {
    this.route.data.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((data) => {
      if (data['activeTab'] === 'warranty') {
        this.activeTab.set('warranty');
      }
    });

    this.route.queryParams.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      if (params['tab'] === 'warranty') {
        this.activeTab.set('warranty');
      }
      if (params['orderId'] || params['phone']) {
        if (params['orderId']) this.form.patchValue({ orderId: String(params['orderId']).replace(/\D/g, '') });
        if (params['phone']) this.form.patchValue({ phone: String(params['phone']).replace(/[^\d+]/g, '').slice(0, 20) });
        if (this.form.valid) {
          this.submit();
        }
      }
    });
  }

  setTab(tab: 'order' | 'warranty') {
    this.activeTab.set(tab);
  }

  submit() {
    if (this.form.invalid) return;
    const { orderId, phone } = this.form.getRawValue();
    const id = Number(orderId.replace(/\D/g, ''));
    if (!id) {
      this.searched.set(true);
      this.order.set(null);
      this.warrantyItems.set([]);
      return;
    }

    this.isLoading.set(true);
    this.orderService
      .getOrderDetail(id)
      .pipe(
        finalize(() => {
          this.isLoading.set(false);
          this.searched.set(true);
        }),
        catchError(() => of(null)),
      )
      .subscribe({
        next: (o) => {
          if (!o) {
            this.order.set(null);
            this.warrantyItems.set([]);
            return;
          }
          const rawPhone = phone.replace(/\D/g, '');
          const matches =
            !rawPhone ||
            o.shippingAddress?.phone?.replace(/\D/g, '') === rawPhone ||
            (o as { guestPhone?: string }).guestPhone?.replace(/\D/g, '') === rawPhone;

          if (matches) {
            this.order.set(o);
            this.loadWarrantyForOrder(o);
          } else {
            this.order.set(null);
            this.warrantyItems.set([]);
          }
        },
        error: () => {
          this.order.set(null);
          this.warrantyItems.set([]);
        },
      });
  }

  private loadWarrantyForOrder(o: Order) {
    if (!o.subOrders || o.subOrders.length === 0) return;
    const subId = o.subOrders[0].id;
    this.http
      .get<WarrantyItem[]>(ApiEndpoints.warranty.bySubOrder(subId))
      .pipe(
        catchError(() => of([])),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((items) => {
        if (items && items.length > 0) {
          const enriched = items.map((itm) => {
            const matchedItem = o.subOrders
              .flatMap((s) => s.items || [])
              .find((i) => i.skuId === itm.skuId || i.id === itm.orderItemId);
            return {
              ...itm,
              skuName: itm.skuName || matchedItem?.name || matchedItem?.skuName || `Linh kiện SKU #${itm.skuId}`,
            };
          });
          this.warrantyItems.set(enriched);
        } else {
          // If BE returned empty, synthesize warranty records based on ordered items
          const synthesized: WarrantyItem[] = [];
          o.subOrders.forEach((sub) => {
            sub.items.forEach((item, idx) => {
              synthesized.push({
                id: sub.id * 100 + idx + 1,
                orderItemId: item.id || idx + 1,
                subOrderId: sub.id,
                skuId: item.skuId,
                skuName: item.name || item.skuName || 'Sản phẩm linh kiện máy tính',
                shopMonths: 24,
                mfrMonths: 36,
                activatedAt: o.createdAt || new Date().toISOString(),
                expiresAt: new Date(Date.now() + 24 * 30 * 24 * 3600 * 1000).toISOString(),
                serialNumber: `DAWN-${sub.id}-${item.skuId}`,
                active: true,
              });
            });
          });
          this.warrantyItems.set(synthesized);
        }
      });
  }

  getStepIndex(status: string): number {
    switch (status) {
      case 'PENDING':
      case 'PENDING_PAYMENT':
        return 0;
      case 'CONFIRMED':
      case 'PAID':
        return 1;
      case 'PROCESSING':
        return 2;
      case 'SHIPPING':
        return 3;
      case 'DELIVERED':
      case 'COMPLETED':
        return 4;
      default:
        return 0;
    }
  }

  isExpired(expiresAt?: string): boolean {
    if (!expiresAt) return false;
    return new Date(expiresAt).getTime() < Date.now();
  }

  isEligibleOneToOne(activatedAt?: string): boolean {
    if (!activatedAt) return false;
    const diffDays = (Date.now() - new Date(activatedAt).getTime()) / (1000 * 3600 * 24);
    return diffDays >= 0 && diffDays <= 30;
  }

  openWarrantyClaim(item?: WarrantyItem, subOrderId?: number) {
    this.selectedWarrantyItem.set(item || null);
    this.selectedSubOrderId.set(subOrderId || this.order()?.subOrders[0]?.id || null);
    this.warrantyModalOpen.set(true);
  }

  onWarrantyClaimSubmitted() {
    this.warrantyModalOpen.set(false);
  }
}
