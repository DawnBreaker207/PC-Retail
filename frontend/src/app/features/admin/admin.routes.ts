import { Routes } from '@angular/router';
import { authGuard } from '@core/guards/auth.guard';
import { roleGuard } from '@core/guards/role.guard';
import { AdminLayout } from '@layout/admin-layout/admin-layout';

const STAFF_AND_ADMIN = ['ADMIN', 'STAFF'];
const ADMIN_ONLY = ['ADMIN'];

export const ADMIN_ROUTES: Routes = [
  {
    path: '',
    component: AdminLayout,
    canActivate: [authGuard],
    children: [
      {
        path: '',
        canActivate: [roleGuard],
        data: { roles: STAFF_AND_ADMIN },
        loadComponent: () => import('./pages/dashboard.component').then(m => m.DashboardComponent),
      },
      {
        path: 'account',
        canActivate: [roleGuard],
        data: { roles: STAFF_AND_ADMIN },
        loadComponent: () => import('../account/pages/account.component').then(m => m.AccountComponent),
      },
      {
        path: 'orders',
        canActivate: [roleGuard],
        data: { roles: STAFF_AND_ADMIN },
        loadComponent: () => import('./orders/pages/admin-order-list.component').then(m => m.AdminOrderListComponent),
      },
      {
        path: 'orders/:id',
        canActivate: [roleGuard],
        data: { roles: STAFF_AND_ADMIN },
        loadComponent: () => import('./orders/pages/admin-order-detail.component').then(m => m.AdminOrderDetailComponent),
      },
      {
        path: 'returns',
        canActivate: [roleGuard],
        data: { roles: STAFF_AND_ADMIN },
        loadComponent: () => import('./returns/pages/admin-return-list.component').then(m => m.AdminReturnListComponent),
      },
      {
        path: 'returns/:id',
        canActivate: [roleGuard],
        data: { roles: STAFF_AND_ADMIN },
        loadComponent: () => import('./returns/pages/admin-return-detail.component').then(m => m.AdminReturnDetailComponent),
      },
      {
        path: 'refunds',
        canActivate: [roleGuard],
        data: { roles: STAFF_AND_ADMIN },
        loadComponent: () => import('./refunds/pages/admin-refund-list.component').then(m => m.AdminRefundListComponent),
      },
      {
        path: 'warranty',
        canActivate: [roleGuard],
        data: { roles: STAFF_AND_ADMIN },
        loadComponent: () => import('./warranty/pages/admin-warranty-list.component').then(m => m.AdminWarrantyListComponent),
      },
      {
        path: 'products',
        canActivate: [roleGuard],
        data: { roles: ADMIN_ONLY },
        loadComponent: () => import('./products/pages/admin-product-list.component').then(m => m.AdminProductListComponent),
      },
      {
        path: 'inventory',
        canActivate: [roleGuard],
        data: { roles: ADMIN_ONLY },
        loadComponent: () => import('./inventory/pages/inventory-list.component').then(m => m.InventoryListComponent),
      },
      {
        path: 'categories',
        canActivate: [roleGuard],
        data: { roles: ADMIN_ONLY },
        loadComponent: () => import('./categories/pages/admin-category-list.component').then(m => m.AdminCategoryListComponent),
      },
      {
        path: 'vouchers',
        canActivate: [roleGuard],
        data: { roles: ADMIN_ONLY },
        loadComponent: () => import('./promotions/pages/voucher-list.component').then(m => m.VoucherListComponent),
      },
      {
        path: 'flash-sales',
        canActivate: [roleGuard],
        data: { roles: ADMIN_ONLY },
        loadComponent: () => import('./promotions/pages/admin-flash-sale-list.component').then(m => m.AdminFlashSaleListComponent),
      },
      {
        path: 'reviews',
        canActivate: [roleGuard],
        data: { roles: ADMIN_ONLY },
        loadComponent: () => import('./reviews/pages/admin-review-list.component').then(m => m.AdminReviewListComponent),
      },
      {
        path: 'users',
        canActivate: [roleGuard],
        data: { roles: ADMIN_ONLY },
        loadComponent: () => import('./users/pages/admin-user-list.component').then(m => m.AdminUserListComponent),
      },
      {
        path: 'audit-log',
        canActivate: [roleGuard],
        data: { roles: ADMIN_ONLY },
        loadComponent: () => import('./audit-log/pages/audit-log-list.component').then(m => m.AuditLogListComponent),
      },
      {
        path: 'reports',
        canActivate: [roleGuard],
        data: { roles: ADMIN_ONLY },
        loadComponent: () => import('./reports/pages/admin-reports.component').then(m => m.AdminReportsComponent),
      },
      {
        path: 'purchasing',
        canActivate: [roleGuard],
        data: { roles: ADMIN_ONLY },
        loadComponent: () => import('./purchasing/pages/admin-purchasing.component').then(m => m.AdminPurchasingComponent),
      },
      {
        path: 'stocktake',
        canActivate: [roleGuard],
        data: { roles: ADMIN_ONLY },
        loadComponent: () => import('./stocktake/pages/admin-stocktake.component').then(m => m.AdminStocktakeComponent),
      },
      {
        path: 'stores',
        canActivate: [roleGuard],
        data: { roles: ADMIN_ONLY },
        loadComponent: () => import('./stores/pages/admin-store-list.component').then(m => m.AdminStoreListComponent),
      },
    ],
  },
];
