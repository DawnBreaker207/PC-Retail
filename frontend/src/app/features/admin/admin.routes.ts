import { Routes } from '@angular/router';
import { authGuard } from '@core/guards/auth.guard';
import { roleGuard } from '@core/guards/role.guard';
import { AdminLayout } from '@layout/admin-layout/admin-layout';
import {
  AdminSectionTab,
  AdminSectionTabsComponent,
} from '@layout/admin-layout/section-tabs/admin-section-tabs.component';

const STAFF_AND_ADMIN = ['ADMIN', 'STAFF'];
const ADMIN_ONLY = ['ADMIN'];

const OVERVIEW_TABS: AdminSectionTab[] = [
  { path: '/admin', label: 'Dashboard', roles: STAFF_AND_ADMIN },
  { path: '/admin/reports', label: 'Báo cáo doanh thu', roles: ADMIN_ONLY },
];

const AFTER_SALES_TABS: AdminSectionTab[] = [
  { path: '/admin/returns', label: 'Trả hàng', roles: STAFF_AND_ADMIN, badgeKey: 'returns' },
  { path: '/admin/refunds', label: 'Hoàn tiền', roles: STAFF_AND_ADMIN },
  { path: '/admin/warranty', label: 'Bảo hành', roles: STAFF_AND_ADMIN },
];

const CATALOG_TABS: AdminSectionTab[] = [
  { path: '/admin/products', label: 'Sản phẩm', roles: ADMIN_ONLY },
  { path: '/admin/categories', label: 'Danh mục', roles: ADMIN_ONLY },
  { path: '/admin/reviews', label: 'Đánh giá', roles: ADMIN_ONLY },
];

const INVENTORY_OPS_TABS: AdminSectionTab[] = [
  { path: '/admin/inventory', label: 'Tồn kho & Sơ đồ', roles: STAFF_AND_ADMIN },
  { path: '/admin/purchasing', label: 'Mua hàng', roles: ADMIN_ONLY },
  { path: '/admin/stocktake', label: 'Kiểm kê kho', roles: STAFF_AND_ADMIN },
];

const PROMOTION_TABS: AdminSectionTab[] = [
  { path: '/admin/vouchers', label: 'Voucher', roles: ADMIN_ONLY },
  { path: '/admin/flash-sales', label: 'Flash Sale', roles: ADMIN_ONLY },
];

const SYSTEM_TABS: AdminSectionTab[] = [
  { path: '/admin/users', label: 'Người dùng', roles: ADMIN_ONLY },
  { path: '/admin/stores', label: 'Cửa hàng', roles: ADMIN_ONLY },
  { path: '/admin/audit-log', label: 'Audit Log', roles: ADMIN_ONLY },
];

export const ADMIN_ROUTES: Routes = [
  {
    path: '',
    component: AdminLayout,
    canActivate: [authGuard],
    children: [
      {
        path: '',
        component: AdminSectionTabsComponent,
        data: { tabs: OVERVIEW_TABS },
        children: [
          {
            path: '',
            canActivate: [roleGuard],
            data: { roles: STAFF_AND_ADMIN },
            loadComponent: () => import('./pages/dashboard.component').then((m) => m.DashboardComponent),
          },
          {
            path: 'reports',
            canActivate: [roleGuard],
            data: { roles: ADMIN_ONLY },
            loadComponent: () => import('./reports/pages/admin-reports.component').then((m) => m.AdminReportsComponent),
          },
        ],
      },
      {
        path: 'tasks',
        canActivate: [roleGuard],
        data: { roles: STAFF_AND_ADMIN },
        loadComponent: () => import('./tasks/pages/admin-tasks.component').then((m) => m.AdminTasksComponent),
      },
      {
        path: 'account',
        canActivate: [roleGuard],
        data: { roles: STAFF_AND_ADMIN },
        loadComponent: () => import('../account/pages/account.component').then((m) => m.AccountComponent),
      },
      {
        path: 'orders',
        canActivate: [roleGuard],
        data: { roles: STAFF_AND_ADMIN },
        loadComponent: () => import('./orders/pages/admin-order-list.component').then((m) => m.AdminOrderListComponent),
      },
      {
        path: 'orders/:id',
        canActivate: [roleGuard],
        data: { roles: STAFF_AND_ADMIN },
        loadComponent: () => import('./orders/pages/admin-order-detail.component').then((m) => m.AdminOrderDetailComponent),
      },
      {
        path: '',
        component: AdminSectionTabsComponent,
        data: { tabs: AFTER_SALES_TABS },
        children: [
          {
            path: 'returns',
            canActivate: [roleGuard],
            data: { roles: STAFF_AND_ADMIN },
            loadComponent: () => import('./returns/pages/admin-return-list.component').then((m) => m.AdminReturnListComponent),
          },
          {
            path: 'refunds',
            canActivate: [roleGuard],
            data: { roles: STAFF_AND_ADMIN },
            loadComponent: () => import('./refunds/pages/admin-refund-list.component').then((m) => m.AdminRefundListComponent),
          },
          {
            path: 'warranty',
            canActivate: [roleGuard],
            data: { roles: STAFF_AND_ADMIN },
            loadComponent: () => import('./warranty/pages/admin-warranty-list.component').then((m) => m.AdminWarrantyListComponent),
          },
        ],
      },
      {
        path: 'returns/:id',
        canActivate: [roleGuard],
        data: { roles: STAFF_AND_ADMIN },
        loadComponent: () => import('./returns/pages/admin-return-detail.component').then((m) => m.AdminReturnDetailComponent),
      },
      {
        path: '',
        component: AdminSectionTabsComponent,
        data: { tabs: CATALOG_TABS },
        children: [
          {
            path: 'products',
            canActivate: [roleGuard],
            data: { roles: ADMIN_ONLY },
            loadComponent: () => import('./products/pages/admin-product-list.component').then((m) => m.AdminProductListComponent),
          },
          {
            path: 'categories',
            canActivate: [roleGuard],
            data: { roles: ADMIN_ONLY },
            loadComponent: () => import('./categories/pages/admin-category-list.component').then((m) => m.AdminCategoryListComponent),
          },
          {
            path: 'reviews',
            canActivate: [roleGuard],
            data: { roles: ADMIN_ONLY },
            loadComponent: () => import('./reviews/pages/admin-review-list.component').then((m) => m.AdminReviewListComponent),
          },
        ],
      },
      {
        path: '',
        component: AdminSectionTabsComponent,
        data: { tabs: INVENTORY_OPS_TABS },
        children: [
          {
            path: 'inventory',
            canActivate: [roleGuard],
            data: { roles: STAFF_AND_ADMIN },
            loadComponent: () => import('./inventory/pages/inventory-list.component').then((m) => m.InventoryListComponent),
          },
          {
            path: 'purchasing',
            canActivate: [roleGuard],
            data: { roles: ADMIN_ONLY },
            loadComponent: () => import('./purchasing/pages/admin-purchasing.component').then((m) => m.AdminPurchasingComponent),
          },
          {
            path: 'stocktake',
            canActivate: [roleGuard],
            data: { roles: STAFF_AND_ADMIN },
            loadComponent: () => import('./stocktake/pages/admin-stocktake.component').then((m) => m.AdminStocktakeComponent),
          },
        ],
      },
      {
        path: '',
        component: AdminSectionTabsComponent,
        data: { tabs: PROMOTION_TABS },
        children: [
          {
            path: 'vouchers',
            canActivate: [roleGuard],
            data: { roles: ADMIN_ONLY },
            loadComponent: () => import('./promotions/pages/voucher-list.component').then((m) => m.VoucherListComponent),
          },
          {
            path: 'flash-sales',
            canActivate: [roleGuard],
            data: { roles: ADMIN_ONLY },
            loadComponent: () => import('./promotions/pages/admin-flash-sale-list.component').then((m) => m.AdminFlashSaleListComponent),
          },
        ],
      },
      {
        path: '',
        component: AdminSectionTabsComponent,
        data: { tabs: SYSTEM_TABS },
        children: [
          {
            path: 'users',
            canActivate: [roleGuard],
            data: { roles: ADMIN_ONLY },
            loadComponent: () => import('./users/pages/admin-user-list.component').then((m) => m.AdminUserListComponent),
          },
          {
            path: 'stores',
            canActivate: [roleGuard],
            data: { roles: ADMIN_ONLY },
            loadComponent: () => import('./stores/pages/admin-store-list.component').then((m) => m.AdminStoreListComponent),
          },
          {
            path: 'audit-log',
            canActivate: [roleGuard],
            data: { roles: ADMIN_ONLY },
            loadComponent: () => import('./audit-log/pages/audit-log-list.component').then((m) => m.AuditLogListComponent),
          },
        ],
      },
    ],
  },
];
