import { Routes } from '@angular/router';

export const CATALOG_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./pages/product-list.component').then(m => m.ProductListComponent),
  },
  {
    path: 'compare',
    loadComponent: () => import('./pages/compare.component').then(m => m.CompareComponent),
  },
  {
    path: ':slug',
    loadComponent: () => import('./pages/product-detail.component').then(m => m.ProductDetailComponent),
  },
];
