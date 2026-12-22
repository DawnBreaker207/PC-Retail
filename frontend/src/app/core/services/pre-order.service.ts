import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { ApiEndpoints } from '@core/api/api.endpoints';
import { PreOrderDto } from '@core/models/common.model';
import { Observable, map } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class PreOrderService {
  private http = inject(HttpClient);

  register(skuId: number, quantity: number, userEmail: string): Observable<void> {
    return this.http
      .post<void | { data?: void }>(ApiEndpoints.preOrders.register(skuId), { quantity, userEmail })
      .pipe(map((res) => (res && typeof res === 'object' && 'data' in res ? res.data : res) as void));
  }

  cancel(skuId: number): Observable<void> {
    return this.http
      .delete<void | { data?: void }>(ApiEndpoints.preOrders.cancel(skuId))
      .pipe(map((res) => (res && typeof res === 'object' && 'data' in res ? res.data : res) as void));
  }

  getMyPreOrders(): Observable<PreOrderDto[]> {
    return this.http
      .get<PreOrderDto[] | { data?: PreOrderDto[] }>(ApiEndpoints.preOrders.myPreOrders)
      .pipe(map((res) => (Array.isArray(res) ? res : res?.data ?? [])));
  }
}
