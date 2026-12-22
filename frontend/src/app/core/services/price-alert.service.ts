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
      .post<void | { data?: void }>(ApiEndpoints.priceAlerts.subscribe(skuId), { targetPrice, userEmail })
      .pipe(map((res) => (res && typeof res === 'object' && 'data' in res ? res.data : res) as void));
  }

  unsubscribe(skuId: number): Observable<void> {
    return this.http
      .delete<void | { data?: void }>(ApiEndpoints.priceAlerts.unsubscribe(skuId))
      .pipe(map((res) => (res && typeof res === 'object' && 'data' in res ? res.data : res) as void));
  }

  getMyAlerts(): Observable<PriceAlertDto[]> {
    return this.http
      .get<PriceAlertDto[] | { data?: PriceAlertDto[] }>(ApiEndpoints.priceAlerts.myAlerts)
      .pipe(map((res) => (Array.isArray(res) ? res : res?.data ?? [])));
  }
}
