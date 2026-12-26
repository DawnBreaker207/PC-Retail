import { HttpInterceptorFn } from '@angular/common/http';
import { inject, PLATFORM_ID } from '@angular/core';
import { isPlatformServer } from '@angular/common';
import { Router } from '@angular/router';
import { ToastService } from '@core/services/toast.service';
import { SKIP_ERROR_NOTIFICATION } from '@core/interceptors/http-context.tokens';
import { catchError, throwError } from 'rxjs';

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const platformId = inject(PLATFORM_ID);
  const isServer = isPlatformServer(platformId);
  const router = inject(Router);
  const toast = inject(ToastService);

  return next(req).pipe(
    catchError((error) => {
      // Trên SSR (Server), không điều hướng toàn trang sang /error/500 khi API gặp sự cố,
      // mà để trang render shell HTML bình thường cho browser tiến hành hydrate.
      if (!isServer) {
        // Không điều hướng toàn trang sang /error/500 đối với các API phụ trợ/gợi ý/đánh giá/thông báo
        const isAuxiliary = req.url.includes('/ai/') || req.url.includes('/ratings/') || req.url.includes('/recommendations/') || req.url.includes('/stores') || req.url.includes('/notifications');
        if (error.status === 500 && !isAuxiliary) {
          router.navigate(['/error/500']);
        } else if (error.status === 403) {
          router.navigate(['/error/403']);
        } else if (error.status === 401) {
          // auth.interceptor lo silent refresh; không toast để tránh báo lỗi oan
        } else if (error.error?.message && !isAuxiliary && !req.context.get(SKIP_ERROR_NOTIFICATION)) {
          toast.error(error.error.message);
        }
      }
      return throwError(() => error);
    }),
  );
};
