import {
  Component,
  HostListener,
  inject,
  signal,
  PLATFORM_ID,
  ChangeDetectionStrategy,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { RouterLink } from '@angular/router';
import { LucideAngularModule, Phone, MessageCircle, Wrench, ChevronUp, Headphones, X } from 'lucide-angular';
import { HlmButtonDirective } from '@shared/ui/button';
import { HlmTooltipDirective } from '@shared/ui/tooltip';

@Component({
  selector: 'app-floating-support',
  standalone: true,
  imports: [RouterLink, LucideAngularModule, HlmButtonDirective, HlmTooltipDirective],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <aside
      aria-label="Tiện ích liên hệ nhanh"
      class="fixed bottom-5 right-4 sm:right-5 z-40 flex flex-col items-end gap-2 select-none print:hidden"
    >
      @if (expanded()) {
        <div class="flex flex-col items-end gap-2 animate-scale-in mb-1">
          <!-- Xây dựng cấu hình PC nhanh -->
          <a
            routerLink="/pc-builder/custom"
            class="flex items-center gap-2 px-3.5 py-2 rounded-full bg-surface dark:bg-surface-dark border border-border/80 dark:border-border-dark text-ink dark:text-ink-dark text-xs font-semibold shadow-lg hover:border-primary/50 hover:text-primary transition-all"
          >
            <lucide-angular [img]="WrenchIcon" class="w-4 h-4 text-primary" />
            <span>Build PC theo yêu cầu</span>
          </a>

          <!-- Chat Zalo -->
          <a
            href="https://zalo.me/0900000000"
            target="_blank"
            rel="noopener noreferrer"
            class="flex items-center gap-2 px-3.5 py-2 rounded-full bg-blue-600 text-white text-xs font-semibold shadow-lg shadow-blue-500/25 hover:bg-blue-700 transition-all"
          >
            <lucide-angular [img]="MessageCircleIcon" class="w-4 h-4" />
            <span>Chat Zalo 24/7</span>
          </a>

          <!-- Gọi Hotline nhanh -->
          <a
            href="tel:19005301"
            class="flex items-center gap-2 px-3.5 py-2 rounded-full bg-primary text-white text-xs font-semibold shadow-lg shadow-primary/25 hover:bg-primary-dark transition-all"
          >
            <lucide-angular [img]="PhoneIcon" class="w-4 h-4" />
            <span>Hotline: 1900 5301</span>
          </a>
        </div>
      }

      <button
        type="button"
        (click)="expanded.set(!expanded())"
        [attr.aria-expanded]="expanded()"
        aria-label="Hỗ trợ nhanh"
        class="relative flex items-center justify-center w-11 h-11 rounded-full bg-primary text-white shadow-lg shadow-primary/30 hover:bg-primary-dark hover:scale-105 active:scale-95 transition-all cursor-pointer"
      >
        <lucide-angular [img]="expanded() ? XIcon : HeadphonesIcon" class="w-5 h-5 text-white" />
        @if (!expanded()) {
          <span class="absolute -top-0.5 -right-0.5 flex h-3 w-3">
            <span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
            <span class="relative inline-flex rounded-full h-3 w-3 bg-emerald-400 border-2 border-white dark:border-slate-950"></span>
          </span>
        }
      </button>

      <!-- Nút Cuộn lên đầu trang (Back to top) -->
      @if (showBackToTop()) {
        <button
          hlmBtn
          variant="outline"
          size="icon"
          type="button"
          (click)="scrollToTop()"
          aria-label="Cuộn lên đầu trang"
          [hlmTooltip]="'Cuộn lên đầu trang'"
          tooltipPosition="left"
          class="w-10 h-10 rounded-full bg-surface/90 dark:bg-surface-dark/90 backdrop-blur-md border border-border/80 dark:border-border-dark/80 text-foreground hover:bg-primary hover:text-white hover:border-primary shadow-md cursor-pointer"
        >
          <lucide-angular [img]="ChevronUpIcon" class="w-5 h-5" />
        </button>
      }
    </aside>
  `,
})
export class FloatingSupportComponent {
  private platformId = inject(PLATFORM_ID);
  readonly WrenchIcon = Wrench;
  readonly MessageCircleIcon = MessageCircle;
  readonly PhoneIcon = Phone;
  readonly ChevronUpIcon = ChevronUp;
  readonly HeadphonesIcon = Headphones;
  readonly XIcon = X;

  showBackToTop = signal(false);
  expanded = signal(false);

  @HostListener('window:scroll')
  onWindowScroll(): void {
    if (isPlatformBrowser(this.platformId)) {
      this.showBackToTop.set(window.scrollY > 300);
    }
  }

  scrollToTop(): void {
    if (isPlatformBrowser(this.platformId)) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }
}
