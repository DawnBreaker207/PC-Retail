import { ErrorHandler, Injectable, inject } from '@angular/core';
import { ToastService } from '@core/services/toast.service';

/**
 * Enterprise Global Error Handler
 * Catches all unhandled runtime exceptions, logs to console with context,
 * displays user-friendly toast notification to avoid white-screen crashes,
 * and maintains application stability in zoneless mode.
 */
@Injectable()
export class GlobalErrorHandler implements ErrorHandler {
  private toast = inject(ToastService);
  private lastErrorTimestamp = 0;
  private readonly THROTTLE_WINDOW_MS = 2000;

  handleError(error: unknown): void {
    const now = Date.now();
    const message =
      error instanceof Error
        ? error.message
        : typeof error === 'string'
          ? error
          : 'Đã có lỗi bất ngờ xảy ra.';

    // Always log full error trace for debugging and monitoring
    console.error('[GlobalErrorHandler] Uncaught application exception:', error);

    // Throttle user toast notifications to prevent spamming under cascading errors
    if (now - this.lastErrorTimestamp > this.THROTTLE_WINDOW_MS) {
      this.lastErrorTimestamp = now;

      // Filter out benign navigation cancellations or user aborts
      if (
        message.includes('Navigation cancelled') ||
        message.includes('AbortError') ||
        message.includes('Loading chunk')
      ) {
        return;
      }

      this.toast.error(
        'Có lỗi xảy ra trong quá trình xử lý. Hệ thống đã tự động ghi nhận và phục hồi.'
      );
    }
  }
}
