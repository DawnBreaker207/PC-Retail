import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { ApiEndpoints } from '@core/api/api.endpoints';
import { InstallmentPlanDto } from '@core/models/common.model';
import { Observable, map, of, catchError } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class InstallmentService {
  private http = inject(HttpClient);

  getPlans(): Observable<InstallmentPlanDto[]> {
    return this.http.get<InstallmentPlanDto[] | { data?: InstallmentPlanDto[] }>(ApiEndpoints.payment.installmentPlans).pipe(
      map((res) => (Array.isArray(res) ? res : res?.data ?? [])),
      catchError(() =>
        of([
          { provider: 'HD_SAISON', displayName: 'HD SAISON', terms: [3, 6, 9, 12], minAmount: 2000000 },
          { provider: 'SHINHAN', displayName: 'Shinhan Finance', terms: [6, 9, 12], minAmount: 3000000 },
          { provider: 'MOMO_PAY_LATER', displayName: 'MoMo Trả Sau', terms: [3, 6], minAmount: 1000000 },
          { provider: 'ZALOPAY_PAY_LATER', displayName: 'ZaloPay Trả Sau', terms: [3, 6], minAmount: 1000000 },
          { provider: 'FUNDIIN', displayName: 'Fundiin - Mua trước trả sau', terms: [3, 6, 9, 12], minAmount: 1500000 },
        ])
      )
    );
  }

  calculateMonthlyPayment(price: number, downPaymentPercent: number, months: number): {
    downPaymentAmount: number;
    remainingAmount: number;
    monthlyAmount: number;
  } {
    const downPaymentAmount = Math.round((price * downPaymentPercent) / 100);
    const remainingAmount = Math.max(0, price - downPaymentAmount);
    const safeMonths = months > 0 ? months : 1;
    const monthlyAmount = Math.round(remainingAmount / safeMonths);
    return { downPaymentAmount, remainingAmount, monthlyAmount };
  }
}
