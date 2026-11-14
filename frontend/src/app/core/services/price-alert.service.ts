import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { ApiEndpoints } from '@core/api/api.endpoints';
import { PriceAlertDto } from '@core/models/common.model';
import { Observable, map } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class PriceAlertService {
  private http = inject(HttpClient);

  subscribe(skuId: number, targetPrice: number, userEmail: string): Observable<void> {
    return this.http
      .post<any>(ApiEndpoints.priceAlerts.subscribe(skuId), { targetPrice, userEmail })
      .pipe(map((res) => res?.data ?? res));
  }

  unsubscribe(skuId: number): Observable<void> {
    return this.http
      .delete<any>(ApiEndpoints.priceAlerts.unsubscribe(skuId))
      .pipe(map((res) => res?.data ?? res));
  }

  getMyAlerts(): Observable<PriceAlertDto[]> {
    return this.http
      .get<any>(ApiEndpoints.priceAlerts.myAlerts)
      .pipe(map((res) => (Array.isArray(res) ? res : res?.data ?? []) as PriceAlertDto[]));
  }
}
