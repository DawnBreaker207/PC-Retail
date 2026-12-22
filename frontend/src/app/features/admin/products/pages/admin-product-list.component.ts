import { Component, inject, DestroyRef, signal, ChangeDetectionStrategy } from '@angular/core';
import { NgClass } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpClient, HttpParams } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import {
  LucideAngularModule,
  Plus,
  Search,
  Edit2,
  Trash2,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  Loader2,
  Upload,
  FileSpreadsheet,
} from 'lucide-angular';
import { HlmButtonDirective } from '@shared/ui/button';
import { HlmInputDirective } from '@shared/ui/input';
import { HlmSelectDirective } from '@shared/ui/select';
import { HlmBadgeDirective } from '@shared/ui/badge';
import { HlmTooltipDirective } from '@shared/ui/tooltip';
import {
  HlmTableDirective,
  HlmTableHeaderDirective,
  HlmTableBodyDirective,
  HlmTableRowDirective,
  HlmTableHeadDirective,
  HlmTableCellDirective,
} from '@shared/ui/table';
import {
  HlmDialogOverlayDirective,
  HlmDialogContentDirective,
  HlmDialogHeaderDirective,
  HlmDialogTitleDirective,
  HlmDialogDescriptionDirective,
  HlmDialogFooterDirective,
} from '@shared/ui/dialog';
import {
  HlmSheetOverlayDirective,
  HlmSheetContentDirective,
  HlmSheetHeaderDirective,
  HlmSheetTitleDirective,
  HlmSheetDescriptionDirective,
} from '@shared/ui/sheet';
import { ToastService } from '@core/services/toast.service';
import { CurrencyFormatPipe } from '@shared/pipes/currency-format.pipe';
import { FallbackImageDirective } from '@shared/directives/fallback-image.directive';
import { ApiEndpoints } from '@core/api/api.endpoints';
import { MockDataService } from '@core/services/mock-data.service';
import { Sku } from '@core/models/common.model';
import { ProductFormComponent } from '../components/product-form.component';

interface SkuResponse {
  id: number;
  name: string;
  slug?: string;
  price?: number | string;
  originalPrice?: number | string;
  imageUrls?: string[];
  primaryImageUrl?: string;
  brandId?: number;
  brandName?: string;
  categoryId?: number;
  categoryName?: string;
  status?: string;
  soldCount?: number;
  stockAvailable?: number;
  specs?: Record<string, string>;
  rating?: number;
  reviewCount?: number;
}

@Component({
  selector: 'app-admin-product-list',
  standalone: true,
  imports: [
    NgClass,
    FormsModule,
    LucideAngularModule,
    HlmButtonDirective,
    HlmInputDirective,
    HlmSelectDirective,
    HlmBadgeDirective,
    HlmTableDirective,
    HlmTableHeaderDirective,
    HlmTableBodyDirective,
    HlmTableRowDirective,
    HlmTableHeadDirective,
    HlmTableCellDirective,
    HlmTooltipDirective,
    HlmDialogOverlayDirective,
    HlmDialogContentDirective,
    HlmDialogHeaderDirective,
    HlmDialogTitleDirective,
    HlmDialogDescriptionDirective,
    HlmDialogFooterDirective,
    HlmSheetOverlayDirective,
    HlmSheetContentDirective,
    HlmSheetHeaderDirective,
    HlmSheetTitleDirective,
    HlmSheetDescriptionDirective,
    CurrencyFormatPipe,
    FallbackImageDirective,
    ProductFormComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './admin-product-list.component.html',
})
export class AdminProductListComponent {
  private http = inject(HttpClient);
  private destroyRef = inject(DestroyRef);
  private toast = inject(ToastService);
  private mock = inject(MockDataService);

  readonly Plus = Plus;
  readonly Search = Search;
  readonly Edit2 = Edit2;
  readonly Trash2 = Trash2;
  readonly ChevronLeft = ChevronLeft;
  readonly ChevronRight = ChevronRight;
  readonly AlertCircle = AlertCircle;
  readonly Loader2 = Loader2;
  readonly UploadIcon = Upload;
  readonly FileSpreadsheetIcon = FileSpreadsheet;

  categories = signal<{ id: number; name: string; slug: string }[]>([]);
  brands = signal<{ id: number; name: string }[]>([]);

  products = signal<Sku[]>([]);
  loading = signal(false);
  search = signal('');
  categoryFilter = signal('');
  brandFilter = signal('');
  statusFilter = signal('');
  total = signal(0);
  page = 1;
  size = 20;
  pageSizeOptions = [10, 20, 50];

  // Batch import state
  importModalOpen = signal(false);
  importFile = signal<File | null>(null);
  importing = signal(false);

  // Spartan Form Dialog State
  formModalProduct = signal<Sku | null | 'create'>(null);

  // Spartan Delete Confirm Dialog
  deleteTargetId = signal<number | null>(null);

  constructor() {
    this.loadFilters();
    this.loadData();
  }

  private loadFilters() {
    this.http
      .get<{ id: number; name: string; slug: string }[] | { data?: { id: number; name: string; slug: string }[] }>(ApiEndpoints.catalog.categories)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          const list = Array.isArray(res) ? res : res?.data ?? [];
          this.categories.set(list.map((c) => ({ id: c.id, name: c.name, slug: c.slug })));
        },
        error: () => undefined,
      });

    this.http
      .get<{ id: number; name: string }[] | { data?: { id: number; name: string }[] }>(ApiEndpoints.catalog.brands)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          const list = Array.isArray(res) ? res : res?.data ?? [];
          this.brands.set(list.map((b) => ({ id: b.id, name: b.name })));
        },
        error: () => undefined,
      });
  }

  onSearch() {
    this.page = 1;
    this.loadData();
  }

  onCategoryChange(v: string) {
    this.categoryFilter.set(v);
    this.page = 1;
    this.loadData();
  }

  onBrandChange(v: string) {
    this.brandFilter.set(v);
    this.page = 1;
    this.loadData();
  }

  onStatusChange(v: string) {
    this.statusFilter.set(v);
    this.page = 1;
    this.loadData();
  }

  private loadData() {
    this.loading.set(true);
    let params = new HttpParams().set('page', this.page - 1).set('size', this.size);
    if (this.search()) {
      params = params.set('search', this.search().trim());
      params = params.set('q', this.search().trim());
    }
    if (this.categoryFilter()) {
      params = params.set('category', this.categoryFilter());
    }
    if (this.brandFilter()) {
      const matchBrand = this.brands().find((b) => b.name.toLowerCase() === this.brandFilter().toLowerCase());
      if (matchBrand) {
        params = params.set('brandId', String(matchBrand.id));
      } else {
        params = params.set('brand', this.brandFilter());
      }
    }
    if (this.statusFilter()) {
      params = params.set('status', this.statusFilter());
    }

    this.http
      .get<{ data?: { content?: SkuResponse[]; pagination?: { totalElements?: number }; totalElements?: number }; content?: SkuResponse[]; pagination?: { totalElements?: number }; totalElements?: number } | SkuResponse[]>(ApiEndpoints.admin.products, { params })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          const payload = !Array.isArray(res) && res?.data ? res.data : res;
          const content: SkuResponse[] = Array.isArray(payload) ? payload : (payload?.content ?? []);
          const total = !Array.isArray(payload)
            ? (payload?.pagination?.totalElements ?? payload?.totalElements ?? content.length)
            : content.length;

          const brandMap = new Map(this.brands().map((b) => [b.id, b.name]));
          const catMap = new Map(this.categories().map((c) => [c.id, c.name]));

          const mapped: Sku[] = content.map((item) => {
            const images = this.mock.sanitizeImages(
              item.imageUrls ?? [],
              item.primaryImageUrl,
              item.categoryName,
              item.id || 1,
            );
            return {
              id: item.id,
              name: item.name,
              slug: item.slug || String(item.id),
              price: Number(item.price || 0),
              originalPrice: item.originalPrice ? Number(item.originalPrice) : undefined,
              imageUrls: images,
              brandName: item.brandName || (item.brandId !== undefined ? brandMap.get(item.brandId) : undefined) || 'DAWN',
              categoryName: item.categoryName || (item.categoryId !== undefined ? catMap.get(item.categoryId) : undefined) || 'Linh kiện',
              status: item.status || 'ACTIVE',
              soldCount: item.soldCount || 0,
              stockAvailable: item.stockAvailable ?? 10,
              specs: item.specs || {},
              rating: item.rating ?? 5.0,
              reviewCount: item.reviewCount ?? 0,
            };
          });

          this.products.set(mapped);
          this.total.set(total);
          this.loading.set(false);
        },
        error: (err) => {
          console.error('Failed to load admin products:', err);
          this.products.set([]);
          this.total.set(0);
          this.loading.set(false);
        },
      });
  }

  onPageChange(page: number) {
    if (page < 1 || page > this.totalPages) return;
    this.page = page;
    this.loadData();
  }

  onPageSizeChange(size: number) {
    this.size = size;
    this.page = 1;
    this.loadData();
  }

  get totalPages(): number {
    return Math.max(1, Math.ceil(this.total() / this.size));
  }

  openCreateModal() {
    this.formModalProduct.set('create');
  }

  openEditModal(sku: Sku) {
    this.formModalProduct.set(sku);
  }

  closeFormModal() {
    this.formModalProduct.set(null);
  }

  openImportModal() {
    this.importFile.set(null);
    this.importModalOpen.set(true);
  }

  closeImportModal() {
    this.importModalOpen.set(false);
    this.importFile.set(null);
  }

  onFileSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      this.importFile.set(input.files[0]);
    }
  }

  uploadImportFile() {
    const file = this.importFile();
    if (!file) {
      this.toast.error('Vui lòng chọn file Excel (.xlsx)');
      return;
    }

    this.importing.set(true);
    const formData = new FormData();
    formData.append('file', file);

    this.http
      .post(ApiEndpoints.catalog.importSku, formData)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.importing.set(false);
          this.toast.success('Đã gửi tác vụ nhập sản phẩm hàng loạt thành công!');
          this.closeImportModal();
          this.loadData();
        },
        error: (err) => {
          this.importing.set(false);
          console.error('Import products error:', err);
          this.toast.error(err?.error?.message || 'Nhập dữ liệu từ Excel thất bại');
        },
      });
  }

  onFormSaved() {
    this.closeFormModal();
    this.loadData();
  }

  confirmDelete(id: number) {
    this.deleteTargetId.set(id);
  }

  cancelDelete() {
    this.deleteTargetId.set(null);
  }

  executeDelete() {
    const id = this.deleteTargetId();
    if (!id) return;
    this.http
      .delete(ApiEndpoints.admin.productDetail(id))
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.toast.success('Xóa sản phẩm thành công');
          this.cancelDelete();
          this.loadData();
        },
        error: () => this.toast.error('Xóa sản phẩm thất bại'),
      });
  }
}
