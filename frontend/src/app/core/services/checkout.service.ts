import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { ApiEndpoints } from '@core/api/api.endpoints';
import { CheckoutRequest, CheckoutResponse, VnpayInitResponse } from '@core/models/common.model';
import { map } from 'rxjs';

interface Wrapped<T> {
  data?: T;
}

function unwrap<T>(res: T | Wrapped<T>): T {
  return res && typeof res === 'object' && 'data' in res && res.data !== undefined ? res.data : (res as T);
}

@Injectable({ providedIn: 'root' })
export class CheckoutService {
  private http = inject(HttpClient);

  checkout(data: CheckoutRequest) {
    const headers = new HttpHeaders().set('Idempotency-Key', data.idempotencyKey);
    return this.http.post<CheckoutResponse | Wrapped<CheckoutResponse>>(ApiEndpoints.orders.checkout, data, { headers }).pipe(
      map(unwrap)
    );
  }

  guestCheckout(data: {
    idempotencyKey: string;
    fulfillmentType: string;
    shippingAddress: unknown;
    guestToken: string;
    guestPhone?: string;
    paymentMethod?: 'ONLINE' | 'COD' | 'INSTALLMENT';
    installmentProvider?: string;
    installmentMonths?: number;
  }) {
    return this.http.post<CheckoutResponse | Wrapped<CheckoutResponse>>(ApiEndpoints.orders.guestCheckout, data).pipe(
      map(unwrap)
    );
  }

  initiatePayment(
    orderId: number,
    options?: {
      method?: 'ONLINE' | 'COD' | 'INSTALLMENT' | 'VNPAY';
      installmentProvider?: string;
      installmentMonths?: number;
    }
  ) {
    const rawMethod = options?.method ?? 'ONLINE';
    const method = rawMethod === 'ONLINE' ? 'VNPAY' : (rawMethod === 'COD' ? 'CASH' : rawMethod);
    const payload: Record<string, unknown> = {
      orderId,
      method,
    };
    if (options?.installmentProvider) {
      payload['installmentProvider'] = options.installmentProvider;
    }
    if (options?.installmentMonths) {
      payload['installmentMonths'] = options.installmentMonths;
    }
    return this.http.post<VnpayInitResponse | Wrapped<VnpayInitResponse>>(ApiEndpoints.payment.create, payload).pipe(
      map(unwrap)
    );
  }

  otpChallenge() {
    return this.http.get<{ challengeId: string; question: string } | Wrapped<{ challengeId: string; question: string }>>(ApiEndpoints.auth.otpChallenge).pipe(
      map(unwrap)
    );
  }

  requestPhoneOtp(phone: string, challengeId: string, challengeAnswer: string) {
    return this.http.post<{ sent: boolean; debugCode?: string } | Wrapped<{ sent: boolean; debugCode?: string }>>(
      ApiEndpoints.auth.phoneOtpRequest,
      { phone, challengeId, challengeAnswer },
    ).pipe(
      map(unwrap)
    );
  }

  verifyPhoneOtp(phone: string, code: string) {
    return this.http.post<{ verified: boolean } | Wrapped<{ verified: boolean }>>(ApiEndpoints.auth.phoneOtpVerify, {
      phone,
      code,
    }).pipe(
      map(unwrap)
    );
  }
}
