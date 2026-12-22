import { Component, inject, signal, DestroyRef, ChangeDetectionStrategy } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { catchError, of } from 'rxjs';
import { LucideAngularModule, Wrench, Monitor, PackageOpen, ArrowRight, ChevronRight } from 'lucide-angular';
import { HlmButtonDirective } from '@shared/ui/button';
import { HlmBadgeDirective } from '@shared/ui/badge';
import { HlmSkeletonComponent } from '@shared/ui/skeleton';
import { HlmBreadcrumbDirective, HlmBreadcrumbLinkDirective, HlmBreadcrumbCurrentDirective } from '@shared/ui/breadcrumb';
import { CurrencyFormatPipe } from '@shared/pipes/currency-format.pipe';
import { ResponsePage, BuildTemplate } from '@core/models/common.model';
import { ApiEndpoints } from '@core/api/api.endpoints';

@Component({
  selector: 'app-template-list',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    LucideAngularModule,
    HlmButtonDirective,
    HlmBadgeDirective,
    HlmSkeletonComponent,
    HlmBreadcrumbDirective,
    HlmBreadcrumbLinkDirective,
    HlmBreadcrumbCurrentDirective,
    CurrencyFormatPipe,
  ],
  templateUrl: './template-list.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './template-list.component.css',
})
export class TemplateListComponent {
  private http = inject(HttpClient);
  private destroyRef = inject(DestroyRef);

  readonly WrenchIcon = Wrench;
  readonly MonitorIcon = Monitor;
  readonly PackageOpenIcon = PackageOpen;
  readonly ArrowRightIcon = ArrowRight;
  readonly ChevronRightIcon = ChevronRight;

  templates = signal<BuildTemplate[]>([]);
  loading = signal(true);

  suggestedBuilds = signal<{ label: string; totalPrice: number; slots: { type: string; sku: { name: string; price: number } }[] }[]>([]);
  suggestionsLoading = signal(true);

  constructor() {
    this.loadTemplates();
    this.loadSuggestions();
  }

  private loadSuggestions() {
    this.http
      .get<{ label: string; totalPrice: number; slots: { type: string; sku: { name: string; price: number } }[] }[]>(`${ApiEndpoints.ai.buildSuggestions}?limit=3`)
      .pipe(catchError(() => of([])), takeUntilDestroyed(this.destroyRef))
      .subscribe((res) => {
        this.suggestedBuilds.set(res || []);
        this.suggestionsLoading.set(false);
      });
  }

  private loadTemplates() {
    this.loading.set(true);
    this.http
      .get<ResponsePage<BuildTemplate>>(ApiEndpoints.builder.templates, {
        params: { page: '0', size: '12' },
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.templates.set(res.content || []);
          this.loading.set(false);
        },
        error: () => this.loading.set(false),
      });
  }

  getTags(tags: string[] | undefined): string[] {
    return tags ?? [];
  }
}
