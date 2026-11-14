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
      .post<any>(ApiEndpoints.preOrders.register(skuId), { quantity, userEmail })
      .pipe(map((res) => res?.data ?? res));
  }

  cancel(skuId: number): Observable<void> {
    return this.http
      .delete<any>(ApiEndpoints.preOrders.cancel(skuId))
      .pipe(map((res) => res?.data ?? res));
  }

  getMyPreOrders(): Observable<PreOrderDto[]> {
    return this.http
      .get<any>(ApiEndpoints.preOrders.myPreOrders)
      .pipe(map((res) => (Array.isArray(res) ? res : res?.data ?? []) as PreOrderDto[]));
  }
}
