import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { ApiEndpoints } from '@core/api/api.endpoints';
import { StoreDto, StoreRequest } from '@core/models/common.model';
import { Observable, map, of, catchError } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class StoreService {
  private http = inject(HttpClient);

  getStores(region?: string): Observable<StoreDto[]> {
    return this.http.get<StoreDto[] | { data?: StoreDto[] }>(ApiEndpoints.stores.list(region)).pipe(
      map((res) => (Array.isArray(res) ? res : res?.data ?? [])),
      catchError(() =>
        of([
          {
            id: 1,
            code: 'HN-01',
            name: 'Chi nhánh Đống Đa',
            address: '180 Thái Hà, Q. Đống Đa, Hà Nội',
            phone: '024.7305.3456',
            regionCode: 'HN',
            active: true,
          },
          {
            id: 2,
            code: 'HN-02',
            name: 'Chi nhánh Hai Bà Trưng',
            address: '79 Trần Đại Nghĩa, Q. Hai Bà Trưng, Hà Nội',
            phone: '024.7305.8899',
            regionCode: 'HN',
            active: true,
          },
          {
            id: 3,
            code: 'HCM-01',
            name: 'Chi nhánh Tân Bình',
            address: '78 Hoàng Hoa Thám, Q. Tân Bình, TP.HCM',
            phone: '028.7108.1800',
            regionCode: 'HCM',
            active: true,
          },
          {
            id: 4,
            code: 'HCM-02',
            name: 'Chi nhánh Quận 1',
            address: '90 Nguyễn Thị Minh Khai, Q.1, TP.HCM',
            phone: '028.7108.6688',
            regionCode: 'HCM',
            active: true,
          },
        ])
      )
    );
  }

  createStore(req: StoreRequest): Observable<StoreDto> {
    return this.http.post<StoreDto | { data?: StoreDto }>(ApiEndpoints.stores.admin, req).pipe(
      map((res) => ('data' in res && res.data ? res.data : (res as StoreDto)))
    );
  }

  updateStore(id: number, req: StoreRequest): Observable<StoreDto> {
    return this.http.put<StoreDto | { data?: StoreDto }>(ApiEndpoints.stores.adminDetail(id), req).pipe(
      map((res) => ('data' in res && res.data ? res.data : (res as StoreDto)))
    );
  }

  deactivateStore(id: number): Observable<void> {
    return this.http.delete<void>(ApiEndpoints.stores.adminDetail(id));
  }
}
