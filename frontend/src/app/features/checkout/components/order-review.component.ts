import { Component, input, output, model, inject, signal, computed, ChangeDetectionStrategy, OnInit } from '@angular/core';
import { LucideAngularModule, MapPin, Loader2, Store, Truck, Building2, CreditCard, Banknote, Calendar, BadgePercent, ShieldCheck, RotateCcw, PackageCheck } from 'lucide-angular';
import { HlmButtonDirective } from '@shared/ui/button';
import { HlmSeparatorDirective } from '@shared/ui/separator';
import { CurrencyFormatPipe } from '@shared/pipes/currency-format.pipe';
import { CartItem, ShippingAddress, TaxInfo, FulfillmentType, PaymentMethod, InstallmentPlanDto } from '@core/models/common.model';
import { InstallmentService } from '@core/services/installment.service';

export interface PlaceOrderPayload {
  method: PaymentMethod;
  installmentProvider?: string;
  installmentMonths?: number;
}

@Component({
  selector: 'app-order-review',
  standalone: true,
  imports: [LucideAngularModule, HlmButtonDirective, HlmSeparatorDirective, CurrencyFormatPipe],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './order-review.component.html',
})
export class OrderReviewComponent implements OnInit {
  private installmentService = inject(InstallmentService);

  shippingAddress = input<ShippingAddress | null>(null);
  fulfillmentType = input<FulfillmentType>('DELIVERY');
  taxInfo = input<TaxInfo | undefined>(undefined);
  invoiceRequested = input(false);
  items = input<CartItem[]>([]);
  total = input(0);
  isPlacing = input(false);

  paymentMethod = model<PaymentMethod>('ONLINE');
  selectedProvider = model<string>('HD_SAISON');
  selectedMonths = model<number>(6);

  installmentPlans = signal<InstallmentPlanDto[]>([]);

  back = output();
  placeOrder = output<PlaceOrderPayload>();

  readonly MapPinIcon = MapPin;
  readonly LoaderIcon = Loader2;
  readonly StoreIcon = Store;
  readonly TruckIcon = Truck;
  readonly BuildingIcon = Building2;
  readonly CreditCardIcon = CreditCard;
  readonly BanknoteIcon = Banknote;
  readonly CalendarIcon = Calendar;
  readonly BadgePercentIcon = BadgePercent;
  readonly ShieldCheckIcon = ShieldCheck;
  readonly RotateCcwIcon = RotateCcw;
  readonly PackageCheckIcon = PackageCheck;

  ngOnInit() {
    this.installmentService.getPlans().subscribe((plans) => {
      this.installmentPlans.set(plans);
      if (plans.length > 0 && !plans.some((p) => p.provider === this.selectedProvider())) {
        this.selectedProvider.set(plans[0].provider);
      }
    });
  }

  currentPlan = computed(() => {
    return this.installmentPlans().find((p) => p.provider === this.selectedProvider()) || this.installmentPlans()[0];
  });

  availableTerms = computed(() => {
    return this.currentPlan()?.terms || [3, 6, 9, 12];
  });

  monthlyEstimate = computed(() => {
    const months = this.selectedMonths() || 6;
    return Math.round(this.total() / months);
  });

  onSelectProvider(provider: string) {
    this.selectedProvider.set(provider);
    const plan = this.installmentPlans().find((p) => p.provider === provider);
    if (plan && plan.terms.length > 0 && !plan.terms.includes(this.selectedMonths())) {
      this.selectedMonths.set(plan.terms[0]);
    }
  }

  submitOrder() {
    this.placeOrder.emit({
      method: this.paymentMethod(),
      installmentProvider: this.paymentMethod() === 'INSTALLMENT' ? this.selectedProvider() : undefined,
      installmentMonths: this.paymentMethod() === 'INSTALLMENT' ? this.selectedMonths() : undefined,
    });
  }
}
