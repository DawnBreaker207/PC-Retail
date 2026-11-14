import { HttpInterceptorFn } from '@angular/common/http';
import { timeout } from 'rxjs';

// Server-only: Node can't call relative URLs, so prefix the backend origin.
export const serverUrlInterceptor: HttpInterceptorFn = (req, next) => {
  if (req.url.startsWith('/api/')) {
    const base =
      typeof process !== 'undefined' && process.env['BACKEND_URL']
        ? process.env['BACKEND_URL']
        : 'http://localhost:8080';
    req = req.clone({ url: `${base}${req.url}` });
  }
  // Giới hạn timeout 3s cho các call SSR để tránh SSR server bị treo khi backend chậm
  return next(req).pipe(
    timeout({ each: 3000 }),
  );
};
