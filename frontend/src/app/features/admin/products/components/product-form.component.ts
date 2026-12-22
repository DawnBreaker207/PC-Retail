import {
  Component,
  DestroyRef,
  inject,
  input,
  output,
  OnInit,
  signal,
  ChangeDetectionStrategy,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpClient } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HlmButtonDirective } from '@shared/ui/button';
import { HlmInputDirective } from '@shared/ui/input';
import { HlmSelectDirective } from '@shared/ui/select';
import { HlmLabelDirective } from '@shared/ui/label';
import { HlmTextareaDirective } from '@shared/ui/textarea';
import { ToastService } from '@core/services/toast.service';
import { ApiEndpoints } from '@core/api/api.endpoints';
import { MockDataService } from '@core/services/mock-data.service';
import { Sku } from '@core/models/common.model';

@Component({
  selector: 'app-product-form',
  standalone: true,
  imports: [ReactiveFormsModule, HlmButtonDirective, HlmInputDirective, HlmSelectDirective, HlmLabelDirective, HlmTextareaDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './product-form.component.html',
})
export class ProductFormComponent implements OnInit {
  private fb = inject(FormBuilder);
  private http = inject(HttpClient);
  private destroyRef = inject(DestroyRef);
  private toast = inject(ToastService);
  private mock = inject(MockDataService);

  readonly product = input<Sku | null>(null);
  readonly saved = output<boolean>();
  readonly cancelled = output<void>();

  categories = signal<{ id: number; name: string; slug: string }[]>([]);
  brands = signal<{ id: number; name: string }[]>([]);
  submitting = signal(false);

  form = this.fb.nonNullable.group({
    name: ['', Validators.required],
    brandName: ['', Validators.required],
    categoryName: ['', Validators.required],
    price: [0, [Validators.required, Validators.min(1000)]],
    originalPrice: [null as number | null],
    status: ['ACTIVE', Validators.required],
    imageUrl: ['', Validators.required],
    description: [''],
    stockAvailable: [0, [Validators.min(0)]],
  });

  get isEdit(): boolean {
    return !!this.product();
  }

  ngOnInit() {
    this.http
      .get<{ id: number; name: string; slug: string }[] | { data?: { id: number; name: string; slug: string }[] }>(ApiEndpoints.catalog.categories)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((res) => {
        const list = Array.isArray(res) ? res : res?.data ?? [];
        this.categories.set(list.map((c) => ({ id: c.id, name: c.name, slug: c.slug })));
      });

    this.http
      .get<{ id: number; name: string }[] | { data?: { id: number; name: string }[] }>(ApiEndpoints.catalog.brands)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((res) => {
        const list = Array.isArray(res) ? res : res?.data ?? [];
        this.brands.set(list.map((b) => ({ id: b.id, name: b.name })));
      });

    const p = this.product();
    if (p) {
      this.form.patchValue({
        name: p.name ?? '',
        brandName: p.brandName ?? '',
        categoryName: p.categoryName ?? '',
        price: p.price ?? 0,
        originalPrice: p.originalPrice ?? null,
        status: p.status ?? 'ACTIVE',
        imageUrl: p.imageUrls?.[0] ?? '',
        description: p.description ?? '',
        stockAvailable: p.stockAvailable ?? 0,
      });
    }
  }

  cancel() {
    this.cancelled.emit();
  }

  submit() {
    if (this.form.invalid) return;
    this.submitting.set(true);
    const val = this.form.getRawValue();

    const matchedBrand = this.brands().find((b) => b.name.toLowerCase() === val.brandName.toLowerCase());
    const matchedCat = this.categories().find((c) => c.name.toLowerCase() === val.categoryName.toLowerCase());

    const body: Record<string, unknown> = {
      name: val.name,
      description: val.description,
      price: val.price,
      status: val.status,
      imageUrls: [val.imageUrl],
      brandId: matchedBrand?.id ?? 1,
      categoryId: matchedCat?.id ?? 1,
      skuCode: this.product()?.id ? String(this.product()?.id) : 'SKU-' + Date.now().toString(36).toUpperCase(),
    };

    const currentProd = this.product();
    const request$ =
      this.isEdit && currentProd
        ? this.http.put(ApiEndpoints.admin.productDetail(currentProd.id), body)
        : this.http.post(ApiEndpoints.admin.products, body);

    request$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.submitting.set(false);
        this.toast.success(
          this.isEdit ? 'Cập nhật sản phẩm thành công' : 'Thêm sản phẩm thành công',
        );
        this.saved.emit(true);
      },
      error: () => {
        this.submitting.set(false);
        this.toast.error('Thao tác thất bại');
      },
    });
  }
}
