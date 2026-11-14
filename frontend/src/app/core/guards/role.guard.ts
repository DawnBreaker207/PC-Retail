import { CanActivateFn, Router } from '@angular/router';
import { inject, PLATFORM_ID } from '@angular/core';
import { isPlatformServer } from '@angular/common';
import { AuthService } from '@core/auth/auth.service';

export const roleGuard: CanActivateFn = (route) => {
  const platformId = inject(PLATFORM_ID);
  if (isPlatformServer(platformId)) {
    return true;
  }
  const authService = inject(AuthService);
  const router = inject(Router);
  const roles = route.data?.['roles'] as string[];

  if (!roles?.length) return true;

  const userRole = authService.currentUser()?.systemRole;
  if (userRole && roles.includes(userRole)) {
    return true;
  }

  return router.createUrlTree(['/error/403']);
};
