import type { Route } from '@angular/router';
import { authGuard } from '@core/guards/auth.guard';
import { pendingChangesGuard } from '@core/guards/pending-changes.guard';
import { roleGuard } from '@core/guards/role.guard';
import { ADMIN_ROUTES } from '@features/admin/admin.routes';
import { routes } from '../../app.routes';

describe('route guard coverage', () => {
  const KNOWN = new Set<unknown>([authGuard, roleGuard, pendingChangesGuard]);

  function collect(rs: Route[], out: { path: string; guards: unknown[] }[] = []) {
    for (const r of rs) {
      const guards = [...(r.canActivate ?? []), ...(r.canDeactivate ?? [])];
      if (guards.length > 0) {
        out.push({ path: String(r.path), guards });
      }
      if (r.children) {
        collect(r.children, out);
      }
    }
    return out;
  }

  const all: Route[] = [...routes, ...ADMIN_ROUTES];

  it('uses known guards only', () => {
    for (const r of collect(all)) {
      for (const g of r.guards) {
        expect(KNOWN.has(g)).toBe(true);
      }
    }
  });

  it('attaches data.roles to every roleGuard route', () => {
    const check = (rs: Route[]) => {
      for (const r of rs) {
        if ((r.canActivate ?? []).includes(roleGuard)) {
          const roles = r.data?.['roles'];
          expect(Array.isArray(roles) && roles.length > 0).toBe(true);
        }
        if (r.children) {
          check(r.children);
        }
      }
    };
    check(all);
  });

  it('protects admin root with authGuard and shipper route with authGuard + roleGuard', () => {
    const adminRoot = ADMIN_ROUTES[0];
    expect(adminRoot.canActivate).toContain(authGuard);

    const shipper = routes.find((r) => r.path === 'shipper');
    expect(shipper).toBeTruthy();
    expect(shipper?.canActivate).toEqual([authGuard, roleGuard]);
  });
});
