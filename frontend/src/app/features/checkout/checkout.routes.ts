import { Routes } from '@angular/router';

export const CHECKOUT_ROUTES: Routes = [
  // Guest mua được không cần login (component tự rẽ nhánh member/guest)
  {
    path: '',
    loadComponent: () => import('./pages/checkout.component').then(m => m.CheckoutComponent),
  },
  {
    path: 'result',
    loadComponent: () => import('./pages/payment-result.component').then(m => m.PaymentResultComponent),
  },
];
