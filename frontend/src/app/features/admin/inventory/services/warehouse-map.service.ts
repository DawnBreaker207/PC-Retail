import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { ApiEndpoints } from '@core/api/api.endpoints';

export interface ProductInBin {
  skuId: number;
  name: string;
  skuCode: string;
  quantity: number;
  trackingType: 'SERIALIZED' | 'BULK';
  serials: string[];
}

export interface BinItem {
  id: string;
  zoneCode: string;
  shelfCode: string;
  binCode: string;
  fullCode: string;
  productCount: number;
  maxCapacity: number;
  isActive: boolean;
  boxCount: number;
  products: ProductInBin[];
}

export interface ShelfItem {
  shelfCode: string;
  shelfName: string;
  bins: BinItem[];
}

export interface ZoneItem {
  zoneCode: string;
  zoneName: string;
  category: string;
  description: string;
  shelves: ShelfItem[];
}

@Injectable({ providedIn: 'root' })
export class WarehouseMapService {
  private http = inject(HttpClient);

  getMap(): Observable<ZoneItem[]> {
    return this.http.get<ZoneItem[]>(ApiEndpoints.warehouseMap.base).pipe(map((r) => r ?? []));
  }

  addZone(payload: {
    zoneCode: string;
    zoneName?: string;
    category: string;
    description?: string;
  }): Observable<ZoneItem> {
    return this.http.post<ZoneItem>(ApiEndpoints.warehouseMap.zones, payload);
  }

  deleteZone(zoneCode: string): Observable<void> {
    return this.http.delete<void>(ApiEndpoints.warehouseMap.zone(zoneCode)).pipe(map(() => undefined));
  }

  addShelf(zoneCode: string): Observable<ShelfItem> {
    return this.http.post<ShelfItem>(ApiEndpoints.warehouseMap.shelves(zoneCode), {});
  }

  addBin(zoneCode: string, shelfCode: string): Observable<BinItem> {
    return this.http.post<BinItem>(ApiEndpoints.warehouseMap.bins(zoneCode, shelfCode), {});
  }

  updateBin(binId: string, patch: { maxCapacity?: number; isActive?: boolean }): Observable<BinItem> {
    return this.http.patch<BinItem>(ApiEndpoints.warehouseMap.bin(binId), patch);
  }

  deleteBin(binId: string): Observable<void> {
    return this.http.delete<void>(ApiEndpoints.warehouseMap.bin(binId)).pipe(map(() => undefined));
  }

  relocate(payload: { sourceBinId: string; targetBinId: string; quantity: number }): Observable<void> {
    return this.http.post<void>(ApiEndpoints.warehouseMap.relocate, payload).pipe(map(() => undefined));
  }
}
