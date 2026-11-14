import { CanDeactivateFn } from '@angular/router';
import { Observable } from 'rxjs';

export interface ComponentCanDeactivate {
  canDeactivate(): boolean | Observable<boolean> | Promise<boolean>;
}

/**
 * Enterprise CanDeactivate Guard to protect users from accidental navigation
 * when they have unsaved builder selections or active forms.
 */
export const pendingChangesGuard: CanDeactivateFn<ComponentCanDeactivate> = (component) => {
  if (!component || typeof component.canDeactivate !== 'function') {
    return true;
  }
  return component.canDeactivate()
    ? true
    : confirm('Bạn có cấu hình máy tính đang lắp ráp chưa lưu vào giỏ hàng. Bạn có chắc chắn muốn rời đi?');
};
