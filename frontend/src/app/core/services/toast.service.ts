import { isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, inject, signal } from '@angular/core';

export interface ToastItem {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  message: string;
}

const MAX_TOASTS = 3;

@Injectable({ providedIn: 'root' })
export class ToastService {
  private readonly platformId = inject(PLATFORM_ID);
  toasts = signal<ToastItem[]>([]);

  show(message: string, type: ToastItem['type'] = 'info', duration = 3500) {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    const normalized = this.normalizeMessage(message);
    if (!normalized) {
      return;
    }

    // Deduplicate identical active toasts to prevent toast storms during network blips
    if (this.toasts().some((t) => t.type === type && t.message === normalized)) {
      return;
    }

    const id = Math.random().toString(36).substring(2, 9);
    this.toasts.update((t) => [...t.slice(-(MAX_TOASTS - 1)), { id, type, message: normalized }]);
    setTimeout(() => this.dismiss(id), duration);
  }

  success(msg: string) {
    this.show(msg, 'success');
  }

  error(msg: string) {
    this.show(msg, 'error');
  }

  warning(msg: string) {
    this.show(msg, 'warning');
  }

  info(msg: string) {
    this.show(msg, 'info');
  }

  dismiss(id: string) {
    this.toasts.update((t) => t.filter((x) => x.id !== id));
  }

  private normalizeMessage(raw: string): string {
    const msg = (raw ?? '').trim();
    if (!msg) {
      return '';
    }
    const lower = msg.toLowerCase();
    if (lower === 'fetch failed' || lower.includes('failed to fetch') || lower.includes('networkerror')) {
      return 'Không thể kết nối máy chủ, vui lòng thử lại sau.';
    }
    return msg;
  }
}
