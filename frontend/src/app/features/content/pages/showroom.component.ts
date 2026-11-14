import { Component, OnInit, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideAngularModule, MapPin, Phone, Clock, ChevronRight, Store, CheckCircle2 } from 'lucide-angular';
import { HlmBreadcrumbDirective, HlmBreadcrumbLinkDirective, HlmBreadcrumbCurrentDirective } from '@shared/ui/breadcrumb';
import { HlmButtonDirective } from '@shared/ui/button';
import { StoreService } from '@core/services/store.service';
import { StoreDto } from '@core/models/common.model';

@Component({
  selector: 'app-showroom',
  standalone: true,
  imports: [
    RouterLink,
    LucideAngularModule,
    HlmBreadcrumbDirective,
    HlmBreadcrumbLinkDirective,
    HlmBreadcrumbCurrentDirective,
    HlmButtonDirective,
  ],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './showroom.component.html',
})
export class ShowroomComponent implements OnInit {
  private storeService = inject(StoreService);

  readonly ChevronRight = ChevronRight;
  readonly MapPin = MapPin;
  readonly Phone = Phone;
  readonly Clock = Clock;
  readonly StoreIcon = Store;
  readonly CheckIcon = CheckCircle2;

  selectedRegion = signal<string>('ALL');
  stores = signal<StoreDto[]>([]);
  loading = signal(true);

  ngOnInit() {
    this.loadStores();
  }

  setRegion(region: string) {
    this.selectedRegion.set(region);
    this.loadStores(region === 'ALL' ? undefined : region);
  }

  private loadStores(region?: string) {
    this.loading.set(true);
    this.storeService.getStores(region).subscribe({
      next: (data) => {
        this.stores.set(data);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }
}
