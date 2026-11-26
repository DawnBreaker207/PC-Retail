import { Component, OnInit, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  LucideAngularModule,
  Store,
  Plus,
  Pencil,
  Trash2,
  Phone,
  MapPin,
  X,
  Search,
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
import {
  HlmSheetOverlayDirective,
  HlmSheetContentDirective,
  HlmSheetHeaderDirective,
  HlmSheetTitleDirective,
  HlmSheetDescriptionDirective,
} from '@shared/ui/sheet';
import { StoreService } from '@core/services/store.service';
import { ToastService } from '@core/services/toast.service';
import { StoreDto, StoreRequest } from '@core/models/common.model';

@Component({
  selector: 'app-admin-store-list',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    LucideAngularModule,
    HlmButtonDirective,
    HlmInputDirective,
    HlmTableDirective,
    HlmTableHeaderDirective,
    HlmTableBodyDirective,
    HlmTableRowDirective,
    HlmTableHeadDirective,
    HlmTableCellDirective,
    HlmSheetOverlayDirective,
    HlmSheetContentDirective,
    HlmSheetHeaderDirective,
    HlmSheetTitleDirective,
    HlmSheetDescriptionDirective,
  ],
  templateUrl: './admin-store-list.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminStoreListComponent implements OnInit {
  private storeService = inject(StoreService);
  private toast = inject(ToastService);
  private fb = inject(FormBuilder);

  readonly StoreIcon = Store;
  readonly PlusIcon = Plus;
  readonly PencilIcon = Pencil;
  readonly Trash2Icon = Trash2;
  readonly PhoneIcon = Phone;
  readonly MapPinIcon = MapPin;
  readonly XIcon = X;
  readonly SearchIcon = Search;

  stores = signal<StoreDto[]>([]);
  isLoading = signal(true);
  showModal = signal(false);
  editingStoreId = signal<number | null>(null);

  storeForm = this.fb.nonNullable.group({
    code: ['', [Validators.required, Validators.maxLength(20)]],
    name: ['', [Validators.required, Validators.maxLength(100)]],
    address: ['', Validators.required],
    phone: ['', Validators.required],
    regionCode: ['HN', Validators.required],
  });

  ngOnInit() {
    this.loadStores();
  }

  loadStores() {
    this.isLoading.set(true);
    this.storeService.getStores().subscribe({
      next: (data) => {
        this.stores.set(data);
        this.isLoading.set(false);
      },
      error: () => {
        this.isLoading.set(false);
        this.toast.error('Không thể tải danh sách chi nhánh cửa hàng');
      },
    });
  }

  openCreateModal() {
    this.editingStoreId.set(null);
    this.storeForm.reset({
      code: '',
      name: '',
      address: '',
      phone: '',
      regionCode: 'HN',
    });
    this.showModal.set(true);
  }

  openEditModal(store: StoreDto) {
    this.editingStoreId.set(store.id);
    this.storeForm.setValue({
      code: store.code,
      name: store.name,
      address: store.address || '',
      phone: store.phone || '',
      regionCode: store.regionCode || 'HN',
    });
    this.showModal.set(true);
  }

  saveStore() {
    if (this.storeForm.invalid) {
      this.toast.error('Vui lòng điền đầy đủ các thông tin bắt buộc');
      return;
    }

    const payload: StoreRequest = this.storeForm.getRawValue();
    const id = this.editingStoreId();

    if (id) {
      this.storeService.updateStore(id, payload).subscribe({
        next: () => {
          this.toast.success('Cập nhật chi nhánh thành công');
          this.showModal.set(false);
          this.loadStores();
        },
        error: () => this.toast.error('Không thể cập nhật chi nhánh'),
      });
    } else {
      this.storeService.createStore(payload).subscribe({
        next: () => {
          this.toast.success('Tạo mới chi nhánh thành công');
          this.showModal.set(false);
          this.loadStores();
        },
        error: () => this.toast.error('Không thể tạo mới chi nhánh'),
      });
    }
  }

  deactivate(store: StoreDto) {
    if (!window.confirm(`Bạn có chắc muốn vô hiệu hoá chi nhánh ${store.name} (${store.code})?`)) return;
    this.storeService.deactivateStore(store.id).subscribe({
      next: () => {
        this.toast.success('Đã ngưng hoạt động chi nhánh');
        this.loadStores();
      },
      error: () => this.toast.error('Không thể vô hiệu hoá chi nhánh'),
    });
  }
}
